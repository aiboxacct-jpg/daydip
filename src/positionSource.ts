import type { PositionSource } from "./types.ts"

const SOURCES = new Set<PositionSource>(["daily", "manual", "new-listing-auto", "probe-auto", "rip-probe", "quote-momentum"])

/** Listing ids are `chain:address`. CoinGecko ids are slugs without a colon. */
export function isListingCoinId(coinId: string): boolean {
  const split = coinId.indexOf(":")
  if (split <= 0 || split >= coinId.length - 1) return false
  return /^[a-z0-9_-]+$/i.test(coinId.slice(0, split))
}

export function chainFromListingId(coinId: string): string | undefined {
  if (!isListingCoinId(coinId)) return undefined
  const chain = coinId.slice(0, coinId.indexOf(":"))
  if (!chain) return undefined
  return chain.charAt(0).toUpperCase() + chain.slice(1)
}

export function inferPositionSource(source: unknown, coinId: string, autoIds: ReadonlySet<string>): PositionSource {
  if (typeof source === "string" && SOURCES.has(source as PositionSource)) return source as PositionSource
  if (autoIds.has(coinId)) return "new-listing-auto"
  if (isListingCoinId(coinId)) return "manual"
  return "daily"
}
