import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { listingsFromDexScreener, listingsFromGeckoTerminal, filterListings } from "../src/listings.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { autoBuyNewListings, buyNewListing, freshState } from "../src/paper.ts"

const now = new Date("2026-12-14T12:00:00Z")

const gecko = {
  data: [
    {
      id: "solana_pool",
      type: "pool",
      attributes: {
        base_token_price_usd: "1.25",
        address: "POOL",
        name: "New Coin / SOL",
        pool_created_at: "2026-12-14T00:00:00Z",
        price_change_percentage: { h24: "-5.5" },
        volume_usd: { h24: "80000" },
        reserve_in_usd: "120000",
      },
      relationships: {
        base_token: { data: { id: "solana_TOKEN", type: "token" } },
        network: { data: { id: "solana", type: "network" } },
        dex: { data: { id: "raydium", type: "dex" } },
      },
    },
    {
      id: "solana_junk",
      type: "pool",
      attributes: {
        base_token_price_usd: "1",
        address: "JUNKPOOL",
        name: "Junk / SOL",
        pool_created_at: "2026-12-14T00:00:00Z",
        volume_usd: { h24: "10" },
        reserve_in_usd: "0",
      },
      relationships: {
        base_token: { data: { id: "solana_JUNK", type: "token" } },
        network: { data: { id: "solana", type: "network" } },
        dex: { data: { id: "raydium", type: "dex" } },
      },
    },
    {
      id: "solana_old",
      type: "pool",
      attributes: {
        base_token_price_usd: "2",
        address: "OLDPOOL",
        name: "Old / SOL",
        pool_created_at: "2026-12-01T00:00:00Z",
        price_change_percentage: { h24: "1" },
        volume_usd: { h24: "90000" },
        reserve_in_usd: "200000",
      },
      relationships: {
        base_token: { data: { id: "solana_OLD", type: "token" } },
        network: { data: { id: "solana", type: "network" } },
        dex: { data: { id: "raydium", type: "dex" } },
      },
    },
    {
      id: "solana_thin",
      type: "pool",
      attributes: {
        base_token_price_usd: "0.5",
        address: "THINPOOL",
        name: "Thin / SOL",
        pool_created_at: "2026-12-14T06:00:00Z",
        volume_usd: { h24: "100" },
        reserve_in_usd: "4000",
      },
      relationships: {
        base_token: { data: { id: "solana_THIN", type: "token" } },
        network: { data: { id: "solana", type: "network" } },
        dex: { data: { id: "raydium", type: "dex" } },
      },
    },
  ],
  included: [
    { id: "solana_TOKEN", type: "token", attributes: { address: "TOKEN", name: "New Coin", symbol: "new" } },
    { id: "solana_JUNK", type: "token", attributes: { address: "JUNK", name: "Junk", symbol: "junk" } },
    { id: "solana_OLD", type: "token", attributes: { address: "OLD", name: "Old Coin", symbol: "old" } },
    { id: "solana_THIN", type: "token", attributes: { address: "THIN", name: "Thin Coin", symbol: "thin" } },
    { id: "raydium", type: "dex", attributes: { name: "Raydium" } },
  ],
}

