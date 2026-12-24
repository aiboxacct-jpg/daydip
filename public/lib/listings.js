// Generated from src/listings.ts by scripts/bundle-browser.mjs. Do not edit.
                                            

                             
            
              
                
               
                  
                  
               
                      
                      
                      
             
 

                                 
                         
                         
                    
                      
                           
                               
 

const CHAIN_NAMES                         = {
  solana: "Solana",
  eth: "Ethereum",
  ethereum: "Ethereum",
  bsc: "BNB Chain",
  base: "Base",
  arbitrum: "Arbitrum",
  polygon_pos: "Polygon",
  polygon: "Polygon",
  avax: "Avalanche",
  avalanche: "Avalanche",
  optimism: "Optimism",
  sui: "Sui",
  ton: "TON",
  sonic: "Sonic",
}

function num(value         )                {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : null
}

function isRecord(value         )                                   {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function chainLabel(id        )         {
  const key = id.toLowerCase()
  if (CHAIN_NAMES[key]) return CHAIN_NAMES[key]
  if (!key) return "Unknown"
  return key.charAt(0).toUpperCase() + key.slice(1)
}

export function listingId(chain        , address        )         {
  const addr = address.startsWith("0x") ? address.toLowerCase() : address
  return `${chain}:${addr}`
}

function keepListing(listing                   )                        {
  return listing != null && listing.price > 0 && listing.liquidityUsd > 0 && listing.symbol.trim() !== "" && listing.listedAt !== ""
}

/**
 * The fresh-catch lane: a just-listed pool can get in on age + a much lower
 * liquidity floor alone, with no 24h volume requirement — a coin minutes old
 * has barely traded, so the standard volume floor would always block it.
 */
export function passesFreshLane(listing            , filters                , now      )          {
  if (filters.freshCatch !== true) return false
  if (!keepListing(listing)) return false
  if (listing.liquidityUsd < (filters.freshMinLiquidityUsd ?? 0)) return false
  const listed = Date.parse(listing.listedAt)
  if (!Number.isFinite(listed)) return false
  const age = now.getTime() - listed
  if (age < 0) return true
  return age <= (filters.freshMaxAgeHours ?? 0) * 60 * 60 * 1000
}

export function filterListings(listings              , filters                , now      )               {
  const maxAgeMs = filters.maxAgeDays * 24 * 60 * 60 * 1000
  const kept = listings.filter((listing) => {
    if (!keepListing(listing)) return false
    const listed = Date.parse(listing.listedAt)
    if (!Number.isFinite(listed)) return false
    const age = now.getTime() - listed
    const standard = listing.liquidityUsd >= filters.minLiquidityUsd
      && listing.volume24hUsd >= filters.minVolume24hUsd
      && (age < 0 || age <= maxAgeMs)
    return standard || passesFreshLane(listing, filters, now)
  })
  kept.sort((a, b) => Date.parse(b.listedAt) - Date.parse(a.listedAt) || b.liquidityUsd - a.liquidityUsd)
  return kept
}

export function coinsFromListings(listings              )               {
  return listings.filter((listing) => listing.price > 0).map((listing) => ({
    coinId: listing.id,
    symbol: listing.symbol,
    name: listing.name,
    price: listing.price,
    marketCap: 0,
    change24hPct: listing.change24hPct,
    avg7d: listing.price,
    historyPoints: 1,
  }))
}

function includedIndex(payload                         )                                       {
  const map = new Map                                 ()
  const rows = Array.isArray(payload.included) ? payload.included : []
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== "string" || typeof row.type !== "string") continue
    map.set(`${row.type}:${row.id}`, row)
  }
  return map
}

function relId(row                         , name        )         {
  const relationships = isRecord(row.relationships) ? row.relationships : undefined
  const rel = relationships && isRecord(relationships[name]) ? relationships[name] : undefined
  const data = rel && isRecord(rel.data) ? rel.data : undefined
  return data && typeof data.id === "string" ? data.id : ""
}

