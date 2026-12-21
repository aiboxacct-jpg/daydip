import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { listingsFromDexScreener, listingsFromGeckoTerminal, filterListings } from "../src/listings.ts"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { autoBuyNewListings, buyNewListing, freshState, sellPosition } from "../src/paper.ts"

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

  it("survivor rule: a fresh coin younger than the minimum age is not eligible yet", () => {
    const young = { ...newborn, listedAt: "2026-12-14T11:31:00Z" } // 29 min old
    const kept = filterListings([young], { ...freshFilters, freshMinAgeMinutes: 30 }, now)
    assert.deepEqual(kept, [])
  })

  it("survivor rule: a fresh coin at exactly the minimum age is eligible", () => {
    // newborn listed at 11:30, now is 12:00 — exactly 30 minutes old.
    const kept = filterListings([newborn], { ...freshFilters, freshMinAgeMinutes: 30 }, now)
    assert.deepEqual(kept.map((row) => row.symbol), ["NEWBORN"])
  })

  it("survivor rule: the fresh max age still applies above the minimum", () => {
    const older = { ...newborn, listedAt: "2026-12-14T09:00:00Z" } // 3h old, past the 2h window
    const kept = filterListings([older], { ...freshFilters, freshMinAgeMinutes: 30 }, now)
    assert.deepEqual(kept, [])
  })

  it("survivor rule: a minimum of 0 leaves the lane exactly as it was", () => {
    const justBorn = { ...newborn, listedAt: "2026-12-14T11:59:00Z" } // 1 min old
    const kept = filterListings([justBorn], { ...freshFilters, freshMinAgeMinutes: 0 }, now)
    assert.deepEqual(kept.map((row) => row.symbol), ["NEWBORN"])
    const keptDefault = filterListings([justBorn], freshFilters, now)
    assert.deepEqual(keptDefault.map((row) => row.symbol), ["NEWBORN"])
  })

  it("survivor rule: the standard lane is untouched by the fresh minimum", () => {
    const standardCoin = {
      ...newborn,
      id: "solana:STANDARD",
      symbol: "STANDARD",
      listedAt: "2026-12-14T11:55:00Z", // 5 min old
      liquidityUsd: 60_000,
      volume24hUsd: 20_000,
    }
    const kept = filterListings([standardCoin], { ...freshFilters, freshMinAgeMinutes: 30 }, now)
    assert.deepEqual(kept.map((row) => row.symbol), ["STANDARD"])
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
    assert.equal(bought.state.cash, 0)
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

  it("fills up to the holdings target only when the auto rule is on", () => {
    const quiet = autoBuyNewListings(freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: false }), [coin], now, ids(), router)
    assert.deepEqual(quiet.bought, [])
    assert.equal(quiet.state.positions.length, 0)
    const armed = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 1, newListingBuyUsd: 100, newListingMinCashReserveUsd: 0 })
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

  it("chain gate: auto-buy only buys chains on the allowed list (SOL only by default)", () => {
    const rh = { coinId: "robinhood:0xabc", symbol: "RH", name: "RH Coin", price: 1 }
    const bsc = { coinId: "bsc:0xdef", symbol: "BSC1", name: "BSC Coin", price: 1 }
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 3, newListingBuyUsd: 10 })
    const result = autoBuyNewListings(start, [rh, bsc, coin], now, ids(), router)
    assert.deepEqual(result.bought, ["NEW"])
    assert.equal(result.state.positions.length, 1)
    assert.equal(result.state.positions[0].coinId, "solana:TOKEN")
    // Widening the list lets a parked chain buy again.
    const wide = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 3, newListingBuyUsd: 10, newListingAutoBuyChains: ["bsc"] })
    const bscOnly = autoBuyNewListings(wide, [rh, bsc, coin], now, ids(), router)
    assert.deepEqual(bscOnly.bought, ["BSC1"])
    // An empty list lifts the restriction entirely.
    const open = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 3, newListingBuyUsd: 10, newListingAutoBuyChains: [] })
    const all = autoBuyNewListings(open, [rh], now, ids(), router)
    assert.deepEqual(all.bought, ["RH"])
  })

  it("cash reserve: auto-buy stops before a buy would take cash below the reserve", () => {
    const coins = Array.from({ length: 10 }, (_, i) => ({
      coinId: `solana:RSV${i}`,
      symbol: `RS${i}`,
      name: `Reserve ${i}`,
      price: 1,
    }))
    // $100 book, $10 buys, $20 reserve: buys land at cash 90, 80, ...,
    // 20 — the buy at $30 cash lands exactly on the reserve and is
    // allowed; the next would breach it, so 8 buys and $20 stays put.
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 10, newListingBuyUsd: 10, newListingMinCashReserveUsd: 20 })
    const result = autoBuyNewListings(start, coins, now, ids(), router)
    assert.equal(result.bought.length, 8)
    assert.equal(result.state.cash, 20)
    assert.equal(result.state.positions.length, 8)
    // Reserve off (0): the book deploys the whole $100 as before.
    const open = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 10, newListingBuyUsd: 10, newListingMinCashReserveUsd: 0 })
    const all = autoBuyNewListings(open, coins, now, ids(), router)
    assert.equal(all.bought.length, 10)
    assert.equal(all.state.cash, 0)
  })

  it("refills a holding slot when a position sells", () => {
    const coins = [0, 1, 2].map((i) => ({
      coinId: `solana:REFILL${i}`,
      symbol: `RF${i}`,
      name: `Refill ${i}`,
      price: 1,
    }))
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingAutoBuy: true, newListingHoldingsTarget: 2, newListingBuyUsd: 10 })
    const first = autoBuyNewListings(start, coins, now, ids(), router)
    assert.equal(first.bought.length, 2)
    // Floor reached: no third buy while both positions are open.
    const capped = autoBuyNewListings(first.state, coins, now, ids(), router)
    assert.deepEqual(capped.bought, [])
    // Close one: holdings drop below the floor, so the third coin refills.
    const sold = sellPosition(first.state, first.state.positions[0].id, now, ids(), router)
    assert.equal(sold.sold, true)
    const refilled = autoBuyNewListings(sold.state, coins, now, ids(), router)
    assert.deepEqual(refilled.bought, ["RF2"])
    assert.equal(refilled.state.positions.length, 2)
    // Gross buys are still recorded for the record: 3 ids for the day.
    assert.equal(refilled.state.newListingBoughtIds.length, 3)
  })
})

