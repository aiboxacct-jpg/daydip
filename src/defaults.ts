import type { Settings } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = {
  watchlistSize: 30,
  pickCount: 5,
  dollarsPerDay: 50,
  takeProfitPct: 8,
  // Top-step ($5) stop: −3% from 2026-12-25, then a −2% TEST at Matt's word
  // 2026-12-26 ($0.10 per stop instead of $0.15 — judged on the Daily rows:
  // does the saving survive the extra whipsaw stop-outs?). The $0.01 probe
  // step keeps its own ±4% lines via PROBE_STOP_LOSS_PCT in paper.ts.
  stopLossPct: 2,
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
  // Cash reserve THROWN AWAY (Matt's word 2026-12-25: "it can all be
  // spent on tokens"): default 0 from the next reset. The live book
  // keeps its stored $20 until then — defaults-only, like the fee.
  newListingMinCashReserveUsd: 0,
  mode: "paper",
  // Live test size $2 → $5 (Matt's word 2026-12-25) — DEFAULT only:
  // the live book's stored setting stays $2 until the reset / live
  // flip, per Matt's correction the same day.
  liveTestBuyUsd: 5,
  // Simulated live-trading fee: $0.05 per $5 (top-step) round trip,
  // probes free (Matt's word 2026-12-25). Applies from the next book
  // reset — settingsFromDisk loads books saved without this key as 0,
  // so the current book is untouched.
  tradeFeeUsd: 0.05,
}

export const BELOW_AVG_WEIGHT = 0.7
export const DROP_24H_WEIGHT = 0.3
