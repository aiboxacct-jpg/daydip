import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { accountFromStorage, applySnapshot, describeTick, migrateFromUtc, resetStoredAccount, snapshotFromPayload } from "../src/clientAccount.ts"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { freshState, markedEquity } from "../src/paper.ts"
import { normalizeState } from "../src/normalize.ts"
import { tradingDayKey } from "../src/tradingDay.ts"
import { present } from "../src/view.ts"
import type { MarketCoin, MarketSnapshot, Settings } from "../src/types.ts"

function ids() {
  let n = 0
  return () => `id-${++n}`
}

function coin(partial: Partial<MarketCoin> & Pick<MarketCoin, "coinId" | "symbol" | "price">): MarketCoin {
  return {
    name: partial.name ?? partial.symbol,
    marketCap: partial.marketCap ?? 10,
    avg7d: partial.avg7d ?? partial.price,
    change24hPct: partial.change24hPct ?? 0,
    historyPoints: 4,
    ...partial,
  }
}

function snap(now: Date, coins: MarketCoin[]): MarketSnapshot {
  return { source: "test", fetchedAt: now.toISOString(), coins, stale: false }
}

describe("browser paper account", () => {
  const now = new Date("2026-12-14T12:00:00Z")
  const near = coin({ coinId: "near", symbol: "NEAR", name: "NEAR", price: 100, marketCap: 10, avg7d: 110, change24hPct: -2 })

  function book(partial: Partial<Settings> = {}) {
    return freshState(now, { ...DEFAULT_SETTINGS, pickCount: 1, dollarsPerDay: 200, startingBalance: 10_000, ...partial })
  }

  it("starts a fresh account when storage is empty or junk", () => {
    assert.equal(accountFromStorage(null, now).cash, 100)
    assert.equal(accountFromStorage("{", now).positions.length, 0)
    assert.throws(() => snapshotFromPayload({ error: "nope" }))
  })

  it("migrates a pre-quarantine book: suspect P&L leaves cash and the equity curve", () => {
    const base = freshState(now)
    const suspect = {
      id: "t-qrl", coinId: "qrl", symbol: "QRL", name: "QRL", qty: 2000,
      entryPrice: 0.01, exitPrice: 10.84, costUsd: 20, proceedsUsd: 21676.23,
      pnlUsd: 21656.23, pnlPct: 108281.15,
      openedAt: "2026-12-14T16:50:00.000Z", closedAt: "2026-12-14T16:55:00.000Z",
      reason: "take_profit" as const,
    }
    const stored: Record<string, unknown> = {
      ...base,
      cash: 21756.23,
      trades: [suspect],
      equity: [
        { t: "2026-12-14T16:00:00.000Z", equity: 100, cash: 100 },
        { t: "2026-12-14T17:00:00.000Z", equity: 21756.23, cash: 21756.23 },
      ],
    }
    delete stored.quarantinedUsd
    const loaded = accountFromStorage(JSON.stringify(stored), now)
    assert.equal(loaded.quarantinedUsd, 21656.23)
    assert.equal(loaded.cash, 100)
    assert.equal(loaded.equity[0].equity, 100)
    assert.equal(loaded.equity[1].equity, 100)
    // The dashboard headline follows the quarantined cash.
    const dash = present(loaded, now)
    assert.equal(dash.realizedPnl, 0)
    assert.equal(dash.quarantinedUsd, 21656.23)
    assert.equal(dash.suspectCount, 1)
    // A second load of the migrated book does not quarantine twice.
    const reloaded = accountFromStorage(JSON.stringify(loaded), now)
    assert.equal(reloaded.cash, 100)
    assert.equal(reloaded.quarantinedUsd, 21656.23)
    // Even if an older build round-trips the book and drops the marker,
    // the ledger check stops the quarantine from subtracting again.
    const stripped: Record<string, unknown> = { ...loaded }
    delete stripped.quarantinedUsd
    const healed = accountFromStorage(JSON.stringify(stripped), now)
    assert.equal(healed.cash, 100)
    assert.equal(healed.quarantinedUsd, 21656.23)
    // A book the first (buggy) migration over-subtracted is repaired from
    // the ledger: cash returns to raw-minus-quarantine, not lower.
    const degraded: Record<string, unknown> = { ...stored, cash: 21756.23 - 2 * 21656.23 }
    delete degraded.quarantinedUsd
    const repaired = accountFromStorage(JSON.stringify(degraded), now)
    assert.equal(repaired.cash, 100)
    assert.equal(repaired.quarantinedUsd, 21656.23)
  })

  it("buys today's picks when the desk opens after the day start", () => {
    const open = new Date("2026-12-14T08:05:00Z")
    const fresh = accountFromStorage(null, open)
    const state = { ...fresh, settings: { ...fresh.settings, autoRun: true } }
    const coins = ["AAA", "BBB", "CCC", "DDD", "EEE"].map((symbol, index) => coin({
      coinId: symbol.toLowerCase(),
      symbol,
      price: 100 - index,
      marketCap: 100 - index,
      avg7d: 130 - index,
      change24hPct: -3,
    }))
    const bought = applySnapshot(state, snap(open, coins), open, { id: ids() })
    assert.equal(bought.run?.reason, "filled")
    assert.equal(bought.run?.tradingDay, "2026-12-14")
    assert.equal(bought.state.positions.length, 5)
    assert.equal(bought.state.cash, 50)
    const view = present(bought.state, open)
    assert.equal(view.ranToday, true)
    assert.equal(view.totalPnl, 0)
    assert.match(describeTick(state, bought) ?? "", /Bought 5/)
  })

  it("checks take-profit on the next open, then buys the new day", () => {
    // Timed late in the Pacific evening so the next-morning rollover
    // lands inside the 4h max-hold window — this scenario tests the
    // next-open take-profit check, not the cap.
    const open = new Date("2026-12-15T05:00:00Z")
    const opened = applySnapshot(freshState(open, { ...DEFAULT_SETTINGS, pickCount: 1, dollarsPerDay: 200, startingBalance: 10_000, autoRun: true, endOfDaySell: false }), snap(open, [near]), open, { id: ids() })
    assert.equal(opened.state.positions.length, 1)
    // Spike guard: the first tick past the line only arms the exit.
    const evening = new Date("2026-12-15T06:30:00Z")
    const armed = applySnapshot(opened.state, snap(evening, [{ ...near, price: 120 }]), evening, { id: ids() })
    assert.equal(armed.state.trades.length, 0)
    assert.equal(armed.state.positions.length, 1)
    const nextMorning = new Date("2026-12-15T08:10:00Z")
    const rolled = applySnapshot(armed.state, snap(nextMorning, [{ ...near, price: 120 }]), nextMorning, { id: ids() })
    assert.equal(rolled.state.trades[0].reason, "take_profit")
    // Fill-at-line: price held at 120 (+20%) but the exit books at the
    // take-profit price (108), so the win is exactly +8% of the $200 lot.
    assert.equal(rolled.state.trades[0].exitPrice, 108)
    assert.equal(rolled.state.trades[0].pnlUsd, 16)
    assert.equal(rolled.run?.reason, "filled")
    assert.equal(rolled.state.positions.length, 1)
    assert.equal(rolled.state.positions[0].tradingDay, "2026-12-15")
    const view = present(rolled.state, nextMorning)
    assert.equal(view.realizedPnl, 16)
    assert.equal(view.totalPnl, 16)
    assert.match(describeTick(opened.state, rolled) ?? "", /Closed 1 position/)
  })

  it("marks open P&L on a later price check and does not buy twice", () => {
    const opened = applySnapshot(book({ autoRun: true }), snap(now, [near]), now, { id: ids() })
    const later = new Date("2026-12-14T13:00:00Z")
    const moved = applySnapshot(opened.state, snap(later, [{ ...near, price: 101 }]), later, { id: ids() })
    assert.equal(moved.run?.reason, "already_ran")
    assert.equal(moved.state.positions.length, 1)
    assert.equal(moved.state.positions[0].lastPrice, 101)
    assert.equal(markedEquity(moved.state), 10002)
    assert.equal(present(moved.state, later).unrealizedPnl, 2)
    assert.equal(describeTick(opened.state, moved), null)
    assert.match(describeTick(opened.state, moved, { announceRun: true }) ?? "", /already ran/i)
  })

  it("does not buy on open when automatic daily run is off", () => {
    const quiet = applySnapshot(book({ autoRun: false }), snap(now, [near]), now, { id: ids() })
    assert.equal(quiet.run, null)
    assert.equal(quiet.state.positions.length, 0)
    assert.equal(quiet.state.lastRanked[0].symbol, "NEAR")
  })

  it("moves a UTC midnight book to Pacific midnight without buying that UTC day again", () => {
    const ranAt = new Date("2026-12-14T06:25:00Z")
    const saved = freshState(ranAt)
    saved.zone = undefined
    saved.cash = 9000
    saved.lastRunAt = ranAt.toISOString()
    saved.lastRunTradingDay = "2026-12-14"
    const raw = JSON.parse(JSON.stringify(saved)) as Record<string, unknown>
    delete raw.zone
    const settings = raw.settings as Record<string, unknown>
    delete settings.dayStartHour
    delete settings.dayStartMinute
    settings.dayStartHourUtc = 0
    settings.dayStartMinuteUtc = 0
    const loaded = accountFromStorage(JSON.stringify(raw), ranAt)
    assert.equal(loaded.zone, "America/Los_Angeles")
    assert.equal(loaded.settings.dayStartHour, 0)
    assert.equal(loaded.settings.dayStartMinute, 0)
    assert.equal(loaded.lastRunTradingDay, "2026-12-13")
    assert.equal(tradingDayKey(ranAt, 0, 0), loaded.lastRunTradingDay)
    const again = migrateFromUtc(normalizeState(loaded), { ...raw, zone: "America/Los_Angeles", lastRunTradingDay: loaded.lastRunTradingDay }, ranAt)
    assert.equal(again.lastRunTradingDay, "2026-12-13")
  })

  it("keeps a UTC buy that fell on the previous Pacific day eligible for the new day", () => {
    const ranAt = new Date("2026-12-13T02:00:00Z")
    const now = new Date("2026-12-14T06:00:00Z")
    const saved = freshState(ranAt)
    saved.zone = undefined
    saved.lastRunAt = ranAt.toISOString()
    saved.lastRunTradingDay = "2026-12-13"
    const raw = JSON.parse(JSON.stringify(saved)) as Record<string, unknown>
    delete raw.zone
    const loaded = migrateFromUtc(normalizeState(raw), raw, now)
    assert.equal(loaded.lastRunTradingDay, "2026-12-12")
    assert.equal(tradingDayKey(now, 0, 0), "2026-12-13")
    assert.notEqual(loaded.lastRunTradingDay, tradingDayKey(now, 0, 0))
  })

  it("resets cash and positions and keeps the last ranking", () => {
    const opened = applySnapshot(book(), snap(now, [near]), now, { id: ids() })
    const reset = resetStoredAccount(opened.state, now)
    assert.equal(reset.cash, 10_000)
    assert.equal(reset.positions.length, 0)
    assert.equal(reset.trades.length, 0)
    assert.equal(reset.lastRunTradingDay, null)
    assert.equal(reset.lastRanked[0].symbol, "NEAR")
    assert.equal(reset.lastSource, "test")
  })
})
