import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { PaperOrderRouter, type OrderRouter } from "../src/exchange/router.ts"
import { roundMoney, splitBudget } from "../src/money.ts"
import { applyRiskExits, buyDaily, freshState, markedEquity, runTradingTick, sellPosition } from "../src/paper.ts"
import { rankWatchlist } from "../src/rank.ts"
import { updateSettings } from "../src/settings.ts"
import { countdown, nextBuyLine, nextDayStart, tradingDayKey } from "../src/tradingDay.ts"
import type { AppState, MarketCoin, MarketSnapshot, Settings } from "../src/types.ts"

function ids() {
  let n = 0
  return () => `id-${++n}`
}

function coin(partial: Partial<MarketCoin> & Pick<MarketCoin, "coinId" | "symbol" | "price" | "marketCap">): MarketCoin {
  return {
    name: partial.name ?? partial.symbol,
    avg7d: partial.avg7d ?? partial.price,
    change24hPct: partial.change24hPct ?? 0,
    historyPoints: 8,
    ...partial,
  }
}

function settings(partial: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...partial }
}

function book(now: Date, partial: Partial<Settings> = {}, cash?: number): AppState {
  const state = freshState(now, settings(partial))
  return cash == null ? state : { ...state, cash }
}

function snapshot(now: Date, coins: MarketCoin[]): MarketSnapshot {
  return { source: "test", fetchedAt: now.toISOString(), coins, stale: false }
}

describe("trading day", () => {
  it("starts the day at Pacific midnight, an hour earlier during PDT", () => {
    assert.equal(tradingDayKey(new Date("2026-12-14T07:59:00Z"), 0, 0), "2026-12-13")
    assert.equal(tradingDayKey(new Date("2026-12-14T08:00:00Z"), 0, 0), "2026-12-14")
    assert.equal(tradingDayKey(new Date("2026-07-14T06:59:00Z"), 0, 0), "2026-07-13")
    assert.equal(tradingDayKey(new Date("2026-07-14T07:00:00Z"), 0, 0), "2026-07-14")
    assert.equal(nextDayStart(new Date("2026-12-14T07:59:00Z"), 0, 0).toISOString(), "2026-12-14T08:00:00.000Z")
    assert.equal(nextDayStart(new Date("2026-12-14T08:00:00Z"), 0, 0).toISOString(), "2026-12-15T08:00:00.000Z")
    assert.equal(nextDayStart(new Date("2026-07-14T06:59:00Z"), 0, 0).toISOString(), "2026-07-14T07:00:00.000Z")
    assert.equal(nextDayStart(new Date("2026-07-14T07:00:00Z"), 0, 0).toISOString(), "2026-07-15T07:00:00.000Z")
  })

  it("keeps a custom Pacific start and crosses the DST boundaries", () => {
    assert.equal(tradingDayKey(new Date("2026-12-14T16:59:00Z"), 9, 0), "2026-12-13")
    assert.equal(tradingDayKey(new Date("2026-12-14T17:00:00Z"), 9, 0), "2026-12-14")
    assert.equal(tradingDayKey(new Date("2026-07-14T15:59:00Z"), 9, 0), "2026-07-13")
    assert.equal(tradingDayKey(new Date("2026-07-14T16:00:00Z"), 9, 0), "2026-07-14")
    assert.equal(tradingDayKey(new Date("2026-03-08T07:59:00Z"), 0, 0), "2026-03-07")
    assert.equal(tradingDayKey(new Date("2026-03-08T08:00:00Z"), 0, 0), "2026-03-08")
    assert.equal(tradingDayKey(new Date("2026-03-09T06:59:00Z"), 0, 0), "2026-03-08")
    assert.equal(tradingDayKey(new Date("2026-03-09T07:00:00Z"), 0, 0), "2026-03-09")
    assert.equal(tradingDayKey(new Date("2026-11-01T06:59:00Z"), 0, 0), "2026-10-31")
    assert.equal(tradingDayKey(new Date("2026-11-01T07:00:00Z"), 0, 0), "2026-11-01")
    assert.equal(tradingDayKey(new Date("2026-11-02T07:59:00Z"), 0, 0), "2026-11-01")
    assert.equal(tradingDayKey(new Date("2026-11-02T08:00:00Z"), 0, 0), "2026-11-02")
    assert.equal(nextDayStart(new Date("2026-03-08T08:00:00Z"), 0, 0).toISOString(), "2026-03-09T07:00:00.000Z")
    assert.equal(nextDayStart(new Date("2026-11-01T07:00:00Z"), 0, 0).toISOString(), "2026-11-02T08:00:00.000Z")
  })

  it("labels the next buy in Pacific time", () => {
    const now = new Date("2026-12-14T10:00:00Z")
    const next = nextDayStart(now, 0, 0)
    assert.equal(nextBuyLine(now, next), "Next daily buy: 12:00 AM PT (in 22h 0m)")
    assert.equal(countdown(now, new Date(now.getTime() + 90 * 60_000)), "in 1h 30m")
  })
})

