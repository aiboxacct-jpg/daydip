import type { Settings } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = {
  watchlistSize: 30,
  pickCount: 5,
  dollarsPerDay: 50,
  takeProfitPct: 8,
  // Top-step ($5) stop: −3% since 2026-12-25 (Matt's word — a test for the
  // reset stretch; $0.15 per stop instead of $0.20). The $0.01 probe step
  // keeps its own ±4% lines via PROBE_STOP_LOSS_PCT in paper.ts — untouched.
  stopLossPct: 3,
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
  probeAuto: false,
  newListingHoldingsTarget: 10,
  newListingFreshCatch: true,
  newListingFreshMaxAgeHours: 2,
  newListingFreshMinLiquidityUsd: 5_000,
  newListingAutoBuyChains: ["solana"],
  newListingMinCashReserveUsd: 20,
  mode: "paper",
  liveTestBuyUsd: 2,
}

export const BELOW_AVG_WEIGHT = 0.7
export const DROP_24H_WEIGHT = 0.3
