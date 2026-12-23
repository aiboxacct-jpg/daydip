import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { normalizeState } from "../src/normalize.ts"
import { applyRiskExits, buyDaily, freshState } from "../src/paper.ts"
import { rankWatchlist } from "../src/rank.ts"
import type { AppState, MarketCoin, Settings } from "../src/types.ts"

function ids() {
  let n = 0
  return () => `id-${++n}`
}

function settings(partial: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...partial }
}

const router = new PaperOrderRouter()
const OPEN_AT = new Date("2026-12-14T12:00:00Z")
const coin: MarketCoin = {
  coinId: "near",
  symbol: "NEAR",
  name: "NEAR",
  price: 100,
  marketCap: 10,
  change24hPct: 0,
  avg7d: 110,
  historyPoints: 8,
}

// Entry 100, take-profit 108, stop 96, $200 in (qty 2).
function opened(): AppState {
  const start = freshState(
    OPEN_AT,
    settings({ pickCount: 1, dollarsPerDay: 200, takeProfitPct: 8, stopLossPct: 4, autoRun: true, startingBalance: 10_000 }),
  )
  return buyDaily(start, rankWatchlist([coin], 30), OPEN_AT, ids(), router).state
}

function tick(state: AppState, price: number, at: Date): AppState {
  return applyRiskExits(state, new Map([["near", price]]), at, ids(), router)
}

const T1 = new Date("2026-12-14T15:00:00Z")
const T2 = new Date("2026-12-14T15:01:00Z")
const T3 = new Date("2026-12-14T15:02:00Z")
const T4 = new Date("2026-12-14T15:03:00Z")
const T5 = new Date("2026-12-14T15:04:00Z")

// Two rising ticks through the line: 109 (guard tick 1), 112 (guard
// tick 2 — the take-profit would fire here, momentum converts instead).
function riding(): AppState {
  const armed = tick(opened(), 109, T1)
  return tick(armed, 112, T2)
}

describe("ride lane", () => {
  it("converts instead of selling when the take-profit fires on rising marks at a new high", () => {
    const armed = tick(opened(), 109, T1)
    // The conversion sits behind the same 2-tick guard: one tick past
    // the line neither sells nor converts.
    assert.equal(armed.positions.length, 1)
    assert.equal(armed.positions[0].riding, false)
    assert.equal(armed.trades.length, 0)

    const converted = tick(armed, 112, T2)
    assert.equal(converted.positions.length, 1)
    assert.equal(converted.trades.length, 0)
    assert.equal(converted.cash, 9800)
    const position = converted.positions[0]
    assert.equal(position.riding, true)
    assert.equal(position.rideStartedAt, T2.toISOString())
    assert.equal(position.peakPrice, 112)
  })

  it("sells at the +8% line as usual when the confirming marks are not both rising", () => {
    const armed = tick(opened(), 120, T1)
    const sold = tick(armed, 120, T2)
    assert.equal(sold.positions.length, 0)
    assert.equal(sold.trades.length, 1)
    assert.equal(sold.trades[0].reason, "take_profit")
    assert.equal(sold.trades[0].exitPrice, 108)
    assert.equal(sold.trades[0].pnlUsd, 16)
    assert.equal(sold.trades[0].ride, undefined)
    assert.equal(sold.trades[0].peakPct, undefined)
  })

  it("tracks the peak across ticks while the rider runs", () => {
    let state = riding()
    state = tick(state, 118, T3)
    assert.equal(state.positions[0].peakPrice, 118)
    state = tick(state, 115, T4)
    assert.equal(state.positions[0].peakPrice, 118)
    assert.equal(state.positions.length, 1)
    state = tick(state, 121, T5)
    assert.equal(state.positions[0].peakPrice, 121)
    assert.equal(state.positions.length, 1)
    assert.equal(state.trades.length, 0)
  })

  it("books the trailing exit at the line once a cross confirms for two ticks", () => {
    let state = riding()
    state = tick(state, 130, T3) // peak 130, trailing line 123.5 (95% of peak)
    state = tick(state, 116, T4) // first tick through the line: guard arms only
    assert.equal(state.positions.length, 1)
    assert.equal(state.trades.length, 0)
    state = tick(state, 116, T5) // confirmed: books at the line, not the print
    assert.equal(state.positions.length, 0)
    assert.equal(state.trades.length, 1)
    const trade = state.trades[0]
    assert.equal(trade.reason, "take_profit")
    assert.equal(trade.exitPrice, 123.5)
    assert.equal(trade.pnlUsd, 47)
    assert.equal(trade.ride, true)
    assert.equal(trade.peakPct, 30)
    assert.equal(state.cash, 10047)
  })

  it("floors the exit at +4% when the peak barely cleared the trigger", () => {
    // Convert with a peak of 109: trail 103.55, floor 104 — the floor
    // is the line. (At the old 90% trail a peak of 112 also floored;
    // at 95% its trail is 106.4, above the floor.)
    const armed = tick(opened(), 108.5, T1)
    let state = tick(armed, 109, T2)
    assert.equal(state.positions[0].riding, true)
    assert.equal(state.positions[0].peakPrice, 109)
    state = tick(state, 103, T3)
    assert.equal(state.positions.length, 1)
    state = tick(state, 103, T4)
    assert.equal(state.positions.length, 0)
    const trade = state.trades[0]
    assert.equal(trade.reason, "take_profit")
    assert.equal(trade.exitPrice, 104)
    assert.equal(trade.pnlPct, 4)
    assert.equal(trade.pnlUsd, 8)
    assert.equal(trade.ride, true)
    assert.equal(trade.peakPct, 9)
  })

  it("supersedes the −4% stop once riding: a dip through the stop still exits at the line", () => {
    // Convert at a peak of 130 so the trailing line is 123.5.
    const armed = tick(opened(), 109, T1)
    let state = tick(armed, 130, T2)
    assert.equal(state.positions[0].riding, true)
    assert.equal(state.positions[0].peakPrice, 130)
    state = tick(state, 95, T3) // through the old stop (96), but riders answer to the line
    assert.equal(state.positions.length, 1)
    assert.equal(state.trades.length, 0)
    state = tick(state, 95, T4)
    assert.equal(state.positions.length, 0)
    assert.equal(state.trades[0].reason, "take_profit")
    assert.equal(state.trades[0].exitPrice, 123.5)
    assert.equal(state.trades[0].pnlUsd, 47)
  })

  it("sells at market once the ride is two hours old", () => {
    let state = riding() // rideStartedAt = T2 (15:01Z)
    state = tick(state, 120, new Date("2026-12-14T16:01:00Z")) // 1h in: still riding, new peak
    assert.equal(state.positions.length, 1)
    assert.equal(state.positions[0].peakPrice, 120)
    state = tick(state, 119, new Date("2026-12-14T17:01:00Z")) // 2h in: cap fires at market
    assert.equal(state.positions.length, 0)
    const trade = state.trades[0]
    assert.equal(trade.reason, "end_of_day")
    assert.equal(trade.exitPrice, 119)
    assert.equal(trade.pnlUsd, 38)
    assert.equal(trade.ride, true)
    assert.equal(trade.peakPct, 20)
  })

  it("round-trips the ride fields through normalize, and pre-lane books load clean", () => {
    const position = {
      ...opened().positions[0],
      riding: true,
      peakPrice: 130,
      rideStartedAt: T2.toISOString(),
      recentMarks: [100, 120, 130],
      rideTicks: 1,
    }
    const withRide: AppState = { ...opened(), positions: [position] }
    const loaded = normalizeState(JSON.parse(JSON.stringify(withRide)))
    assert.equal(loaded.positions[0].riding, true)
    assert.equal(loaded.positions[0].peakPrice, 130)
    assert.equal(loaded.positions[0].rideStartedAt, T2.toISOString())
    assert.deepEqual(loaded.positions[0].recentMarks, [100, 120, 130])
    assert.equal(loaded.positions[0].rideTicks, 1)

    const plain = normalizeState(JSON.parse(JSON.stringify(opened())))
    assert.equal(plain.positions[0].riding, false)
    assert.equal(plain.positions[0].peakPrice, undefined)
    assert.equal(plain.positions[0].recentMarks, undefined)
    assert.equal(plain.bookVersion, 9)
  })
})

