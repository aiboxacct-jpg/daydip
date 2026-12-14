import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { autoBuyNewListings, freshState, sellPosition } from "../src/paper.ts"
import { auditTrades, isSuspectPrint, summarizeTrades, tradeLane } from "../src/scorecard.ts"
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
