import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { BELOW_AVG_WEIGHT, DROP_24H_WEIGHT } from "../src/defaults.ts"
import { cheapnessScore, pctBelowAverage, rankWatchlist } from "../src/rank.ts"
import type { MarketCoin } from "../src/types.ts"

function coin(partial: Partial<MarketCoin> & Pick<MarketCoin, "coinId" | "symbol" | "price" | "marketCap" | "avg7d">): MarketCoin {
  return {
    name: partial.symbol,
    change24hPct: 0,
    historyPoints: 12,
    ...partial,
  }
}

describe("cheapness score", () => {
  it("weights the discount to the 7-day average and the 24h drop", () => {
    const below = pctBelowAverage(80, 100)
    assert.equal(below, 20)
    assert.equal(cheapnessScore(below, -10), below * BELOW_AVG_WEIGHT + 10 * DROP_24H_WEIGHT)
    assert.equal(cheapnessScore(20, -10), 17)
  })

  it("ignores a 24h gain", () => {
    assert.equal(cheapnessScore(0, 12), 0)
    assert.equal(cheapnessScore(0, -4), 1.2)
  })
})

describe("rankWatchlist", () => {
  it("drops stablecoins and $1 pegs, and keeps real coins near a dollar", () => {
    const ranked = rankWatchlist([
      coin({ coinId: "tether", symbol: "USDT", name: "Tether", price: 1, avg7d: 1, marketCap: 1000, change24hPct: 0 }),
      coin({ coinId: "cash", symbol: "CASHUSD", name: "Cash USD", price: 1, avg7d: 1, marketCap: 900, change24hPct: 0.01 }),
      coin({ coinId: "heloc", symbol: "FIGR_HELOC", name: "Figure Heloc", price: 1.06, avg7d: 1.06, marketCap: 800, change24hPct: 0 }),
      coin({ coinId: "united", symbol: "U", name: "United Stables", price: 1, avg7d: 1, marketCap: 700, change24hPct: 0 }),
      coin({ coinId: "render", symbol: "RENDER", name: "Render", price: 1.06, avg7d: 1.05, marketCap: 50, change24hPct: 3 }),
      coin({ coinId: "atom", symbol: "ATOM", name: "Cosmos Hub", price: 0.98, avg7d: 1.1, marketCap: 40, change24hPct: -2 }),
      coin({ coinId: "gold", symbol: "XAUT", name: "Tether Gold", price: 3600, avg7d: 3700, marketCap: 30, change24hPct: -0.4 }),
    ], 10)
    assert.deepEqual(ranked.map((row) => row.symbol), ["ATOM", "XAUT", "RENDER"])
  })

  it("fills the watchlist by market cap before scoring, so a tiny cheap coin stays out", () => {
    const large = [1, 2, 3, 4, 5].map((n) => coin({
      coinId: `big-${n}`,
      symbol: `BIG${n}`,
      price: 100,
      avg7d: 100,
      marketCap: 1000 - n,
    }))
    const tiny = coin({ coinId: "tiny", symbol: "TINY", price: 10, avg7d: 100, marketCap: 1, change24hPct: -20 })
    const ranked = rankWatchlist([...large, tiny], 5)
    assert.equal(ranked.some((row) => row.symbol === "TINY"), false)
    assert.equal(ranked.length, 5)
  })

  it("does not let stablecoins consume watchlist slots", () => {
    const stables = Array.from({ length: 10 }, (_unused, index) => coin({
      coinId: `usd-${index}`,
      symbol: `USD${index}`,
      name: "Dollar peg",
      price: 1,
      avg7d: 1,
      marketCap: 10_000 - index,
    }))
    const btc = coin({ coinId: "bitcoin", symbol: "BTC", price: 90, avg7d: 100, marketCap: 10 })
    const ranked = rankWatchlist([...stables, btc], 1)
    assert.deepEqual(ranked.map((row) => row.symbol), ["BTC"])
  })

  it("ranks a deeper discount above a coin that is only down today", () => {
    const ranked = rankWatchlist([
      coin({ coinId: "deep", symbol: "DEEP", price: 80, avg7d: 100, marketCap: 100, change24hPct: 0 }),
      coin({ coinId: "dip", symbol: "DIP", price: 99, avg7d: 100, marketCap: 90, change24hPct: -10 }),
      coin({ coinId: "pump", symbol: "PUMP", price: 100, avg7d: 100, marketCap: 80, change24hPct: 15 }),
    ], 10)
    assert.deepEqual(ranked.map((row) => row.symbol), ["DEEP", "DIP", "PUMP"])
    assert.equal(ranked[0].rank, 1)
    assert.equal(ranked[0].pctBelowAvg, 20)
    assert.ok(ranked[2].cheapnessScore <= ranked[1].cheapnessScore)
  })
})
