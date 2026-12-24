import { fetchJson, isRecord } from "./exchange/http.ts"
import { listingsFromDexScreener, listingsFromGeckoTerminal } from "./listings.ts"
import type { NewListing } from "./listings.ts"

export const LISTING_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=120"

const NO_STORE = "no-store"
const GT_URLS = [
  // Feed widening (Matt's word 2026-12-24, the STABLEHOUSE miss): the
  // old sources — cross-network new_pools pages 1-2 (~25 seconds of
  // pool creations) plus cross-network trending page 1 (all majors) —
  // structurally missed coins that build volume over 15-20 minutes.
  // Solana trending pages 1-3 are where movers like PILLY/GPRO show
  // up, so they fetch FIRST. GT's free tier rate-limits per IP
  // (observed the same morning: 429s under an 11-call load, including
  // from Vercel's shared egress), so the list is kept to six calls:
  // the three Solana trending pages, cross-network trending (EVM
  // movers), and two birth pages. Failed pages get one retry pass in
  // loadGeckoTerminal.
  "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1&include=base_token,dex",
  "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=2&include=base_token,dex",
  "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=3&include=base_token,dex",
  "https://api.geckoterminal.com/api/v2/networks/trending_pools?page=1&include=base_token,dex",
  "https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=1&include=base_token,dex",
  "https://api.geckoterminal.com/api/v2/networks/new_pools?page=1&include=base_token,dex",
]

function cacheHeaders(value: string): Record<string, string> {
  return {
    "cache-control": value,
    "cdn-cache-control": value,
    "vercel-cdn-cache-control": value,
  }
}

async function loadGeckoTerminal(): Promise<NewListing[]> {
  const listings: NewListing[] = []
  const errors: string[] = []
  const failed: string[] = []
  for (const url of GT_URLS) {
    try {
      const payload = await fetchJson(url, "GeckoTerminal")
      listings.push(...listingsFromGeckoTerminal(payload))
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error))
      failed.push(url)
    }
  }
  // One retry pass for failed pages (2026-12-24, feed widening): GT's
  // free tier 429s individual pages under burst load — from Vercel's
  // shared egress IPs the Solana trending pages were the usual
  // casualties, silently dropping exactly the movers the widening
  // exists to catch. A single delayed retry recovers most of them;
  // a page that fails twice is skipped as before.
  if (failed.length > 0 && listings.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    for (const url of failed) {
      try {
        const payload = await fetchJson(url, "GeckoTerminal")
        listings.push(...listingsFromGeckoTerminal(payload))
      } catch (error) {
        console.error(`[day-dip] GeckoTerminal retry failed for ${url}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }
  if (listings.length === 0) throw new Error(errors.join("; ") || "GeckoTerminal returned no priced pools")
  const byId = new Map<string, NewListing>()
  for (const listing of listings) {
    const prev = byId.get(listing.id)
    if (!prev || listing.liquidityUsd > prev.liquidityUsd) byId.set(listing.id, listing)
  }
  // Cap raised 80 -> 200 with the 2026-12-24 feed widening: the sort is
  // newest-first, so at 80 the flood of seconds-old pools crowded out
  // the older trending rows the widening exists to keep.
  return [...byId.values()].sort((a, b) => Date.parse(b.listedAt) - Date.parse(a.listedAt)).slice(0, 200)
}

async function loadDexScreener(): Promise<NewListing[]> {
  const profiles = await fetchJson("https://api.dexscreener.com/token-profiles/latest/v1", "DexScreener")
  if (!Array.isArray(profiles)) throw new Error("DexScreener profiles were not a list")
  const byChain = new Map<string, string[]>()
  for (const row of profiles) {
    if (!isRecord(row) || typeof row.chainId !== "string" || typeof row.tokenAddress !== "string") continue
    const list = byChain.get(row.chainId) ?? []
    if (list.length >= 30) continue
    list.push(row.tokenAddress)
    byChain.set(row.chainId, list)
  }
  const pairs: unknown[] = []
  let chains = 0
  for (const [chain, addresses] of byChain) {
    if (chains >= 6) break
    chains += 1
    const url = `https://api.dexscreener.com/tokens/v1/${encodeURIComponent(chain)}/${addresses.map(encodeURIComponent).join(",")}`
    const payload = await fetchJson(url, "DexScreener")
    if (Array.isArray(payload)) pairs.push(...payload)
  }
  return listingsFromDexScreener(pairs).slice(0, 80)
}

type ListingPayload = { source: string; listings: NewListing[]; warning?: string }

let cachedListings: { at: number; body: ListingPayload } | null = null

async function fetchNewListings(): Promise<ListingPayload> {
  try {
    const listings = await loadGeckoTerminal()
    if (listings.length === 0) throw new Error("GeckoTerminal returned no priced pools")
    return { source: "GeckoTerminal", listings }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[day-dip] GeckoTerminal failed: ${message}`)
    try {
      const listings = await loadDexScreener()
      if (listings.length === 0) throw new Error("DexScreener returned no priced pairs")
      return {
        source: "DexScreener",
        listings,
        warning: `GeckoTerminal failed (${message}). Showing DexScreener.`,
      }
    } catch (fallback) {
      const second = fallback instanceof Error ? fallback.message : String(fallback)
      throw new Error(`GeckoTerminal: ${message}; DexScreener: ${second}`)
    }
  }
}

export async function loadNewListings(): Promise<ListingPayload> {
  if (cachedListings && Date.now() - cachedListings.at < 60_000) return cachedListings.body
  try {
    const fresh = await fetchNewListings()
    if (!cachedListings || fresh.listings.length >= cachedListings.body.listings.length) {
      cachedListings = { at: Date.now(), body: fresh }
    } else {
      cachedListings = { at: Date.now(), body: cachedListings.body }
    }
    return cachedListings.body
  } catch (error) {
    if (cachedListings) return { ...cachedListings.body, warning: cachedListings.body.warning ?? "Serving cached listings." }
    throw error
  }
}

export async function handleNewListingsRequest(_url?: URL): Promise<Response> {
  void _url
  try {
    const body = await loadNewListings()
    return Response.json({ ...body, fetchedAt: new Date().toISOString(), stale: false }, { headers: cacheHeaders(LISTING_CACHE_CONTROL) })
  } catch (error) {
    const message = (error instanceof Error ? error.message : "New listings failed").slice(0, 500)
    console.error(`[day-dip] ${message}`)
    return Response.json({ error: message }, { status: 502, headers: cacheHeaders(NO_STORE) })
  }
}
