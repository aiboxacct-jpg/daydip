import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { autoBuyNewListings, freshState, sellPosition } from "../src/paper.ts"
import { auditTrades, clampSweepAmountUsd, isSuspectPrint, paperSweepableUsd, rideLaneSummary, simAdjustedFigures, summarizeTrades, tradeLane } from "../src/scorecard.ts"
import type { ClosedTrade } from "../src/types.ts"

const now = new Date("2026-12-14T12:00:00Z")
let seq = 0
const ids = () => `id-${++seq}`
const router = new PaperOrderRouter()

function trade(partial: Partial<ClosedTrade>): ClosedTrade {
  return {
    id: "t",
    coinId: "bitcoin",
    symbol: "BTC",
    name: "Bitcoin",
    qty: 1,
    entryPrice: 100,
    exitPrice: 100,
    costUsd: 100,
    proceedsUsd: 100,
    pnlUsd: 0,
    pnlPct: 0,
    openedAt: now.toISOString(),
    closedAt: now.toISOString(),
    reason: "take_profit",
    ...partial,
  }
}

describe("scorecard summary", () => {
  it("summarizes wins, losses, averages, and extremes", () => {
    const summary = summarizeTrades([
      trade({ symbol: "AAA", pnlUsd: 20, pnlPct: 20 }),
      trade({ symbol: "BBB", pnlUsd: 10, pnlPct: 40 }),
      trade({ symbol: "CCC", pnlUsd: -5, pnlPct: -10 }),
      trade({ symbol: "DDD", pnlUsd: -15, pnlPct: -30 }),
    ])
    assert.equal(summary.count, 4)
    assert.equal(summary.wins, 2)
    assert.equal(summary.losses, 2)
    assert.equal(summary.winRatePct, 50)
    assert.equal(summary.totalPnlUsd, 10)
    assert.equal(summary.avgWinPct, 30)
    assert.equal(summary.avgLossPct, -20)
    assert.equal(summary.best?.symbol, "BBB")
    assert.equal(summary.worst?.symbol, "DDD")
  })

  it("handles an empty book", () => {
    const summary = summarizeTrades([])
    assert.equal(summary.count, 0)
    assert.equal(summary.winRatePct, null)
    assert.equal(summary.avgWinPct, null)
    assert.equal(summary.avgLossPct, null)
    assert.equal(summary.best, null)
    assert.equal(summary.worst, null)
    assert.equal(summary.totalPnlUsd, 0)
  })

  it("labels lanes from the recorded source, then from the coin id", () => {
    const autoIds = new Set(["solana:AUTO"])
    assert.equal(tradeLane(trade({ coinId: "solana:AUTO" }), autoIds), "New listing")
    assert.equal(tradeLane(trade({ coinId: "solana:HAND", source: "manual" }), autoIds), "Manual")
    assert.equal(tradeLane(trade({ coinId: "solana:HAND" }), autoIds), "Manual")
    assert.equal(tradeLane(trade({ coinId: "bitcoin" }), autoIds), "Daily pick")
    assert.equal(tradeLane(trade({ coinId: "bitcoin", source: "new-listing-auto" }), autoIds), "New listing")
  })

  it("flags suspect prints and keeps the official record clean", () => {
    const qrl = trade({ symbol: "QRL", pnlUsd: 21656.23, pnlPct: 108281.15 })
    const wiped = trade({ symbol: "LARRY", pnlUsd: -20, pnlPct: -100 })
    const big = trade({ symbol: "SANTA", pnlUsd: 34.8, pnlPct: 174 })
    const ordinary = trade({ symbol: "ADA", pnlUsd: -8.18, pnlPct: -4.09 })
    assert.equal(isSuspectPrint(qrl), true)
    assert.equal(isSuspectPrint(wiped), true)
    assert.equal(isSuspectPrint(big), false)
    assert.equal(isSuspectPrint(ordinary), false)
    const audit = auditTrades([qrl, wiped, big, ordinary])
    assert.equal(audit.flagged.length, 2)
    assert.equal(audit.clean.count, 2)
    assert.equal(audit.clean.wins, 1)
    assert.equal(audit.clean.losses, 1)
    assert.equal(audit.clean.totalPnlUsd, 26.62)
  })

  it("ride lane totals are zero with no riders", () => {
    const empty = rideLaneSummary([])
    assert.equal(empty.count, 0)
    assert.equal(empty.totalPnlUsd, 0)
    assert.equal(empty.flatLineUsd, 0)
    assert.equal(empty.bestPeakPct, null)
    // Non-rider trades never count, however big they ran.
    const flat = rideLaneSummary([trade({ symbol: "ADA", pnlUsd: 34.8, pnlPct: 174 })])
    assert.equal(flat.count, 0)
    assert.equal(flat.totalPnlUsd, 0)
    assert.equal(flat.bestPeakPct, null)
  })

  it("ride lane totals a single rider against the flat line", () => {
    const one = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    const summary = rideLaneSummary([one])
    assert.equal(summary.count, 1)
    assert.equal(summary.totalPnlUsd, 9.99)
    assert.equal(summary.flatLineUsd, 0.8)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("ride lane totals mix a runner and a fizzle, flat line charged on each", () => {
    const runner = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    // A fizzled rider banks the +4% floor: it lost money against the flat line, and the totals must say so.
    const fizzle = trade({ symbol: "MEH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 9.5 })
    const summary = rideLaneSummary([runner, fizzle])
    assert.equal(summary.count, 2)
    assert.equal(summary.totalPnlUsd, 10.39)
    assert.equal(summary.flatLineUsd, 1.6)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("ride lane totals can trail the flat line when every rider fizzles", () => {
    const fizzleA = trade({ symbol: "MEH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 9.5 })
    const fizzleB = trade({ symbol: "BLAH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 8.25 })
    const summary = rideLaneSummary([fizzleA, fizzleB])
    assert.equal(summary.count, 2)
    assert.equal(summary.totalPnlUsd, 0.8)
    assert.equal(summary.flatLineUsd, 1.6)
    assert.ok(summary.totalPnlUsd < summary.flatLineUsd)
    assert.equal(summary.bestPeakPct, 9.5)
  })

  it("ride lane totals exclude a suspect-print rider from every field", () => {
    // ACHI-shaped: a rider whose closing print ran past +500% is quarantined, peak included.
    const moon = trade({ symbol: "ACHI", ride: true, costUsd: 10, pnlUsd: 136.07, pnlPct: 1360.7, peakPct: 1523.04 })
    const summary = rideLaneSummary([moon])
    assert.equal(summary.count, 0)
    assert.equal(summary.totalPnlUsd, 0)
    assert.equal(summary.flatLineUsd, 0)
    assert.equal(summary.bestPeakPct, null)
    // The −99% bound excludes too.
    const wiped = trade({ symbol: "GONE", ride: true, costUsd: 10, pnlUsd: -9.95, pnlPct: -99.5, peakPct: 121.5 })
    const wipedSummary = rideLaneSummary([wiped])
    assert.equal(wipedSummary.count, 0)
    assert.equal(wipedSummary.bestPeakPct, null)
  })

  it("ride lane totals count only official riders in a mixed set", () => {
    const one = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    const knight = trade({ symbol: "KNIGHT", ride: true, costUsd: 10, pnlUsd: 6.7, pnlPct: 67, peakPct: 85.55 })
    const brok = trade({ symbol: "BROK", ride: true, costUsd: 10, pnlUsd: 1.2, pnlPct: 12, peakPct: 24.44 })
    const achi = trade({ symbol: "ACHI", ride: true, costUsd: 10, pnlUsd: 136.07, pnlPct: 1360.7, peakPct: 1523.04 })
    const kys = trade({ symbol: "KYS", ride: true, costUsd: 10, pnlUsd: 153.78, pnlPct: 1537.8, peakPct: 1719.73 })
    const summary = rideLaneSummary([one, knight, brok, achi, kys])
    assert.equal(summary.count, 3)
    assert.equal(summary.totalPnlUsd, 17.89)
    assert.equal(summary.flatLineUsd, 2.4)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("paper USDC sim: sweepable is realized profit above what was already swept", () => {
    assert.equal(paperSweepableUsd(12.34, 0), 12.34)
    assert.equal(paperSweepableUsd(12.34, 5), 7.34)
    assert.equal(paperSweepableUsd(12.34, 12.34), 0)
    // Realized below the swept total (e.g. right after a reset) is a quiet $0.
    assert.equal(paperSweepableUsd(-2, 5), 0)
    assert.equal(paperSweepableUsd(0, 0), 0)
    assert.equal(paperSweepableUsd(Number.NaN, Number.NaN), 0)
  })

  it("paper USDC sim: a typed amount sweeps exactly that much, clamped to sweepable", () => {
    assert.equal(clampSweepAmountUsd(3.5, 10), 3.5)
    assert.equal(clampSweepAmountUsd(25, 10), 10)
    assert.equal(clampSweepAmountUsd(0, 10), 0)
    assert.equal(clampSweepAmountUsd(-1, 10), 0)
    assert.equal(clampSweepAmountUsd(Number.NaN, 10), 0)
    assert.equal(clampSweepAmountUsd(5, 0), 0)
  })

  it("paper USDC sim: swept profit drops the cash and equity tiles, P&L reconciles", () => {
    const fig = simAdjustedFigures({ cash: 90, equity: 130, startingBalance: 100 }, 12)
    assert.equal(fig.cash, 78)
    assert.equal(fig.equity, 118)
    assert.equal(fig.totalPnl, 18)
    assert.equal(fig.sweptShown, 12)
    // The open-position value (equity − cash) never changes.
    assert.equal(fig.equity - fig.cash, 40)
    // Zero swept is the identity.
    const untouched = simAdjustedFigures({ cash: 90, equity: 130, startingBalance: 100 }, 0)
    assert.equal(untouched.cash, 90)
    assert.equal(untouched.equity, 130)
    assert.equal(untouched.totalPnl, 30)
    // The clamp never takes a tile negative: swept shown caps at cash.
    const clamped = simAdjustedFigures({ cash: 5, equity: 45, startingBalance: 100 }, 12)
    assert.equal(clamped.sweptShown, 5)
    assert.equal(clamped.cash, 0)
    assert.equal(clamped.equity, 40)
  })

  it("carries the position source onto the closed trade", () => {
    const coin = { coinId: "solana:TOKEN", symbol: "NEW", name: "New Coin", price: 2 }
    const bought = autoBuyNewListings(freshState(now), [coin], now, ids, router)
    assert.equal(bought.bought.length, 1)
    const sold = sellPosition(bought.state, bought.state.positions[0].id, now, ids, router)
    assert.equal(sold.sold, true)
    assert.equal(sold.state.trades[0].source, "new-listing-auto")
    assert.equal(tradeLane(sold.state.trades[0], new Set(sold.state.seenListingIds)), "New listing")
  })
})