export function listingsFromGeckoTerminal(payload         )               {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return []
  const included = includedIndex(payload)
  const listings               = []
  for (const row of payload.data) {
    if (!isRecord(row)) continue
    const attrs = isRecord(row.attributes) ? row.attributes : undefined
    if (!attrs) continue
    const price = num(attrs.base_token_price_usd)
    const liquidity = num(attrs.reserve_in_usd)
    const volume = isRecord(attrs.volume_usd) ? num(attrs.volume_usd.h24) : null
    const change = isRecord(attrs.price_change_percentage) ? num(attrs.price_change_percentage.h24) : null
    const listedAt = typeof attrs.pool_created_at === "string" ? attrs.pool_created_at : ""
    const poolAddress = typeof attrs.address === "string" ? attrs.address : ""
    const tokenKey = relId(row, "base_token")
    // Per-network endpoints (/networks/solana/...) OMIT the network
    // relationship — their rows carry only base_token/quote_token/dex,
    // and the token id is prefixed with the network ("solana_<mint>").
    // Fall back to that prefix, or every per-network row is dropped
    // (this silently zeroed the 2026-12-24 feed widening's new sources
    // until caught in local verification the same morning).
    const network = relId(row, "network") || (tokenKey.includes("_") ? tokenKey.split("_")[0] : "")
    const dexKey = relId(row, "dex")
    const token = included.get(`token:${tokenKey}`)
    const tokenAttrs = token && isRecord(token.attributes) ? token.attributes : undefined
    const dex = included.get(`dex:${dexKey}`)
    const dexAttrs = dex && isRecord(dex.attributes) ? dex.attributes : undefined
    const address = tokenAttrs && typeof tokenAttrs.address === "string" ? tokenAttrs.address : ""
    const symbol = tokenAttrs && typeof tokenAttrs.symbol === "string" ? tokenAttrs.symbol.toUpperCase() : ""
    const name = tokenAttrs && typeof tokenAttrs.name === "string" && tokenAttrs.name.trim() !== ""
      ? tokenAttrs.name
      : typeof attrs.name === "string" ? attrs.name.split("/")[0].trim() : symbol
    if (!network || !address || price == null || liquidity == null) continue
    listings.push({
      id: listingId(network, address),
      name: name || symbol,
      symbol,
      chain: chainLabel(network),
      exchange: dexAttrs && typeof dexAttrs.name === "string" ? dexAttrs.name : dexKey || "DEX",
      listedAt,
      price,
      change24hPct: change ?? 0,
      liquidityUsd: liquidity,
      volume24hUsd: volume ?? 0,
      url: `https://www.geckoterminal.com/${encodeURIComponent(network)}/pools/${encodeURIComponent(poolAddress || address)}`,
    })
  }
  return dedupeListings(listings)
}

export function listingsFromDexScreener(payload         )               {
  const rows = Array.isArray(payload) ? payload : isRecord(payload) && Array.isArray(payload.pairs) ? payload.pairs : []
  const listings               = []
  for (const row of rows) {
    if (!isRecord(row)) continue
    const base = isRecord(row.baseToken) ? row.baseToken : undefined
    const chain = typeof row.chainId === "string" ? row.chainId : ""
    const address = base && typeof base.address === "string" ? base.address : ""
    const price = num(row.priceUsd)
    const liquidity = isRecord(row.liquidity) ? num(row.liquidity.usd) : null
    const volume = isRecord(row.volume) ? num(row.volume.h24) : null
    const change = isRecord(row.priceChange) ? num(row.priceChange.h24) : null
    const created = num(row.pairCreatedAt)
    if (!chain || !address || price == null || liquidity == null || created == null) continue
    const symbol = base && typeof base.symbol === "string" ? base.symbol.toUpperCase() : ""
    const name = base && typeof base.name === "string" ? base.name : symbol
    listings.push({
      id: listingId(chain, address),
      name: name || symbol,
      symbol,
      chain: chainLabel(chain),
      exchange: typeof row.dexId === "string" ? row.dexId : "DEX",
      listedAt: new Date(created).toISOString(),
      price,
      change24hPct: change ?? 0,
      liquidityUsd: liquidity,
      volume24hUsd: volume ?? 0,
      url: typeof row.url === "string" ? row.url : `https://dexscreener.com/${encodeURIComponent(chain)}/${encodeURIComponent(address)}`,
    })
  }
  return dedupeListings(listings)
}

function dedupeListings(listings              )               {
  const byId = new Map                    ()
  for (const listing of listings) {
    if (!keepListing(listing)) continue
    const prev = byId.get(listing.id)
    if (!prev || listing.liquidityUsd > prev.liquidityUsd) byId.set(listing.id, listing)
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.listedAt) - Date.parse(a.listedAt))
}
