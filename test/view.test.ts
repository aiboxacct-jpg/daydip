import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { freshState } from "../src/paper.ts"
import { guardedMark } from "../src/scorecard.ts"
import { present } from "../src/view.ts"
import type { AppState, ClosedTrade, Position } from "../src/types.ts"

const now = new Date("2026-12-16T12:00:00Z")

function position(partial: Partial<Position>): Position {
  return {
    id: "p1",
    coinId: "solana:abc",
    symbol: "ABC",
    name: "ABC",
    qty: 100,
    entryPrice: 0.1,
    costUsd: 10,
    openedAt: now.toISOString(),
    tradingDay: "2026-12-16",
    takeProfitPrice: 0.108,
    stopLossPrice: 0.096,
    lastPrice: 0.1,
    source: "new-listing-auto",
    ...partial,
  }
}

function book(positions: Position[], partial: Partial<AppState> = {}): AppState {
  const state = freshState(now)
  return { ...state, cash: 90, positions, ...partial }
}

describe("guarded open marks", () => {
  it("values a phantom-marked position at its last trusted mark and flags it", () => {
    // Raw print is +49,900%; the trail's newest trusted mark is 0.11 (+10%).
    const dash = present(book([position({ lastPrice: 50, recentMarks: [0.1, 0.11, 50] })]), now)
    const view = dash.positions[0]
    assert.equal(view.markSuspect, true)
    assert.equal(view.effectivePrice, 0.11)
    assert.equal(view.valueUsd, 11)
    assert.equal(view.unrealizedPnl, 1)
    assert.equal(view.rawUnrealizedPnl, 4990)
    assert.equal(dash.markSuspectCount, 1)
    assert.equal(dash.markSuspectExcludedUsd, 4989)
    assert.equal(dash.positionsValue, 11)
    assert.equal(dash.equity, 101)
    assert.equal(dash.unrealizedPnl, 1)
  })

  it("falls back to cost when the whole trail is suspect (AGENC shape)", () => {
    const dash = present(book([position({ lastPrice: 50, recentMarks: [40, 45, 50] })]), now)
    const view = dash.positions[0]
    assert.equal(view.markSuspect, true)
    assert.equal(view.effectivePrice, 0.1)
    assert.equal(view.valueUsd, 10)
    assert.equal(view.unrealizedPnl, 0)
    assert.equal(dash.equity, 100)
  })

  it("guards a crash print at or below -99% the same way", () => {
    const dash = present(book([position({ lastPrice: 0.0005, recentMarks: [0.1, 0.09, 0.0005] })]), now)
    const view = dash.positions[0]
    assert.equal(view.markSuspect, true)
    assert.equal(view.effectivePrice, 0.09)
    assert.equal(view.valueUsd, 9)
    assert.equal(view.unrealizedPnl, -1)
  })

  it("un-flags once the current mark is back inside the bounds", () => {
    const dash = present(book([position({ lastPrice: 0.12, recentMarks: [0.1, 50, 0.12] })]), now)
    const view = dash.positions[0]
    assert.equal(view.markSuspect, false)
    assert.equal(view.effectivePrice, 0.12)
    assert.equal(view.valueUsd, 12)
    assert.equal(dash.markSuspectCount, 0)
    assert.equal(dash.markSuspectExcludedUsd, 0)
  })

  it("leaves normal positions exactly as before", () => {
    const dash = present(book([position({ lastPrice: 0.105, recentMarks: [0.1, 0.102, 0.105] })]), now)
    const view = dash.positions[0]
    assert.equal(view.markSuspect, false)
    assert.equal(view.effectivePrice, 0.105)
    assert.equal(view.valueUsd, 10.5)
    assert.equal(view.unrealizedPnl, 0.5)
    assert.equal(view.rawUnrealizedPnl, view.unrealizedPnl)
    assert.equal(dash.equity, 100.5)
  })

  it("keeps the closed-trade quarantine untouched alongside flagged marks", () => {
    const suspectTrade: ClosedTrade = {
      id: "t1",
      coinId: "qrl",
      symbol: "QRL",
      name: "QRL",
      qty: 1,
      entryPrice: 1,
      exitPrice: 100,
      costUsd: 10,
      proceedsUsd: 1000,
      pnlUsd: 990,
      pnlPct: 9900,
      openedAt: now.toISOString(),
      closedAt: now.toISOString(),
      reason: "take_profit",
    }
    const dash = present(
      book([position({ lastPrice: 50, recentMarks: [40, 45, 50] })], {
        trades: [suspectTrade],
        quarantinedUsd: 990,
      }),
      now,
    )
    assert.equal(dash.suspectCount, 1)
    assert.equal(dash.quarantinedUsd, 990)
    assert.equal(dash.realizedPnl, 0)
    assert.equal(dash.markSuspectCount, 1)
    assert.equal(dash.equity, 100)
  })

  it("guardedMark passes a clean position through at lastPrice", () => {
    const mark = guardedMark(position({ lastPrice: 0.2 }))
    assert.equal(mark.markSuspect, false)
    assert.equal(mark.price, 0.2)
    assert.equal(mark.rawUnrealizedPnl, 10)
  })
})
