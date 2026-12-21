import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { normalizeState } from "../src/normalize.ts"
import { autoBuyNewListings, buyNewListing, freshState, rebuyEligible } from "../src/paper.ts"
import type { AppState, ClosedTrade } from "../src/types.ts"

const T0 = new Date("2026-12-21T12:00:00Z")

function ids() {
  let n = 0
  return () => `id-${++n}`
}

const router = new PaperOrderRouter()

function winnerTrade(closedAt: Date, overrides: Partial<ClosedTrade> = {}): ClosedTrade {
  return {
    id: "t-1",
    coinId: "solana:WINNER",
    symbol: "WINNER",
    name: "Winner",
    qty: 10,
    entryPrice: 1,
    exitPrice: 1.08,
    costUsd: 10,
    proceedsUsd: 10.8,
    pnlUsd: 0.8,
    pnlPct: 8,
    openedAt: new Date(closedAt.getTime() - 10 * 60_000).toISOString(),
    closedAt: closedAt.toISOString(),
    reason: "take_profit",
    source: "new-listing-auto",
    flipVerified: true,
    ...overrides,
  }
}

function bookWith(trade: ClosedTrade, settingsPatch: Partial<AppState["settings"]> = {}): AppState {
  const base = freshState(T0, {
    ...DEFAULT_SETTINGS,
    newListingRebuyVerifiedWinners: true,
    newListingRebuyCooldownMinutes: 30,
    ...settingsPatch,
  })
  return {
    ...base,
    cash: 200,
    trades: [trade],
    seenListingIds: [trade.coinId],
  }
}

const listing = {
  coinId: "solana:WINNER",
  symbol: "WINNER",
  name: "Winner",
  price: 1.2,
  source: "new-listing-auto" as const,
}

describe("re-buys of verified winners (2026-12-21)", () => {
  it("allows one re-buy after the cooldown and stamps it", () => {
    const closedAt = new Date(T0.getTime() - 31 * 60_000)
    const state = bookWith(winnerTrade(closedAt))
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), true)
    const result = autoBuyNewListings(state, [listing], T0, ids(), router)
    assert.deepEqual(result.bought, ["WINNER"])
    assert.equal(result.state.positions[0].rebuy, true)
  })

  it("blocks the re-buy inside the cooldown", () => {
    const closedAt = new Date(T0.getTime() - 29 * 60_000)
    const state = bookWith(winnerTrade(closedAt))
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
    const result = autoBuyNewListings(state, [listing], T0, ids(), router)
    assert.deepEqual(result.bought, [])
  })

  it("blocks a NO EXIT winner (flipVerified false)", () => {
    const closedAt = new Date(T0.getTime() - 60 * 60_000)
    const state = bookWith(winnerTrade(closedAt, { flipVerified: false }))
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
    const result = autoBuyNewListings(state, [listing], T0, ids(), router)
    assert.deepEqual(result.bought, [])
  })

  it("blocks an unmeasured winner (no verdict stamp)", () => {
    const closedAt = new Date(T0.getTime() - 60 * 60_000)
    const state = bookWith(winnerTrade(closedAt, { flipVerified: undefined }))
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
  })

  it("blocks a verified loser", () => {
    const closedAt = new Date(T0.getTime() - 60 * 60_000)
    const state = bookWith(
      winnerTrade(closedAt, { pnlUsd: -0.4, pnlPct: -4, proceedsUsd: 9.6, reason: "stop_loss" }),
    )
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
  })

  it("blocks a third buy after the re-buy has closed", () => {
    const closedAt = new Date(T0.getTime() - 60 * 60_000)
    const first = winnerTrade(closedAt)
    const second = winnerTrade(new Date(T0.getTime() - 45 * 60_000), { id: "t-2", rebuy: true })
    const state = { ...bookWith(first), trades: [second, first] }
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
    const result = autoBuyNewListings(state, [listing], T0, ids(), router)
    assert.deepEqual(result.bought, [])
  })

  it("stays off when the setting is off", () => {
    const closedAt = new Date(T0.getTime() - 60 * 60_000)
    const state = bookWith(winnerTrade(closedAt), { newListingRebuyVerifiedWinners: false })
    assert.equal(rebuyEligible(state, "solana:WINNER", T0), false)
    const direct = buyNewListing(state, listing, 10, T0, ids(), router)
    assert.equal(direct.bought, false)
  })

  it("keeps the one-shot rule for a coin with no prior trade record", () => {
    const state = bookWith(winnerTrade(new Date(T0.getTime() - 60 * 60_000)))
    const other = { ...listing, coinId: "solana:OTHER", symbol: "OTHER" }
    const seenOnly: AppState = { ...state, trades: [], seenListingIds: ["solana:OTHER"] }
    const result = autoBuyNewListings(seenOnly, [other], T0, ids(), router)
    assert.deepEqual(result.bought, [])
  })

  it("carries the rebuy flag across a normalize reload and onto the closing trade", () => {
    const closedAt = new Date(T0.getTime() - 31 * 60_000)
    const state = bookWith(winnerTrade(closedAt))
    const result = autoBuyNewListings(state, [listing], T0, ids(), router)
    const reloaded = normalizeState(JSON.parse(JSON.stringify(result.state)))
    assert.equal(reloaded.positions[0].rebuy, true)
  })
})