describe("budget split", () => {
  it("splits the daily dollars equally and gives the remainder to the last pick", () => {
    assert.deepEqual(splitBudget(1000, 5), [200, 200, 200, 200, 200])
    assert.deepEqual(splitBudget(100, 3), [33.33, 33.33, 33.34])
  })
})

describe("paper buys", () => {
  const now = new Date("2026-12-14T12:00:00Z")
  const router = new PaperOrderRouter()

  function ranked() {
    return rankWatchlist([
      coin({ coinId: "a", symbol: "AAA", price: 100, marketCap: 50, avg7d: 200 }),
      coin({ coinId: "b", symbol: "BBB", price: 50, marketCap: 40, avg7d: 80 }),
      coin({ coinId: "c", symbol: "CCC", price: 25, marketCap: 30, avg7d: 36 }),
      coin({ coinId: "d", symbol: "DDD", price: 10, marketCap: 20, avg7d: 13 }),
      coin({ coinId: "e", symbol: "EEE", price: 5, marketCap: 10, avg7d: 6 }),
    ], 30)
  }

  it("buys the top picks with an equal split and leaves equity unchanged at the fill", () => {
    const start = book(now, { pickCount: 5, dollarsPerDay: 1000, startingBalance: 10_000 })
    const bought = buyDaily(start, ranked(), now, ids(), router)
    assert.equal(bought.result.ok, true)
    assert.equal(bought.result.bought.length, 5)
    assert.equal(bought.state.cash, 9000)
    assert.deepEqual(bought.state.positions.map((position) => position.qty), [2, 4, 8, 20, 40])
    assert.equal(roundMoney(bought.result.bought.reduce((sum, lot) => sum + lot.quoteUsd, 0)), 1000)
    assert.equal(markedEquity(bought.state), 10000)
    assert.equal(start.cash, 10000)
    assert.equal(start.positions.length, 0)
  })

  it("spends only the cash on hand", () => {
    const start = book(now, { pickCount: 4, dollarsPerDay: 1000 }, 100)
    const bought = buyDaily(start, ranked(), now, ids(), router)
    assert.equal(bought.state.cash, 0)
    assert.equal(roundMoney(bought.state.positions.reduce((sum, position) => sum + position.costUsd, 0)), 100)
    assert.equal(bought.state.positions.length, 4)
  })

  it("runs once per trading day", () => {
    const start = book(now, { pickCount: 1, dollarsPerDay: 200 })
    const first = buyDaily(start, ranked(), now, ids(), router)
    const second = buyDaily(first.state, ranked(), new Date("2026-12-14T18:00:00Z"), ids(), router)
    assert.equal(second.result.reason, "already_ran")
    assert.equal(second.state.positions.length, 1)
    assert.equal(second.state.cash, first.state.cash)
  })

  it("does not stamp the day when there is no cash", () => {
    const start = book(now, { pickCount: 1 }, 0)
    const bought = buyDaily(start, ranked(), now, ids(), router)
    assert.equal(bought.result.reason, "no_cash")
    assert.equal(bought.state.lastRunTradingDay, null)
  })

  it("uses the order router for the simulated fill", () => {
    const custom: OrderRouter = {
      mode: "paper",
      quoteBuy: (request) => ({ qty: 7, price: request.price, quoteUsd: request.quoteUsd }),
      quoteSell: (request) => ({ proceedsUsd: request.qty * request.price, price: request.price }),
    }
    const start = book(now, { pickCount: 1, dollarsPerDay: 200 })
    const bought = buyDaily(start, ranked(), now, ids(), custom)
    assert.equal(bought.state.positions[0].qty, 7)
    assert.equal(bought.state.positions[0].entryPrice, 100)
    assert.equal(router.mode, "paper")
  })
})

