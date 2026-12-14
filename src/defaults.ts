import type { Settings } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = {
  watchlistSize: 30,
  pickCount: 5,
  dollarsPerDay: 1000,
  takeProfitPct: 8,
  stopLossPct: 4,
  dayStartHour: 0,
  dayStartMinute: 0,
  endOfDaySell: false,
  autoRun: true,
  startingBalance: 10_000,
  newListingBuyUsd: 10,
  newListingMinLiquidityUsd: 50_000,
  newListingMinVolume24hUsd: 10_000,
  newListingMaxAgeDays: 7,
  newListingAutoBuy: true,
  newListingAutoCount: 20,
  newListingMaxPerHour: 4,
  newListingFreshCatch: true,
  newListingFreshMaxAgeHours: 2,
  newListingFreshMinLiquidityUsd: 5_000,
}

export const BELOW_AVG_WEIGHT = 0.7
export const DROP_24H_WEIGHT = 0.3