describe("new listing parsers", () => {
  it("reads a GeckoTerminal pool and drops zero liquidity", () => {
    const listings = listingsFromGeckoTerminal(gecko)
    assert.deepEqual(listings.map((row) => row.symbol), ["THIN", "NEW", "OLD"])
    const fresh = listings.find((row) => row.symbol === "NEW")
    assert.equal(fresh?.name, "New Coin")
    assert.equal(fresh?.chain, "Solana")
    assert.equal(fresh?.exchange, "Raydium")
    assert.equal(fresh?.price, 1.25)
    assert.equal(fresh?.change24hPct, -5.5)
    assert.equal(fresh?.liquidityUsd, 120000)
    assert.equal(fresh?.volume24hUsd, 80000)
    assert.equal(fresh?.id, "solana:TOKEN")
    assert.match(fresh?.url ?? "", /geckoterminal\.com\/solana\/pools\/POOL/)
  })

  it("reads a DexScreener pair and skips a pair with no liquidity", () => {
    const listings = listingsFromDexScreener([
      {
        chainId: "solana",
        dexId: "pumpfun",
        url: "https://dexscreener.com/solana/pair",
        priceUsd: "0.2",
        liquidity: { usd: 60000 },
        volume: { h24: 15000 },
        priceChange: { h24: 12 },
        pairCreatedAt: Date.parse("2026-12-14T08:00:00Z"),
        baseToken: { address: "Mint111", name: "Jerry", symbol: "jerrylob" },
      },
      {
        chainId: "solana",
        dexId: "pumpfun",
        priceUsd: "0.1",
        volume: { h24: 10 },
        pairCreatedAt: Date.parse("2026-12-14T08:00:00Z"),
        baseToken: { address: "Mint222", name: "Empty", symbol: "empty" },
      },
    ])
    assert.equal(listings.length, 1)
    assert.equal(listings[0].symbol, "JERRYLOB")
    assert.equal(listings[0].liquidityUsd, 60000)
    assert.equal(listings[0].exchange, "pumpfun")
    assert.equal(listings[0].url, "https://dexscreener.com/solana/pair")
  })
})

describe("new listing filters", () => {
  const parsed = listingsFromGeckoTerminal(gecko)
  const filters = {
    minLiquidityUsd: DEFAULT_SETTINGS.newListingMinLiquidityUsd,
    minVolume24hUsd: DEFAULT_SETTINGS.newListingMinVolume24hUsd,
    maxAgeDays: DEFAULT_SETTINGS.newListingMaxAgeDays,
  }

  it("keeps pools inside the liquidity, volume, and age floors", () => {
    const kept = filterListings(parsed, filters, now)
    assert.deepEqual(kept.map((row) => row.symbol), ["NEW"])
  })

  it("drops a pool that is older than the age cap even with deep liquidity", () => {
    const kept = filterListings(parsed, { ...filters, maxAgeDays: 7 }, now)
    assert.equal(kept.some((row) => row.symbol === "OLD"), false)
    const wider = filterListings(parsed, { ...filters, maxAgeDays: 30 }, now)
    assert.equal(wider.some((row) => row.symbol === "OLD"), true)
  })
})

describe("fresh-catch lane", () => {
  const freshFilters = {
    minLiquidityUsd: 50_000,
    minVolume24hUsd: 10_000,
    maxAgeDays: 7,
    freshCatch: true,
    freshMaxAgeHours: 2,
    freshMinLiquidityUsd: 5_000,
  }
  const newborn = {
    id: "solana:NEWBORN",
    name: "Newborn",
    symbol: "NEWBORN",
    chain: "Solana",
    exchange: "PumpSwap",
    listedAt: "2026-12-14T11:30:00Z",
    price: 0.01,
    change24hPct: 0,
    liquidityUsd: 6_000,
    volume24hUsd: 0,
    url: "https://example.com/newborn",
  }

  it("keeps a just-listed coin with no volume on the fresh liquidity floor alone", () => {
    const kept = filterListings([newborn], freshFilters, now)
    assert.deepEqual(kept.map((row) => row.symbol), ["NEWBORN"])
  })

  it("drops the same coin once it is older than the fresh window", () => {
    const older = { ...newborn, listedAt: "2026-12-14T09:00:00Z" }
    const kept = filterListings([older], freshFilters, now)
    assert.deepEqual(kept, [])
  })

  it("drops a just-listed coin under the fresh liquidity floor", () => {
    const thin = { ...newborn, liquidityUsd: 4_999 }
    const kept = filterListings([thin], freshFilters, now)
    assert.deepEqual(kept, [])
  })

  it("does not apply the lane when fresh catch is off", () => {
    const kept = filterListings([newborn], { ...freshFilters, freshCatch: false }, now)
    assert.deepEqual(kept, [])
  })
})

