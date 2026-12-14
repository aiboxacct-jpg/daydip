import assert from "node:assert/strict"
import { once } from "node:events"
import http from "node:http"
import { describe, it } from "node:test"
import { snapshot } from "../src/exchange/http.ts"
import { MARKET_CACHE_CONTROL, MARKET_LIMIT } from "../src/marketRoute.ts"
import { createServer } from "../src/server.ts"
import { Engine } from "../src/engine.ts"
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

async function withServer(market: { fetchMarkets(limit: number): Promise<ReturnType<typeof snapshot>> }, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer({ market })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("no port")
  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    server.close()
    await once(server, "close")
  }
}

describe("local desk server", () => {
  it("serves the dashboard and the cached market route", async () => {
    let limit = 0
    await withServer({
      async fetchMarkets(requested: number) {
        limit = requested
        return snapshot("fixture", [sample])
      },
    }, async (base) => {
      const page = await fetch(`${base}/`)
      assert.equal(page.status, 200)
      const html = await page.text()
      assert.match(html, /Day Dip/)
      assert.match(html, /Reset paper account/)
      assert.match(html, /type="module"/)

      const market = await fetch(`${base}/api/market`)
      assert.equal(market.status, 200)
      assert.equal(market.headers.get("cache-control"), MARKET_CACHE_CONTROL)
      assert.equal(limit, MARKET_LIMIT)
      const body = await market.json() as { coins: MarketCoin[] }
      assert.equal(body.coins[0].symbol, "BTC")

      const health = await fetch(`${base}/api/health`)
      assert.equal((await health.json() as { storage: string }).storage, "browser")

      const gone = await fetch(`${base}/api/state`)
      assert.equal(gone.status, 404)
      assert.equal(http.STATUS_CODES[gone.status], "Not Found")
    })
  })

  it("passes a feed failure through as 502", async () => {
    await withServer({
      async fetchMarkets() {
        throw new Error("both feeds down")
      },
    }, async (base) => {
      const market = await fetch(`${base}/api/market`)
      assert.equal(market.status, 502)
      assert.equal(market.headers.get("cache-control"), "no-store")
    })
  })

  it("still loads the disk-backed engine module", () => {
    assert.equal(typeof Engine, "function")
  })
})
