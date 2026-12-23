// Generated from src/positionSource.ts by scripts/bundle-browser.mjs. Do not edit.
                                                

const SOURCES = new Set                (["daily", "manual", "new-listing-auto", "probe-auto"])

/** Listing ids are `chain:address`. CoinGecko ids are slugs without a colon. */
export function isListingCoinId(coinId        )          {
  const split = coinId.indexOf(":")
  if (split <= 0 || split >= coinId.length - 1) return false
  return /^[a-z0-9_-]+$/i.test(coinId.slice(0, split))
}

export function chainFromListingId(coinId        )                     {
  if (!isListingCoinId(coinId)) return undefined
  const chain = coinId.slice(0, coinId.indexOf(":"))
  if (!chain) return undefined
  return chain.charAt(0).toUpperCase() + chain.slice(1)
}

export function inferPositionSource(source         , coinId        , autoIds                     )                 {
  if (typeof source === "string" && SOURCES.has(source                  )) return source                  
  if (autoIds.has(coinId)) return "new-listing-auto"
  if (isListingCoinId(coinId)) return "manual"
  return "daily"
}
