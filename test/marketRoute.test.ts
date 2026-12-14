import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { MARKET_CACHE_CONTROL, MARKET_LIMIT, handleMarketRequest } from "../src/marketRoute.ts"
import { snapshot } from "../src/exchange/http.ts"
import type { MarketCoin } from "../src/types.ts"

const sample: MarketCoin = {
  coinId: "bitcoin",
  symbol: "BTC",
  name: "Bitcoin",
  price: 100,
  marketCap: 1000,
  change24hPct: -2,
  avg7d: 110,
  historyPoints: 3,
}

describe("market route", () => {
  it("returns prices with a 60 second shared cache", async () => {
    let limit = 0
    const response = await handleMarketRequest(new URL("http://localhost/api/market?limit=1"), {
      async fetchMarkets(requested: number) {
        limit = requested
        return snapshot("fixture", [sample])
      },
    })
    assert.equal(response.status, 200)
    assert.equal(limit, MARKET_LIMIT)
    assert.equal(MARKET_LIMIT, 250)
    assert.equal(response.headers.get("cache-control"), MARKET_CACHE_CONTROL)
    assert.match(MARKET_CACHE_CONTROL, /s-maxage=60/)
    assert.equal(response.headers.get("vercel-cdn-cache-control"), MARKET_CACHE_CONTROL)
    const body = await response.json() as { source: string; coins: MarketCoin[] }
    assert.equal(body.source, "fixture")
    assert.equal(body.coins[0].symbol, "BTC")
  })

  it("does not cache a feed failure", async () => {
    const response = await handleMarketRequest(new URL("http://localhost/api/market"), {
      async fetchMarkets() {
        throw new Error("CoinGecko: down; CoinPaprika: down")
      },
    })
    assert.equal(response.status, 502)
    assert.equal(response.headers.get("cache-control"), "no-store")
    const body = await response.json() as { error: string }
    assert.match(body.error, /CoinGecko/)
  })
})
