import { fetchJson } from "./exchange/http.ts"
import { dexscreenerChain, quoteFromDexScreener, quoteFromGeckoTerminalToken, splitListingId } from "./quotes.ts"
import type { TokenQuote } from "./quotes.ts"

export const QUOTE_CACHE_CONTROL = "public, s-maxage=30, stale-while-revalidate=60"

const NO_STORE = "no-store"

function cacheHeaders(value: string): Record<string, string> {
  return {
    "cache-control": value,
    "cdn-cache-control": value,
    "vercel-cdn-cache-control": value,
  }
}

export function quoteIdsFromUrl(url: URL): string[] {
  const raw = url.searchParams.get("ids") ?? ""
  const ids = raw.split(",").map((id) => id.trim()).filter((id) => splitListingId(id))
  return [...new Set(ids)].slice(0, 20)
}

async function quoteOne(id: string): Promise<TokenQuote | null> {
  const parts = splitListingId(id)
  if (!parts) return null
  const network = encodeURIComponent(parts.network)
  const address = encodeURIComponent(parts.address)
  try {
    const payload = await fetchJson(`https://api.geckoterminal.com/api/v2/networks/${network}/tokens/${address}`, "GeckoTerminal")
    const quote = quoteFromGeckoTerminalToken(id, payload)
    if (quote) return quote
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[day-dip] GeckoTerminal quote ${id}: ${message}`)
  }
  try {
    const chain = encodeURIComponent(dexscreenerChain(parts.network))
    const payload = await fetchJson(`https://api.dexscreener.com/tokens/v1/${chain}/${address}`, "DexScreener")
    return quoteFromDexScreener(id, payload)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[day-dip] DexScreener quote ${id}: ${message}`)
    return null
  }
}

export async function loadQuotes(ids: string[]): Promise<TokenQuote[]> {
  const quotes = await Promise.all(ids.map((id) => quoteOne(id)))
  return quotes.filter((quote): quote is TokenQuote => quote != null)
}

export async function handleQuotesRequest(url: URL): Promise<Response> {
  try {
    const ids = quoteIdsFromUrl(url)
    const quotes = await loadQuotes(ids)
    return Response.json({ quotes, fetchedAt: new Date().toISOString() }, { headers: cacheHeaders(QUOTE_CACHE_CONTROL) })
  } catch (error) {
    const message = (error instanceof Error ? error.message : "Quotes failed").slice(0, 500)
    console.error(`[day-dip] ${message}`)
    return Response.json({ error: message }, { status: 502, headers: cacheHeaders(NO_STORE) })
  }
}
