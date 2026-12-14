import type { MarketCoin, MarketSnapshot } from "../types.ts"
import { asNumber, fetchJson, isRecord, snapshot } from "./http.ts"

const SOURCE = "CoinPaprika"

/**
 * Paprika tickers include a 7-day percent change, not a sparkline.
 * The average is the midpoint of today's price and the price implied 7 days ago.
 */
export function averageFrom7dChange(price: number, percentChange7d: number | null): { avg7d: number; historyPoints: number } {
  if (percentChange7d == null || !Number.isFinite(percentChange7d)) return { avg7d: price, historyPoints: 1 }
  const factor = 1 + percentChange7d / 100
  if (factor <= 0) return { avg7d: price, historyPoints: 1 }
  const past = price / factor
  return { avg7d: (price + past) / 2, historyPoints: 2 }
}

export function coinsFromCoinPaprika(payload: unknown, limit: number): MarketCoin[] {
  if (!Array.isArray(payload)) throw new Error("CoinPaprika payload was not a list")
  const rows = payload.filter(isRecord).map((row) => ({
    row,
    rank: asNumber(row.rank, Number.POSITIVE_INFINITY),
  }))
  rows.sort((a, b) => a.rank - b.rank)
  const coins: MarketCoin[] = []
  for (const { row } of rows) {
    if (coins.length >= limit) break
    const quotes = isRecord(row.quotes) ? row.quotes : undefined
    const usd = quotes && (isRecord(quotes.USD) ? quotes.USD : isRecord(quotes.usd) ? quotes.usd : undefined)
    if (!usd) continue
    const coinId = typeof row.id === "string" ? row.id : ""
    const symbol = typeof row.symbol === "string" ? row.symbol.toUpperCase() : ""
    const name = typeof row.name === "string" ? row.name : symbol
    const price = asNumber(usd.price, Number.NaN)
    if (!coinId || !symbol || !(price > 0)) continue
    const change7d = usd.percent_change_7d == null ? null : asNumber(usd.percent_change_7d, Number.NaN)
    const history = averageFrom7dChange(price, change7d != null && Number.isFinite(change7d) ? change7d : null)
    coins.push({
      coinId,
      symbol,
      name,
      price,
      marketCap: asNumber(usd.market_cap),
      change24hPct: asNumber(usd.percent_change_24h),
      avg7d: history.avg7d,
      historyPoints: history.historyPoints,
    })
  }
  return coins
}

export class CoinPaprikaSource {
  readonly name = SOURCE

  async fetchMarkets(limit: number): Promise<MarketSnapshot> {
    const payload = await fetchJson("https://api.coinpaprika.com/v1/tickers?quotes=USD", SOURCE)
    const coins = coinsFromCoinPaprika(payload, Math.max(1, Math.round(limit)))
    if (coins.length === 0) throw new Error("CoinPaprika returned no priced coins")
    return snapshot(`${SOURCE} (7d midpoint)`, coins)
  }
}