describe("paper buys of new listings", () => {
  const router = new PaperOrderRouter()
  const coin = { coinId: "solana:TOKEN", symbol: "NEW", name: "New Coin", price: 1.25 }

  function ids() {
    let n = 0
    return () => `id-${++n}`
  }

  it("spends the paper amount and sets the same take-profit and stop", () => {
    const start = freshState(now)
    const bought = buyNewListing(start, coin, 100, now, ids(), router)
    assert.equal(bought.bought, true)
    assert.equal(bought.state.cash, 9900)
    assert.equal(bought.state.lastRunTradingDay, null)
    assert.equal(bought.state.positions.length, 1)
    assert.equal(bought.state.positions[0].entryPrice, 1.25)
    assert.equal(bought.state.positions[0].takeProfitPrice, 1.25 * 1.08)
    assert.equal(bought.state.positions[0].stopLossPrice, 1.25 * 0.96)
    assert.equal(bought.state.positions[0].source, "manual")
    const again = buyNewListing(bought.state, coin, 100, now, ids(), router)
    assert.equal(again.bought, false)
    assert.equal(again.state.positions.length, 1)
  })

  it("buys up to N passing listings per day only when the auto rule is on", () => {
    const quiet = autoBuyNewListings(freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: false }), [coin], now, ids(), router)
    assert.deepEqual(quiet.bought, [])
    assert.equal(quiet.state.positions.length, 0)
    const armed = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingAutoCount: 1, newListingBuyUsd: 100 })
    const other = { coinId: "solana:THIN", symbol: "THIN", name: "Thin", price: 0.5 }
    const first = autoBuyNewListings(armed, [coin, other], now, ids(), router)
    assert.deepEqual(first.bought, ["NEW"])
    assert.equal(first.state.positions.length, 1)
    assert.equal(first.state.positions[0].source, "new-listing-auto")
    const second = autoBuyNewListings(first.state, [coin, other], now, ids(), router)
    assert.deepEqual(second.bought, [])
    assert.equal(second.state.positions.length, 1)
  })

  it("entry guard: only buys coins confirmed on two feed reads when a confirmed set is given", () => {
    const start = freshState(now)
    const unconfirmed = autoBuyNewListings(start, [coin], now, ids(), router, new Set())
    assert.deepEqual(unconfirmed.bought, [])
    assert.equal(unconfirmed.state.positions.length, 0)
    const confirmed = autoBuyNewListings(start, [coin], now, ids(), router, new Set([coin.coinId]))
    assert.deepEqual(confirmed.bought, ["NEW"])
    // Without a confirmed set, the old single-read behavior is unchanged.
    const legacy = autoBuyNewListings(start, [coin], now, ids(), router)
    assert.deepEqual(legacy.bought, ["NEW"])
  })

  it("paces auto-buys to the per-hour max across a rolling hour", () => {
    const coins = [0, 1, 2, 3, 4].map((i) => ({
      coinId: `solana:PACED${i}`,
      symbol: `PC${i}`,
      name: `Paced ${i}`,
      price: 1,
    }))
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoCount: 20 })
    assert.equal(start.settings.newListingMaxPerHour, 4)
    const first = autoBuyNewListings(start, coins, now, ids(), router)
    assert.equal(first.bought.length, 4)
    // The hour is full: nothing more buys right away, even with daily room left.
    const blocked = autoBuyNewListings(first.state, coins, now, ids(), router)
    assert.deepEqual(blocked.bought, [])
    // 61 minutes later the window has rolled: the remaining coin can buy.
    const later = new Date(now.getTime() + 61 * 60_000)
    const second = autoBuyNewListings(blocked.state, coins, later, ids(), router)
    assert.equal(second.bought.length, 1)
    assert.equal(second.state.positions.length, 5)
  })
})