describe("exits and the daily tick", () => {
  const now = new Date("2026-12-14T12:00:00Z")
  const router = new PaperOrderRouter()
  const coins = [
    coin({ coinId: "near", symbol: "NEAR", name: "NEAR", price: 100, marketCap: 10, avg7d: 110 }),
  ]

  function opened() {
    const start = book(now, { pickCount: 1, dollarsPerDay: 200, takeProfitPct: 8, stopLossPct: 4, autoRun: true, startingBalance: 10_000 })
    return buyDaily(start, rankWatchlist(coins, 30), now, ids(), router).state
  }

  it("closes at take profit and stop loss once the price holds for two ticks, booked at the line", () => {
    const at = new Date("2026-12-14T15:00:00Z")
    const winnerOnce = applyRiskExits(opened(), new Map([["near", 120]]), at, ids(), router)
    assert.equal(winnerOnce.positions.length, 1)
    assert.equal(winnerOnce.trades.length, 0)
    const winner = applyRiskExits(winnerOnce, new Map([["near", 120]]), at, ids(), router)
    assert.equal(winner.positions.length, 0)
    assert.equal(winner.trades[0].reason, "take_profit")
    // Fill-at-line: the confirming print is 120 (+20%) but the exit books
    // at the take-profit price itself (108), so the win is exactly +8%.
    assert.equal(winner.trades[0].exitPrice, 108)
    assert.equal(winner.trades[0].pnlUsd, 16)
    assert.equal(winner.cash, 10016)

    const loserOnce = applyRiskExits(opened(), new Map([["near", 90]]), at, ids(), router)
    assert.equal(loserOnce.positions.length, 1)
    const loser = applyRiskExits(loserOnce, new Map([["near", 90]]), at, ids(), router)
    assert.equal(loser.trades[0].reason, "stop_loss")
    // Same on the downside: the gap to 90 (-10%) books at the stop (96).
    assert.equal(loser.trades[0].exitPrice, 96)
    assert.equal(loser.trades[0].pnlUsd, -8)
    assert.equal(loser.cash, 9992)
  })

  it("prefers the stop when price is through the stop", () => {
    const state = opened()
    const stop = state.positions[0].stopLossPrice
    const once = applyRiskExits(state, new Map([["near", stop]]), now, ids(), router)
    const closed = applyRiskExits(once, new Map([["near", stop]]), now, ids(), router)
    assert.equal(closed.trades[0].reason, "stop_loss")
  })

  it("spike guard: a single-tick spike never fills, and the count resets when price falls back", () => {
    const at = new Date("2026-12-14T15:00:00Z")
    const spiked = applyRiskExits(opened(), new Map([["near", 100000]]), at, ids(), router)
    assert.equal(spiked.positions.length, 1)
    assert.equal(spiked.trades.length, 0)
    const backDown = applyRiskExits(spiked, new Map([["near", 100]]), at, ids(), router)
    assert.equal(backDown.positions.length, 1)
    assert.equal(backDown.positions[0].tpTicks, 0)
    const heldOnce = applyRiskExits(backDown, new Map([["near", 120]]), at, ids(), router)
    assert.equal(heldOnce.trades.length, 0)
    const heldTwice = applyRiskExits(heldOnce, new Map([["near", 120]]), at, ids(), router)
    assert.equal(heldTwice.positions.length, 0)
    assert.equal(heldTwice.trades[0].reason, "take_profit")
  })

  it("quarantines a suspect print's P&L out of cash when it closes", () => {
    const at = new Date("2026-12-14T15:00:00Z")
    const start = opened()
    const cashBefore = start.cash
    // Suspect prints now arrive through market-priced closes: a wild print
    // marks the position, and a manual sell books at that marked price.
    // (Take-profit/stop-loss exits book at their lines since 2026-12-15,
    // so they can no longer produce a suspect print themselves.)
    const marked = applyRiskExits(start, new Map([["near", 100000]]), at, ids(), router)
    const closed = sellPosition(marked, marked.positions[0].id, at, ids(), router).state
    assert.equal(closed.trades.length, 1)
    assert.ok(closed.trades[0].pnlPct > 500)
    // The print money is parked, not spendable: cash only gets the stake back.
    assert.equal(closed.cash, cashBefore + 200)
    assert.equal(closed.quarantinedUsd, closed.trades[0].pnlUsd)
    // An ordinary take-profit is untouched by the quarantine.
    const normal1 = applyRiskExits(opened(), new Map([["near", 120]]), at, ids(), router)
    const normal2 = applyRiskExits(normal1, new Map([["near", 120]]), at, ids(), router)
    assert.equal(normal2.trades[0].reason, "take_profit")
    assert.equal(normal2.quarantinedUsd, 0)
  })

  it("books a sell under the caller's reason (exit watchdog) and defaults to manual", () => {
    const at = new Date("2026-12-14T15:00:00Z")
    const start = opened()
    const watched = sellPosition(start, start.positions[0].id, at, ids(), router, "exit_watchdog")
    assert.equal(watched.sold, true)
    assert.equal(watched.state.trades.length, 1)
    assert.equal(watched.state.trades[0].reason, "exit_watchdog")
    const manual = sellPosition(start, start.positions[0].id, at, ids(), router)
    assert.equal(manual.state.trades[0].reason, "manual")
  })

  it("marks open P&L as the price moves and does not buy twice the same day", () => {
    const first = runTradingTick(book(now, { pickCount: 1, dollarsPerDay: 200, startingBalance: 10_000, autoRun: true }), snapshot(now, coins), now, router, { forceRun: true, id: ids() })
    assert.equal(first.run?.reason, "filled")
    assert.equal(first.state.positions.length, 1)
    const later = new Date("2026-12-14T13:00:00Z")
    const moved = snapshot(later, [{ ...coins[0], price: 101 }])
    const second = runTradingTick(first.state, moved, later, router, { forceRun: false, id: ids() })
    assert.equal(second.run?.reason, "already_ran")
    assert.equal(second.state.positions.length, 1)
    assert.equal(second.state.positions[0].lastPrice, 101)
    assert.equal(markedEquity(second.state), 10002)
    assert.ok(second.state.equity.at(-1)!.equity === 10002)
  })

  it("sells the previous day's leftovers at the next day start when that option is on", () => {
    // One shared id generator for the whole scenario: with the spike guard
    // the leftover and the new day's position coexist for a tick, and
    // close-by-id must not confuse them.
    const sharedIds = ids()
    const start = book(now, { pickCount: 1, dollarsPerDay: 200, endOfDaySell: true, autoRun: false, startingBalance: 10_000 })
    // Bought late in the Pacific evening so the next-morning rollover
    // lands inside the 4h max-hold window — this scenario tests the
    // end-of-day guard, not the cap.
    const evening = new Date("2026-12-15T06:00:00Z")
    const held = buyDaily(start, rankWatchlist(coins, 30), evening, sharedIds, router).state
    const sameDay = applyRiskExits(held, new Map([["near", 100]]), new Date("2026-12-15T07:30:00Z"), sharedIds, router)
    assert.equal(sameDay.positions.length, 1)
    const nextMorning = new Date("2026-12-15T08:05:00Z")
    const armedState = { ...held, settings: { ...held.settings, endOfDaySell: true, autoRun: true } }
    // Spike guard: the first rollover tick only arms the end-of-day sell
    // (the new day's picks still buy); the leftover closes on the next tick.
    const armed = runTradingTick(armedState, snapshot(nextMorning, coins), nextMorning, router, { id: sharedIds })
    assert.equal(armed.state.trades.length, 0)
    assert.equal(armed.state.positions.length, 2)
    const rolled = runTradingTick(
      armed.state,
      snapshot(new Date("2026-12-15T08:06:00Z"), coins),
      new Date("2026-12-15T08:06:00Z"),
      router,
      { id: sharedIds },
    )
    assert.equal(rolled.state.trades[0].reason, "end_of_day")
    assert.equal(rolled.state.positions.length, 1)
    assert.equal(rolled.state.positions[0].tradingDay, "2026-12-15")
    assert.equal(rolled.state.trades[0].pnlUsd, 0)
  })

  it("keeps a position open overnight when end-of-day sell is off", () => {
    const start = book(now, { pickCount: 1, dollarsPerDay: 200, endOfDaySell: false, autoRun: false })
    // Late-evening buy: the overnight tick lands inside the 4h
    // max-hold window, so only the (off) end-of-day rule is tested.
    const held = buyDaily(start, rankWatchlist(coins, 30), new Date("2026-12-15T06:00:00Z"), ids(), router).state
    const nextMorning = new Date("2026-12-15T08:05:00Z")
    const kept = applyRiskExits(held, new Map([["near", 100]]), nextMorning, ids(), router)
    assert.equal(kept.positions.length, 1)
    assert.equal(kept.trades.length, 0)
  })

  it("does not buy on the automatic tick when auto-run is off", () => {
    const start = book(now, { autoRun: false, pickCount: 1, dollarsPerDay: 200 })
    const ticked = runTradingTick(start, snapshot(now, coins), now, router, { id: ids() })
    assert.equal(ticked.run, null)
    assert.equal(ticked.state.positions.length, 0)
    assert.equal(ticked.state.lastRanked[0].symbol, "NEAR")
  })
})

describe("settings", () => {
  it("rejects a pick count larger than the watchlist", () => {
    const bad = updateSettings(DEFAULT_SETTINGS, { pickCount: 15, watchlistSize: 10 })
    assert.match(bad.error ?? "", /watchlist/i)
    const good = updateSettings(DEFAULT_SETTINGS, { pickCount: 3, dollarsPerDay: 250, dayStartHour: 9, dayStartMinute: 30 })
    assert.equal(good.settings?.pickCount, 3)
    assert.equal(good.settings?.dollarsPerDay, 250)
    assert.equal(good.settings?.dayStartHour, 9)
  })
})
