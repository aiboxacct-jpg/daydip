import type { Settings } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = {
  watchlistSize: 30,
  pickCount: 5,
  dollarsPerDay: 1000,
  takeProfitPct: 8,
  stopLossPct: 4,
  dayStartHourUtc: 0,
  dayStartMinuteUtc: 0,
  endOfDaySell: false,
  autoRun: true,
  startingBalance: 10_000,
}

export const BELOW_AVG_WEIGHT = 0.7
export const DROP_24H_WEIGHT = 0.3
