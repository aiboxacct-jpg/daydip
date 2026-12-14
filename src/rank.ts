import { BELOW_AVG_WEIGHT, DROP_24H_WEIGHT } from "./defaults.ts"
import { isStablecoin } from "./stables.ts"
import type { MarketCoin, RankedCoin } from "./types.ts"

/** Higher is cheaper versus recent history. A 24h gain does not add to the score. */
export function cheapnessScore(pctBelowAvg: number, change24hPct: number): number {
  const drop24h = Math.max(0, -change24hPct)
  return pctBelowAvg * BELOW_AVG_WEIGHT + drop24h * DROP_24H_WEIGHT
}

export function pctBelowAverage(price: number, avg7d: number): number {
  return ((avg7d - price) / avg7d) * 100
}

/**
 * Keep the largest non-stable coins, then sort that watchlist by cheapness.
 * Stablecoins never occupy a watchlist slot.
 */
export function rankWatchlist(coins: MarketCoin[], watchlistSize: number): RankedCoin[] {
  const eligible = coins.filter((coin) =>
    coin.price > 0 &&
    coin.avg7d > 0 &&
    coin.marketCap > 0 &&
    coin.symbol.trim() !== "" &&
    !isStablecoin(coin)
  )
  eligible.sort((a, b) => b.marketCap - a.marketCap || a.symbol.localeCompare(b.symbol))
  const watch = eligible.slice(0, Math.max(0, watchlistSize))
  const ranked = watch.map((coin) => {
    const pctBelowAvg = pctBelowAverage(coin.price, coin.avg7d)
    return {
      ...coin,
      pctBelowAvg,
      cheapnessScore: cheapnessScore(pctBelowAvg, coin.change24hPct),
      rank: 0,
    }
  })
  ranked.sort((a, b) => b.cheapnessScore - a.cheapnessScore || a.symbol.localeCompare(b.symbol))
  return ranked.map((coin, index) => ({ ...coin, rank: index + 1 }))
}
