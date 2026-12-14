import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { normalizeState } from "../src/normalize.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { inferPositionSource, isListingCoinId } from "../src/positionSource.ts"
import { applyRiskExits, buyNewListing, freshState, noteListingMarks, sellPosition } from "../src/paper.ts"
import { quoteFromDexScreener, quoteFromGeckoTerminalToken } from "../src/quotes.ts"
import { quoteIdsFromUrl } from "../src/quotesRoute.ts"
import type { Settings } from "../src/types.ts"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"

const now = new Date("2026-12-14T12:00:00Z")
const router = new PaperOrderRouter()

function ids() {
  let n = 0
  return () => `id-${++n}`
}

describe("position source", () => {
  it("keeps old CoinGecko positions on the daily book and chain ids as manual picks", () => {
    assert.equal(isListingCoinId("bitcoin"), false)
    assert.equal(isListingCoinId("solana:TOKEN"), true)
    assert.equal(inferPositionSource(undefined, "bitcoin", new Set()), "daily")
    assert.equal(inferPositionSource(undefined, "solana:TOKEN", new Set()), "manual")
    assert.equal(inferPositionSource(undefined, "solana:TOKEN", new Set(["solana:TOKEN"])), "new-listing-auto")
    assert.equal(inferPositionSource("daily", "solana:TOKEN", new Set()), "daily")
    const loaded = normalizeState({
      settings: DEFAULT_SETTINGS,
      cash: 9900,
      positions: [{
        id: "meh",
        coinId: "eth:0xabc",
        symbol: "MEH",
        name: "Meh",
        qty: 10,
        entryPrice: 1,
        costUsd: 100,
        openedAt: now.toISOString(),
        tradingDay: "2026-12-14",
        takeProfitPrice: 1.08,
        stopLossPrice: 0.96,
        lastPrice: 1,
      }],
      newListingBoughtIds: ["eth:0xabc"],
    })
    assert.equal(loaded.positions[0].source, "new-listing-auto")
    assert.equal(loaded.positions[0].chain, "Eth")
    const daily = normalizeState({
      positions: [{
        id: "btc",
        coinId: "bitcoin",
        symbol: "BTC",
        name: "Bitcoin",
        qty: 1,
        entryPrice: 100,
        costUsd: 100,
        openedAt: now.toISOString(),
        tradingDay: "2026-12-14",
        takeProfitPrice: 108,
        stopLossPrice: 96,
        lastPrice: 100,
      }],
    })
    assert.equal(daily.positions[0].source, "daily")
  })
})

describe("my picks sells and marks", () => {
  it("sells a manual pick at the last price and leaves the daily book alone", () => {
    const start = freshState(now)
    const manual = buyNewListing(start, {
      coinId: "solana:TOKEN",
      symbol: "NEW",
      name: "New Coin",
      price: 2,
      chain: "Solana",
      exchange: "Raydium",
    }, 100, now, ids(), router).state
    const sold = sellPosition(manual, manual.positions[0].id, now, ids(), router)
    assert.equal(sold.sold, true)
    assert.equal(sold.state.positions.length, 0)
    assert.equal(sold.state.trades[0].reason, "manual")
    assert.equal(sold.state.cash, 10000)
  })

  it("does not end-of-day sell a manual pick, and does take profit when a fresh price is supplied", () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, endOfDaySell: true, autoRun: false }
    const held = buyNewListing(freshState(now, settings), {
      coinId: "solana:TOKEN",
      symbol: "NEW",
      name: "New Coin",
      price: 2,
    }, 100, now, ids(), router).state
    const nextMorning = new Date("2026-12-15T08:05:00Z")
    const kept = applyRiskExits(held, new Map([["solana:TOKEN", 2]]), nextMorning, ids(), router)
    assert.equal(kept.positions.length, 1)
    assert.equal(kept.trades.length, 0)
    const target = held.positions[0].takeProfitPrice
    const closed = applyRiskExits(held, new Map([["solana:TOKEN", target]]), nextMorning, ids(), router)
    assert.equal(closed.positions.length, 0)
    assert.equal(closed.trades[0].reason, "take_profit")
  })

  it("marks a listing stale when this refresh had no price for it", () => {
    const held = buyNewListing(freshState(now), {
      coinId: "solana:TOKEN",
      symbol: "NEW",
      name: "New Coin",
      price: 2,
    }, 100, now, ids(), router).state
    const stale = noteListingMarks(held, new Set())
    assert.equal(stale.positions[0].priceStale, true)
    assert.equal(stale.positions[0].lastPrice, 2)
    const fresh = noteListingMarks(stale, new Set(["solana:TOKEN"]))
    assert.equal(fresh.positions[0].priceStale, false)
  })
})

describe("listing quote parsers", () => {
  it("reads a GeckoTerminal token price and the best DexScreener pair", () => {
    const gecko = quoteFromGeckoTerminalToken("eth:0xabc", { data: { attributes: { price_usd: "1.5" } } })
    assert.deepEqual(gecko, { id: "eth:0xabc", price: 1.5 })
    assert.equal(quoteFromGeckoTerminalToken("eth:0xabc", { data: { attributes: { price_usd: "0" } } }), null)
    const dex = quoteFromDexScreener("solana:MINT", [
      { priceUsd: "0.2", liquidity: { usd: 1000 } },
      { priceUsd: "0.4", liquidity: { usd: 9000 } },
    ])
    assert.deepEqual(dex, { id: "solana:MINT", price: 0.4 })
    const ids = quoteIdsFromUrl(new URL("http://local/api/quotes?ids=solana:MINT,bitcoin,solana:MINT,eth:0xabc"))
    assert.deepEqual(ids, ["solana:MINT", "eth:0xabc"])
  })
})
