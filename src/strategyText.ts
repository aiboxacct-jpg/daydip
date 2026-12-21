import type { Settings } from "./types.ts"
import { formatClock, nextDayStart, tradingDayKey } from "./tradingDay.ts"

export function strategySummary(settings: Settings): string {
  const clock = formatClock(settings.dayStartHour, settings.dayStartMinute)
  const hold = settings.endOfDaySell
    ? "Anything still open is sold at the next day start."
    : "Positions stay open until take-profit or stop-loss."
  if (!settings.autoRun) {
    const stdAge = settings.newListingMinAgeMinutes > 0
      ? ` Standard lane: listings must be at least ${settings.newListingMinAgeMinutes} minutes old.`
      : ""
    const rebuy = settings.newListingRebuyVerifiedWinners
      ? ` Verified winners may be re-bought once at $${settings.newListingRebuyBuyUsd} after a ${settings.newListingRebuyCooldownMinutes}-minute cooldown.`
      : ""
    const fresh = settings.newListingFreshCatch
      ? ` Fresh catch: coins listed within ${settings.newListingFreshMaxAgeHours}h with at least $${settings.newListingFreshMinLiquidityUsd.toLocaleString("en-US")} liquidity need no volume floor.`
      : ""
    return `Daily picks are off — this book only auto-buys new listings: $${settings.newListingBuyUsd} per coin, refilling to ${settings.newListingHoldingsTarget} holdings whenever a sell drops the book below that — no daily or hourly cap — needing at least $${settings.newListingMinLiquidityUsd.toLocaleString("en-US")} liquidity and $${settings.newListingMinVolume24hUsd.toLocaleString("en-US")} of 24h volume.${stdAge}${fresh}${rebuy} Take profit +${settings.takeProfitPct}%, stop loss −${settings.stopLossPct}%. ${hold}`
  }
  const auto = "The daily run happens when this desk is open and the day's start time has passed."
  return `At ${clock}, buy the ${settings.pickCount} cheapest names from the top ${settings.watchlistSize} non-stablecoins, splitting $${settings.dollarsPerDay.toLocaleString("en-US")} equally. Cheapness is 70% of the discount to the 7-day average and 30% of the 24h drop. Take profit +${settings.takeProfitPct}%, stop loss −${settings.stopLossPct}%. ${hold} ${auto}`
}

export function describeTradingClock(now: Date, settings: Settings): { tradingDay: string; nextDayStart: string; dayStartLabel: string } {
  return {
    tradingDay: tradingDayKey(now, settings.dayStartHour, settings.dayStartMinute),
    nextDayStart: nextDayStart(now, settings.dayStartHour, settings.dayStartMinute).toISOString(),
    dayStartLabel: formatClock(settings.dayStartHour, settings.dayStartMinute),
  }
}
