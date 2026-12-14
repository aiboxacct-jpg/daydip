import type { Settings } from "./types.ts"
import { formatClock, nextDayStart, tradingDayKey } from "./tradingDay.ts"

export function strategySummary(settings: Settings): string {
  const clock = formatClock(settings.dayStartHourUtc, settings.dayStartMinuteUtc)
  const hold = settings.endOfDaySell
    ? "Anything still open is sold at the next day start."
    : "Positions stay open until take-profit or stop-loss."
  const auto = settings.autoRun
    ? "The daily run happens when this desk is open and the day's start time has passed."
    : "The daily run waits for the button."
  return `At ${clock}, buy the ${settings.pickCount} cheapest names from the top ${settings.watchlistSize} non-stablecoins, splitting $${settings.dollarsPerDay.toLocaleString("en-US")} equally. Cheapness is 70% of the discount to the 7-day average and 30% of the 24h drop. Take profit +${settings.takeProfitPct}%, stop loss −${settings.stopLossPct}%. ${hold} ${auto}`
}

export function describeTradingClock(now: Date, settings: Settings): { tradingDay: string; nextDayStart: string; dayStartLabel: string } {
  return {
    tradingDay: tradingDayKey(now, settings.dayStartHourUtc, settings.dayStartMinuteUtc),
    nextDayStart: nextDayStart(now, settings.dayStartHourUtc, settings.dayStartMinuteUtc).toISOString(),
    dayStartLabel: formatClock(settings.dayStartHourUtc, settings.dayStartMinuteUtc),
  }
}