describe("max hold", () => {
  const H = 3_600_000
  const at = (ms: number) => new Date(OPEN_AT.getTime() + ms)

  it("leaves a position parked between the lines open before the 4h cap", () => {
    const state = tick(opened(), 100, at(3 * H))
    assert.equal(state.positions.length, 1)
    assert.equal(state.trades.length, 0)
  })

  it("sells a parked position at market once it reaches 4h, reason max_hold", () => {
    const state = tick(opened(), 100, at(5 * H))
    assert.equal(state.positions.length, 0)
    assert.equal(state.trades.length, 1)
    const trade = state.trades[0]
    assert.equal(trade.reason, "max_hold")
    assert.equal(trade.exitPrice, 100)
    assert.equal(trade.pnlUsd, 0)
  })

  it("books the market price, not a line — a +5% parked position banks its +5%", () => {
    const state = tick(opened(), 105, at(5 * H))
    assert.equal(state.positions.length, 0)
    const trade = state.trades[0]
    assert.equal(trade.reason, "max_hold")
    assert.equal(trade.exitPrice, 105)
    assert.equal(trade.pnlUsd, 10)
  })

  it("exempts a rider even when the position itself is past 4h old", () => {
    // Convert before the cap: guard ticks at +3h and +3h01m put the
    // position into the ride lane with a fresh ride clock, then hold
    // it there past the position's own 4h max-hold.
    const armed = tick(opened(), 109, at(3 * H))
    const converted = tick(armed, 112, at(3 * H + 60_000))
    assert.equal(converted.positions[0].riding, true)
    const held = tick(converted, 111, at(4.5 * H))
    assert.equal(held.positions.length, 1)
    assert.equal(held.trades.length, 0)
    // The rider still answers to its own 2h cap.
    const capped = tick(held, 111, at(5 * H + 120_000))
    assert.equal(capped.positions.length, 0)
    assert.equal(capped.trades[0].reason, "end_of_day")
    assert.equal(capped.trades[0].ride, true)
  })
})
