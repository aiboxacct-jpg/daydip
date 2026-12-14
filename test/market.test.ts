import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { coinsFromCoinGecko } from "../src/exchange/coingecko.ts"
import { averageFrom7dChange, coinsFromCoinPaprika } from "../src/exchange/coinpaprika.ts"
import { CachingMarketData } from "../src/exchange/marketData.ts"
import { snapshot } from "../src/exchange/http.ts"
import type { MarketCoin } from "../src/types.ts"

const sample: MarketCoin = {
  coinId: "bitcoin",
  symbol: "BTC",
  name: "Bitcoin",
  price: 100,
  marketCap: 1000,
  change24hPct: -2,
  avg7d: 100,
  historyPoints: 3,
}

describe("market data parsers", () => {
  it("averages the CoinGecko 7-day sparkline", () => {
    const coins = coinsFromCoinGecko([{
      id: "bitcoin",
      symbol: "btc",
      name: "Bitcoin",
      current_price: 100,
      market_cap: 1000,
      price_change_percentage_24h: -2,
      sparkline_in_7d: { price: [110, 90, 100] },
    }])
    assert.equal(coins.length, 1)
    assert.equal(coins[0].symbol, "BTC")
    assert.equal(coins[0].avg7d, 100)
    assert.equal(coins[0].change24hPct, -2)
    assert.equal(coins[0].historyPoints, 3)
  })

  it("rejects a CoinGecko error payload", () => {
    assert.throws(() => coinsFromCoinGecko({ status: { error_code: 429 } }))
  })

  it("approximates a 7-day average from Paprika's percent change", () => {
    const history = averageFrom7dChange(80, -50)
    assert.equal(history.avg7d, 120)
    const coins = coinsFromCoinPaprika([{
      id: "btc-bitcoin",
      symbol: "BTC",
      name: "Bitcoin",
      rank: 1,
      quotes: { USD: { price: 80, market_cap: 500, percent_change_24h: -4, percent_change_7d: -50 } },
    }], 10)
    assert.equal(coins[0].avg7d, 120)
    assert.equal(coins[0].price, 80)
  })
})

describe("cached feed", () => {
  it("serves a fresh cache and falls through to the next source", async () => {
    let calls = 0
    const flaky = {
      name: "flaky",
      async fetchMarkets(): Promise<ReturnType<typeof snapshot>> {
        calls += 1
        throw new Error("rate limited")
      },
    }
    let backupCalls = 0
    const backup = {
      name: "backup",
      async fetchMarkets(): Promise<ReturnType<typeof snapshot>> {
        backupCalls += 1
        return snapshot("backup", [sample])
      },
    }
    const feed = new CachingMarketData([flaky, backup], 60_000)
    const first = await feed.fetchMarkets(10)
    const second = await feed.fetchMarkets(10)
    assert.equal(first.source, "backup")
    assert.equal(second.coins[0].symbol, "BTC")
    assert.equal(calls, 1)
    assert.equal(backupCalls, 1)
  })
})
