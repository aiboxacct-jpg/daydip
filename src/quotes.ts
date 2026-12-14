export interface TokenQuote {
  id: string
  price: number
}

const DEX_CHAIN: Record<string, string> = {
  eth: "ethereum",
  polygon_pos: "polygon",
  avax: "avalanche",
}

export function splitListingId(id: string): { network: string; address: string } | null {
  const split = id.indexOf(":")
  if (split <= 0 || split >= id.length - 1) return null
  return { network: id.slice(0, split), address: id.slice(split + 1) }
}

export function dexscreenerChain(network: string): string {
  return DEX_CHAIN[network] ?? network
}

function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN
  return Number.isFinite(n) && n > 0 ? n : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function quoteFromGeckoTerminalToken(id: string, payload: unknown): TokenQuote | null {
  if (!isRecord(payload)) return null
  const data = isRecord(payload.data) ? payload.data : undefined
  const attrs = data && isRecord(data.attributes) ? data.attributes : undefined
  const price = attrs ? num(attrs.price_usd) : null
  if (price == null) return null
  return { id, price }
}

export function quoteFromDexScreener(id: string, payload: unknown): TokenQuote | null {
  const rows = Array.isArray(payload) ? payload : isRecord(payload) && Array.isArray(payload.pairs) ? payload.pairs : []
  let best: { price: number; liquidity: number } | null = null
  for (const row of rows) {
    if (!isRecord(row)) continue
    const price = num(row.priceUsd)
    if (price == null) continue
    const liquidity = isRecord(row.liquidity) ? num(row.liquidity.usd) ?? 0 : 0
    if (!best || liquidity > best.liquidity) best = { price, liquidity }
  }
  return best ? { id, price: best.price } : null
}
