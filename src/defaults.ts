import type { Settings } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = {
  watchlistSize: 30,
  pickCount: 5,
  dollarsPerDay: 50,
  takeProfitPct: 8,
  stopLossPct: 4,
  dayStartHour: 0,
  dayStartMinute: 0,
  endOfDaySell: false,
  autoRun: false,
  startingBalance: 100,
  newListingBuyUsd: 10,
  newListingMinLiquidityUsd: 50_000,
  newListingMinVolume24hUsd: 10_000,
  newListingMaxAgeDays: 7,
  newListingAutoBuy: true,
  newListingHoldingsTarget: 10,
  newListingFreshCatch: true,
  newListingFreshMaxAgeHours: 2,
  newListingFreshMinLiquidityUsd: 5_000,
  newListingFreshMinAgeMinutes: 0,
  newListingMinAgeMinutes: 0,
  newListingAutoBuyChains: ["solana"],
  newListingMinCashReserveUsd: 20,
  newListingRebuyVerifiedWinners: false,
  newListingRebuyCooldownMinutes: 30,
  newListingRebuyBuyUsd: 10,
  mode: "paper",
  liveTestBuyUsd: 2,
}

export const BELOW_AVG_WEIGHT = 0.7
export const DROP_24H_WEIGHT = 0.3
