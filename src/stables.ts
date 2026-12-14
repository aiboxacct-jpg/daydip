import type { MarketCoin } from "./types.ts"

/** Symbols with separators stripped, lowercase. Cash, stables, and tokenized cash funds. */
const STABLE_SYMBOLS = new Set([
  "usdt", "usdc", "dai", "fdusd", "tusd", "usde", "usds", "pyusd", "usdd", "frax",
  "lusd", "gusd", "usdp", "eurc", "eurs", "usd1", "rlusd", "usdg", "usdy", "busd",
  "usdn", "ust", "ustc", "susd", "crvusd", "gho", "usdb", "usd0", "usdf", "usdtb",
  "mim", "dola", "usdx", "usdm", "bfusd", "usdgo", "ousd", "sofid", "usyc", "buidl",
  "eursafo", "figrheloc", "ustb", "jaaa", "eutbl", "usdg", "usds", "fdusd",
])

const CASH_NAME = /stable|tether|usd coin|dollar|euro|liquidity fund|treasury|money market|overnight swap|t-bill|government securities|clo fund|heloc/

function cleanSymbol(symbol: string): string {
  return symbol.toLowerCase().replace(/[^a-z0-9]/g, "")
}

export function isStablecoin(coin: Pick<MarketCoin, "symbol" | "name" | "price" | "avg7d" | "change24hPct">): boolean {
  const symbol = cleanSymbol(coin.symbol)
  const name = coin.name.toLowerCase()
  if (STABLE_SYMBOLS.has(symbol)) return true
  if (CASH_NAME.test(name) && /fund|t-bill|heloc|liquidity|money market|treasury|government securities/.test(name)) {
    return true
  }
  const nearPeg = coin.price > 0.9 && coin.price < 1.2 && coin.avg7d > 0.9 && coin.avg7d < 1.2
  const calm = Math.abs(coin.change24hPct) < 1.5
  const looksLikeCash = CASH_NAME.test(name) || symbol.includes("usd") || symbol.includes("eur") || symbol === "dai"
  return nearPeg && calm && looksLikeCash
}
