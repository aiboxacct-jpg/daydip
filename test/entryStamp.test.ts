import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { normalizeState } from "../src/normalize.ts"
import { autoBuyNewListings, buyNewListing, freshState, sellPosition } from "../src/paper.ts"
import type { AppState } from "../src/types.ts"

const now = new Date("2026-12-20T12:00:00Z")

function ids() {
  let n = 0
  return () => `id-${++n}`
}

const router = new PaperOrderRouter()

function book(cash = 100): AppState {
  return { ...freshState(now, { ...DEFAULT_SETTINGS }), cash }
}

describe("entry stamps (2026-12-20)", () => {
  it("stamps liquidity, volume and age on the position at buy time", () => {
    const listedAt = new Date(now.getTime() - 42 * 60_000).toISOString()
    const bought = buyNewListing(
      book(),
      {
        coinId: "solana:STAMPED",
        symbol: "STAMPED",
        name: "Stamped",
        price: 2,
        liquidityUsd: 7_500,
        volume24hUsd: 1_234.5,
        listedAt,
        source: "new-listing-auto",
      },
      10,
      now,
      ids(),
      router,
    )
    assert.equal(bought.bought, true)
    const position = bought.state.positions[0]
    assert.equal(position.entryLiquidityUsd, 7_500)
    assert.equal(position.entryVolume24hUsd, 1_234.5)
    assert.equal(position.entryAgeMinutes, 42)
  })

  it("carries the stamps onto the closing trade", () => {
    const listedAt = new Date(now.getTime() - 15 * 60_000).toISOString()
    const bought = buyNewListing(
      book(),
      {
        coinId: "solana:CARRY",
        symbol: "CARRY",
        name: "Carry",
        price: 1,
        liquidityUsd: 5_000,
        volume24hUsd: 0,
        listedAt,
        source: "manual",
      },
      10,
      now,
      ids(),
      router,
    )
    assert.equal(bought.bought, true)
    const sold = sellPosition(bought.state, bought.state.positions[0].id, now, ids(), router)
    assert.equal(sold.sold, true)
    const trade = sold.state.trades[0]
    assert.equal(trade.entryLiquidityUsd, 5_000)
    assert.equal(trade.entryVolume24hUsd, 0)
    assert.equal(trade.entryAgeMinutes, 15)
  })

  it("leaves the stamp absent when the buy carries no listing data", () => {
    const bought = buyNewListing(
      book(),
      { coinId: "solana:BARE", symbol: "BARE", name: "Bare", price: 1, source: "manual" },
      10,
      now,
      ids(),
      router,
    )
    assert.equal(bought.bought, true)
    const position = bought.state.positions[0]
    assert.equal("entryLiquidityUsd" in position, false)
    assert.equal("entryVolume24hUsd" in position, false)
    assert.equal("entryAgeMinutes" in position, false)
    const sold = sellPosition(bought.state, position.id, now, ids(), router)
    assert.equal(sold.sold, true)
    assert.equal("entryLiquidityUsd" in sold.state.trades[0], false)
  })

  it("never fabricates: unusable values and a future listedAt stamp nothing", () => {
    const bought = buyNewListing(
      book(),
      {
        coinId: "solana:SKEW",
        symbol: "SKEW",
        name: "Skew",
        price: 1,
        liquidityUsd: Number.NaN,
        volume24hUsd: -5,
        listedAt: new Date(now.getTime() + 60_000).toISOString(),
        source: "manual",
      },
      10,
      now,
      ids(),
      router,
    )
    assert.equal(bought.bought, true)
    const position = bought.state.positions[0]
    assert.equal("entryLiquidityUsd" in position, false)
    assert.equal("entryVolume24hUsd" in position, false)
    assert.equal("entryAgeMinutes" in position, false)
  })

  it("stamps auto-buys the same way (the tick's path)", () => {
    const state = {
      ...book(100),
      settings: {
        ...DEFAULT_SETTINGS,
        newListingAutoBuy: true,
        newListingHoldingsTarget: 1,
        newListingBuyUsd: 10,
        newListingMinCashReserveUsd: 0,
        newListingAutoBuyChains: [] as string[],
      },
    }
    const listedAt = new Date(now.getTime() - 90 * 60_000).toISOString()
    const result = autoBuyNewListings(
      state,
      [
        {
          coinId: "solana:AUTO",
          symbol: "AUTO",
          name: "Auto",
          price: 1,
          liquidityUsd: 62_000,
          volume24hUsd: 40_000,
          listedAt,
        },
      ],
      now,
      ids(),
      router,
    )
    assert.deepEqual(result.bought, ["AUTO"])
    const position = result.state.positions[0]
    assert.equal(position.entryLiquidityUsd, 62_000)
    assert.equal(position.entryVolume24hUsd, 40_000)
    assert.equal(position.entryAgeMinutes, 90)
  })

  it("survives a normalize round-trip (the runner reloads the book every tick)", () => {
    const listedAt = new Date(now.getTime() - 7 * 60_000).toISOString()
    const bought = buyNewListing(
      book(),
      {
        coinId: "solana:ROUNDTRIP",
        symbol: "ROUNDTRIP",
        name: "Roundtrip",
        price: 1,
        liquidityUsd: 9_999,
        volume24hUsd: 3_333,
        listedAt,
        source: "new-listing-auto",
      },
      10,
      now,
      ids(),
      router,
    )
    const reloaded = normalizeState(JSON.parse(JSON.stringify(bought.state)))
    const position = reloaded.positions[0]
    assert.equal(position.entryLiquidityUsd, 9_999)
    assert.equal(position.entryVolume24hUsd, 3_333)
    assert.equal(position.entryAgeMinutes, 7)
  })
})
