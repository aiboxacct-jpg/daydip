import type { MarketData } from "./exchange/marketData.ts"
import { CachingMarketData } from "./exchange/marketData.ts"
import { CoinGeckoSource } from "./exchange/coingecko.ts"
import { CoinPaprikaSource } from "./exchange/coinpaprika.ts"

/** One upstream page, so /api/market is a single CDN cache entry. Covers a 100-name watchlist after stables drop out. */
export const MARKET_LIMIT = 250

export const MARKET_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=120"

const NO_STORE = "no-store"

let shared: MarketData | null = null

export function sharedMarket(): MarketData {
  if (!shared) {
    shared = new CachingMarketData([new CoinGeckoSource(), new CoinPaprikaSource()], 60_000)
  }
  return shared
}

function cacheHeaders(value: string): Record<string, string> {
  return {
    "cache-control": value,
    "cdn-cache-control": value,
    "vercel-cdn-cache-control": value,
  }
}

export async function handleMarketRequest(url: URL, market: MarketData = sharedMarket()): Promise<Response> {
  void url
  try {
    const snapshot = await market.fetchMarkets(MARKET_LIMIT)
    return Response.json(snapshot, { headers: cacheHeaders(MARKET_CACHE_CONTROL) })
  } catch (error) {
    const message = (error instanceof Error ? error.message : "Market data failed").slice(0, 500)
    console.error(`[day-dip] ${message}`)
    return Response.json({ error: message }, { status: 502, headers: cacheHeaders(NO_STORE) })
  }
}
