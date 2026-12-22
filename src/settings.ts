import { DEFAULT_SETTINGS } from "./defaults.ts"
import type { Settings } from "./types.ts"

function integer(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN
  if (!Number.isFinite(n) || Math.round(n) !== n) return null
  return n
}

function decimal(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : null
}

function boolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value
  return null
}

export function updateSettings(current: Settings, patch: unknown): { settings?: Settings; error?: string } {
  if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
    return { error: "Settings must be an object." }
  }
  const body = patch as Record<string, unknown>
  const next: Settings = { ...current }

  if ("watchlistSize" in body) {
    const n = integer(body.watchlistSize)
    if (n == null || n < 5 || n > 100) return { error: "Watchlist size must be a whole number from 5 to 100." }
    next.watchlistSize = n
  }
  if ("pickCount" in body) {
    const n = integer(body.pickCount)
    if (n == null || n < 1 || n > 20) return { error: "Number of picks must be a whole number from 1 to 20." }
    next.pickCount = n
  }
  if ("dollarsPerDay" in body) {
    const n = decimal(body.dollarsPerDay)
    if (n == null || n < 1 || n > 1_000_000) return { error: "Dollars per day must be between 1 and 1,000,000." }
    next.dollarsPerDay = Math.round(n * 100) / 100
  }
  if ("takeProfitPct" in body) {
    const n = decimal(body.takeProfitPct)
    if (n == null || n < 0.1 || n > 500) return { error: "Take profit must be between 0.1% and 500%." }
    next.takeProfitPct = n
  }
  if ("stopLossPct" in body) {
    const n = decimal(body.stopLossPct)
    if (n == null || n < 0.1 || n > 95) return { error: "Stop loss must be between 0.1% and 95%." }
    next.stopLossPct = n
  }
  if ("dayStartHour" in body || "dayStartHourUtc" in body) {
    const n = integer("dayStartHour" in body ? body.dayStartHour : body.dayStartHourUtc)
    if (n == null || n < 0 || n > 23) return { error: "Day-start hour must be from 0 to 23 Pacific." }
    next.dayStartHour = n
  }
  if ("dayStartMinute" in body || "dayStartMinuteUtc" in body) {
    const n = integer("dayStartMinute" in body ? body.dayStartMinute : body.dayStartMinuteUtc)
    if (n == null || n < 0 || n > 59) return { error: "Day-start minute must be from 0 to 59." }
    next.dayStartMinute = n
  }
  if ("endOfDaySell" in body) {
    const n = boolean(body.endOfDaySell)
    if (n == null) return { error: "End-of-day sell must be true or false." }
    next.endOfDaySell = n
  }
  if ("autoRun" in body) {
    const n = boolean(body.autoRun)
    if (n == null) return { error: "Automatic daily run must be true or false." }
    next.autoRun = n
  }
  if ("startingBalance" in body) {
    const n = decimal(body.startingBalance)
    if (n == null || n < 100 || n > 100_000_000) return { error: "Starting balance must be between 100 and 100,000,000." }
    next.startingBalance = Math.round(n * 100) / 100
  }
  if ("newListingBuyUsd" in body) {
    const n = decimal(body.newListingBuyUsd)
    if (n == null || n < 1 || n > 100_000) return { error: "Paper buy size must be between $1 and $100,000." }
    next.newListingBuyUsd = Math.round(n * 100) / 100
  }
  if ("newListingRebuyBuyUsd" in body) {
    const n = decimal(body.newListingRebuyBuyUsd)
    if (n == null || n < 1 || n > 100_000) return { error: "Re-buy size must be between $1 and $100,000." }
    next.newListingRebuyBuyUsd = Math.round(n * 100) / 100
  }
  if ("newListingMinLiquidityUsd" in body) {
    const n = decimal(body.newListingMinLiquidityUsd)
    if (n == null || n < 0 || n > 1_000_000_000_000) return { error: "Minimum liquidity must be zero or a positive amount." }
    next.newListingMinLiquidityUsd = Math.round(n * 100) / 100
  }
  if ("newListingMinVolume24hUsd" in body) {
    const n = decimal(body.newListingMinVolume24hUsd)
    if (n == null || n < 0 || n > 1_000_000_000_000) return { error: "Minimum volume must be zero or a positive amount." }
    next.newListingMinVolume24hUsd = Math.round(n * 100) / 100
  }
  if ("newListingMaxAgeDays" in body) {
    const n = integer(body.newListingMaxAgeDays)
    if (n == null || n < 1 || n > 30) return { error: "Maximum listing age must be a whole number of days from 1 to 30." }
    next.newListingMaxAgeDays = n
  }
  if ("newListingAutoBuy" in body) {
    const n = boolean(body.newListingAutoBuy)
    if (n == null) return { error: "Automatic new-listing buys must be true or false." }
    next.newListingAutoBuy = n
  }
  if ("newListingHoldingsTarget" in body) {
    const n = integer(body.newListingHoldingsTarget)
    if (n == null || n < 1 || n > 50) return { error: "Holdings target must be a whole number from 1 to 50." }
    next.newListingHoldingsTarget = n
  }
  if ("newListingFreshCatch" in body) {
    const n = boolean(body.newListingFreshCatch)
    if (n == null) return { error: "Fresh catch must be true or false." }
    next.newListingFreshCatch = n
  }
  if ("newListingFreshMaxAgeHours" in body) {
    const n = integer(body.newListingFreshMaxAgeHours)
    if (n == null || n < 1 || n > 72) return { error: "Fresh catch max age must be a whole number of hours from 1 to 72." }
    next.newListingFreshMaxAgeHours = n
  }
  if ("newListingFreshMinLiquidityUsd" in body) {
    const n = decimal(body.newListingFreshMinLiquidityUsd)
    if (n == null || n < 0 || n > 1_000_000_000_000) return { error: "Fresh catch minimum liquidity must be zero or a positive amount." }
    next.newListingFreshMinLiquidityUsd = Math.round(n * 100) / 100
  }
  if ("newListingFreshMinAgeMinutes" in body) {
    const n = integer(body.newListingFreshMinAgeMinutes)
    if (n == null || n < 0 || n > 4320) return { error: "Fresh catch minimum age must be a whole number of minutes from 0 to 4320." }
    next.newListingFreshMinAgeMinutes = n
  }
  if ("newListingMinAgeMinutes" in body) {
    const n = integer(body.newListingMinAgeMinutes)
    if (n == null || n < 0 || n > 4320) return { error: "Standard lane minimum age must be a whole number of minutes from 0 to 4320." }
    next.newListingMinAgeMinutes = n
  }
  if ("newListingAutoBuyChains" in body) {
    const rawChains = body.newListingAutoBuyChains
    if (!Array.isArray(rawChains) || rawChains.some((c) => typeof c !== "string")) {
      return { error: "Auto-buy chains must be a list of chain names." }
    }
    const chains = [...new Set(rawChains.map((c) => c.trim().toLowerCase()).filter((c) => c !== ""))]
    if (chains.length > 20 || chains.some((c) => c.length > 40)) {
      return { error: "Auto-buy chains must be a list of up to 20 chain names." }
    }
    next.newListingAutoBuyChains = chains
  }
  if ("newListingMinCashReserveUsd" in body) {
    const n = decimal(body.newListingMinCashReserveUsd)
    if (n == null || n < 0 || n > 1_000_000) return { error: "Cash reserve must be between 0 and 1,000,000." }
    next.newListingMinCashReserveUsd = Math.round(n * 100) / 100
  }
  if ("newListingRebuyVerifiedWinners" in body) {
    const n = boolean(body.newListingRebuyVerifiedWinners)
    if (n == null) return { error: "Re-buy of verified winners must be true or false." }
    next.newListingRebuyVerifiedWinners = n
  }
  if ("newListingRebuyCooldownMinutes" in body) {
    const n = integer(body.newListingRebuyCooldownMinutes)
    if (n == null || n < 0 || n > 4320) return { error: "Re-buy cooldown must be a whole number of minutes from 0 to 4320." }
    next.newListingRebuyCooldownMinutes = n
  }
  if ("mode" in body) {
    // Only the two known modes persist; anything else is rejected so
    // a typo can never half-arm the live lane. "live" here only asks
    // the runner to trade — execution additionally requires the
    // WALLET_KEY secret on the runner (see worker.ts LIVE TEST).
    if (body.mode !== "paper" && body.mode !== "live") {
      return { error: 'Mode must be "paper" or "live".' }
    }
    next.mode = body.mode
  }
  if ("liveTestBuyUsd" in body) {
    const n = decimal(body.liveTestBuyUsd)
    if (n == null || n < 0.5 || n > 100) return { error: "Live test buy size must be between $0.50 and $100." }
    next.liveTestBuyUsd = Math.round(n * 100) / 100
  }
  if (next.pickCount > next.watchlistSize) {
    return { error: "Number of picks cannot be larger than the watchlist." }
  }
  return { settings: next }
}

export function settingsFromDisk(value: unknown): Settings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ...DEFAULT_SETTINGS }
  // Legacy key (pre-2026-12-16): the holdings target was stored as
  // newListingAutoCount, back when it was a per-day buy cap. Translate
  // it when the current key is absent so a stored book keeps its
  // customized value under the floor rule. The other retired key,
  // newListingMaxPerHour (the old pacing cap), is simply ignored —
  // updateSettings only copies keys it knows.
  const raw = value as Record<string, unknown>
  const translated: Record<string, unknown> =
    "newListingHoldingsTarget" in raw || !("newListingAutoCount" in raw)
      ? raw
      : { ...raw, newListingHoldingsTarget: raw.newListingAutoCount }
  const whole = updateSettings(DEFAULT_SETTINGS, translated)
  if (whole.settings) return whole.settings
  let current: Settings = { ...DEFAULT_SETTINGS }
  for (const [key, field] of Object.entries(translated)) {
    const one = updateSettings(current, { [key]: field })
    if (one.settings) current = one.settings
  }
  return current
}