describe("holdings-floor refill (2026-12-16, Matt's word)", () => {
  const router = new PaperOrderRouter()

  function ids() {
    let n = 0
    return () => `id-${++n}`
  }

  function coins(prefix: string, count: number, price = 1) {
    return Array.from({ length: count }, (_, i) => ({
      coinId: `solana:${prefix}${i}`,
      symbol: `${prefix}${i}`,
      name: `${prefix} ${i}`,
      price,
    }))
  }

  it("refills below the floor even when the old pacing window is exhausted", () => {
    // Four buys land inside one rolling hour — under the retired 4/hour
    // pace that froze further buys for the rest of the hour, sold coins
    // included. The floor rule ignores the hour entirely.
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingBuyUsd: 10 })
    const first = autoBuyNewListings(start, coins("FL", 4), now, ids(), router)
    assert.equal(first.bought.length, 4)
    let state = first.state
    for (const position of [...state.positions.slice(0, 2)]) {
      const sold = sellPosition(state, position.id, now, ids(), router)
      assert.equal(sold.sold, true)
      state = sold.state
    }
    assert.equal(state.positions.length, 2)
    // Five minutes later, still inside that same hour: the refill fires.
    const soon = new Date(now.getTime() + 5 * 60_000)
    const refilled = autoBuyNewListings(state, coins("NW", 3), soon, ids(), router)
    assert.equal(refilled.bought.length, 3)
    assert.equal(refilled.state.positions.length, 5)
  })

  it("stops refilling at the holdings target", () => {
    const rich = freshState(now, { ...DEFAULT_SETTINGS, startingBalance: 1000, newListingBuyUsd: 10 })
    const filled = autoBuyNewListings(rich, coins("TP", 12), now, ids(), router)
    assert.equal(filled.bought.length, 10)
    assert.equal(filled.state.positions.length, 10)
    assert.equal(filled.state.cash, 900)
    // At the floor there is nothing to refill, however good the feed is.
    const more = autoBuyNewListings(filled.state, coins("XT", 3), now, ids(), router)
    assert.deepEqual(more.bought, [])
    // A book part-way there only tops up the difference.
    const partial = autoBuyNewListings(rich, coins("PT", 7), now, ids(), router)
    assert.equal(partial.state.positions.length, 7)
    const topped = autoBuyNewListings(partial.state, coins("TU", 5), now, ids(), router)
    assert.equal(topped.bought.length, 3)
    assert.equal(topped.state.positions.length, 10)
  })

  it("stops when cash cannot fund the next full buy", () => {
    // $25 free and a floor of 10: two full $10 buys land, the third
    // would be a partial buy, so the refill stops at 2 holdings.
    const poor = freshState(now, { ...DEFAULT_SETTINGS, startingBalance: 25, newListingBuyUsd: 10, newListingMinCashReserveUsd: 0 })
    const filled = autoBuyNewListings(poor, coins("CS", 5), now, ids(), router)
    assert.equal(filled.bought.length, 2)
    assert.equal(filled.state.positions.length, 2)
    assert.equal(filled.state.cash, 5)
  })

  it("stops when no eligible candidates remain", () => {
    const start = freshState(now, { ...DEFAULT_SETTINGS, newListingBuyUsd: 10 })
    const empty = autoBuyNewListings(start, [], now, ids(), router)
    assert.deepEqual(empty.bought, [])
    // Every candidate already bought once: the one-buy-per-listing rule
    // leaves nothing eligible even though the book is below the floor.
    const one = coins("SN", 1)
    const bought = autoBuyNewListings(start, one, now, ids(), router)
    assert.equal(bought.bought.length, 1)
    const sold = sellPosition(bought.state, bought.state.positions[0].id, now, ids(), router)
    const again = autoBuyNewListings(sold.state, one, now, ids(), router)
    assert.deepEqual(again.bought, [])
    // An entry-guard set that confirms nothing also leaves nothing.
    const guarded = autoBuyNewListings(start, coins("GD", 3), now, ids(), router, new Set())
    assert.deepEqual(guarded.bought, [])
  })

  it("does not auto-buy at or above the floor, manual holdings included", () => {
    const start = freshState(now, { ...DEFAULT_SETTINGS, startingBalance: 1000, newListingBuyUsd: 10 })
    // Ten manual buys fill the book without the auto-buyer firing once.
    let state = start
    for (const coin of coins("MN", 10)) {
      const manual = buyNewListing(state, coin, 10, now, ids(), router)
      assert.equal(manual.bought, true)
      state = manual.state
    }
    assert.equal(state.positions.length, 10)
    const atFloor = autoBuyNewListings(state, coins("AF", 3), now, ids(), router)
    assert.deepEqual(atFloor.bought, [])
    // An eleventh manual buy puts the book above the floor: still none.
    const extra = buyNewListing(state, coins("OV", 1)[0], 10, now, ids(), router)
    assert.equal(extra.bought, true)
    const above = autoBuyNewListings(extra.state, coins("AF", 3), now, ids(), router)
    assert.deepEqual(above.bought, [])
    assert.equal(above.state.positions.length, 11)
  })
})

