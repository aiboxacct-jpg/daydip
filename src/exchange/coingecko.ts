import type { MarketCoin, MarketSnapshot } from "../types.ts"
import { asNumber, fetchJson, isRecord, snapshot } from "./http.ts"

const SOURCE = "CoinGecko"

export function coinsFromCoinGecko(payload: unknown): MarketCoin[] {
  if (!Array.isArray(payload)) {
    const message = isRecord(payload) ? "CoinGecko returned an error payload" : "CoinGecko payload was not a list"
    throw new Error(message)
  }
  const coins: MarketCoin[] = []
  for (const row of payload) {
    if (!isRecord(row)) continue
    const coinId = typeof row.id === "string" ? row.id : ""
    const symbol = typeof row.symbol === "string" ? row.symbol.toUpperCase() : ""
    const name = typeof row.name === "string" ? row.name : symbol
    const price = asNumber(row.current_price, Number.NaN)
    if (!coinId || !symbol || !(price > 0)) continue
    const sparkline = isRecord(row.sparkline_in_7d) ? row.sparkline_in_7d.price : undefined
    const history = Array.isArray(sparkline)
      ? sparkline.filter((point): point is number => typeof point === "number" && point > 0)
      : []
    const avg7d = history.length > 0 ? history.reduce((sum, point) => sum + point, 0) / history.length : price
    const change = row.price_change_percentage_24h ?? row.price_change_percentage_24h_in_currency
    coins.push({
      coinId,
      symbol,
      name,
      price,
      marketCap: asNumber(row.market_cap),
      change24hPct: asNumber(change),
      avg7d,
      historyPoints: history.length,
    })
  }
  return coins
}

export class CoinGeckoSource {
  readonly name = SOURCE

  async fetchMarkets(limit: number): Promise<MarketSnapshot> {
    const perPage = Math.min(250, Math.max(1, Math.round(limit)))
    const url = new URL("https://api.coingecko.com/api/v3/coins/markets")
    url.searchParams.set("vs_currency", "usd")
    url.searchParams.set("order", "market_cap_desc")
    url.searchParams.set("per_page", String(perPage))
    url.searchParams.set("page", "1")
    url.searchParams.set("sparkline", "true")
    url.searchParams.set("price_change_percentage", "24h")
    const payload = await fetchJson(url.toString(), SOURCE)
    const coins = coinsFromCoinGecko(payload)
    if (coins.length === 0) throw new Error("CoinGecko returned no priced coins")
    return snapshot(SOURCE, coins)
  }
}