describe("standard-lane minimum age (2026-12-21)", () => {
  const now = new Date("2026-12-14T12:00:00Z")
  const stdFilters = {
    minLiquidityUsd: 50_000,
    minVolume24hUsd: 10_000,
    maxAgeDays: 7,
    freshCatch: false,
  }
  const stdCoin = (listedAt: string) => ({
    id: "solana:STDAGE",
    symbol: "STDAGE",
    name: "Std Age",
    chain: "solana",
    chainLabel: "Solana",
    exchange: "Raydium",
    listedAt,
    price: 1,
    change24hPct: 0,
    liquidityUsd: 60_000,
    volume24hUsd: 20_000,
    url: "",
  })

  it("a standard coin younger than the floor is not eligible yet (the RAILGHO shape)", () => {
    const kept = filterListings([stdCoin("2026-12-14T11:57:00Z")], { ...stdFilters, minAgeMinutes: 30 }, now) // 3 min old
    assert.deepEqual(kept, [])
  })

  it("a standard coin at exactly the floor is eligible", () => {
    const kept = filterListings([stdCoin("2026-12-14T11:30:00Z")], { ...stdFilters, minAgeMinutes: 30 }, now) // 30 min old
    assert.deepEqual(kept.map((row) => row.symbol), ["STDAGE"])
  })

  it("a floor of 0 leaves the standard lane exactly as it was", () => {
    const kept = filterListings([stdCoin("2026-12-14T11:59:00Z")], { ...stdFilters, minAgeMinutes: 0 }, now) // 1 min old
    assert.deepEqual(kept.map((row) => row.symbol), ["STDAGE"])
    const keptDefault = filterListings([stdCoin("2026-12-14T11:59:00Z")], stdFilters, now)
    assert.deepEqual(keptDefault.map((row) => row.symbol), ["STDAGE"])
  })

  it("a future listedAt is not eligible while a floor is set", () => {
    const kept = filterListings([stdCoin("2026-12-14T12:05:00Z")], { ...stdFilters, minAgeMinutes: 30 }, now)
    assert.deepEqual(kept, [])
  })
})
