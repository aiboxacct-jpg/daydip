export interface Settings {
  watchlistSize: number
  pickCount: number
  dollarsPerDay: number
  takeProfitPct: number
  stopLossPct: number
  dayStartHour: number
  dayStartMinute: number
  endOfDaySell: boolean
  autoRun: boolean
  startingBalance: number
  newListingBuyUsd: number
  newListingMinLiquidityUsd: number
  newListingMinVolume24hUsd: number
  newListingMaxAgeDays: number
  newListingAutoBuy: boolean
  // Probe ladder AUTO mode (2026-12-23, Matt's word: "Let's try the
  // automatic to start I won't be able to do this manually"): when
  // true, the runner's tick auto-enters picks from the picks doc at
  // each coin's ladder step ($1 → $2 → $5 → $10) — first probes and
  // step-up re-entries alike — through the same entry screen and buy
  // path as manual ladder buys. Default false: the ladder is manual
  // unless Matt turns auto on. Independent of newListingAutoBuy,
  // which stays off.
  probeAuto: boolean
  // Holdings target for the auto-buyer (2026-12-16, Matt's word): the
  // book always refills to this many open positions; there is no daily
  // cap or hourly pace anymore. Stored before 2026-12-16 as
  // newListingAutoCount (the old per-day cap) — settingsFromDisk
  // translates the legacy key.
  newListingHoldingsTarget: number
  newListingFreshCatch: boolean
  newListingFreshMaxAgeHours: number
  newListingFreshMinLiquidityUsd: number
  // Chains the auto-buyer may buy on (2026-12-17, Matt's word): SOL
  // only — the book auto-buys only chains the real-money flip can
  // actually trade, starting with Solana. Other chains stay on the
  // record (past trades stand; open positions exit on the normal
  // rules) and are parked candidates for later chain expansion —
  // Robinhood Chain heads that list (paper record when parked: 8
  // closed, +$6.17, 2 open). An empty list means no restriction.
  // Manual buys are never gated by this list.
  newListingAutoBuyChains: string[]
  // Cash reserve (2026-12-17, Matt's word): the auto-buyer only buys
  // when cash AFTER the buy would still be at or above this amount —
  // the book never spends itself below $20 chasing the holdings
  // floor. The floor yields to the reserve (the book may sit below
  // target while it waits for a sell). 0 turns the reserve off.
  // THROWN AWAY at Matt's word 2026-12-25: the default is 0 from the
  // next reset ("it can all be spent on tokens"); books saved with
  // $20 keep $20 until they reset or are patched.
  newListingMinCashReserveUsd: number
  // Paper | Live Test mode (2026-12-19, Matt's word; removed in the
  // Dec 22 rollback, restored 2026-12-24 at his word). "live" only
  // ASKS the runner's live lane to trade — execution additionally
  // requires the WALLET_KEY secret AND the server-side arm flag
  // (see worker.ts LIVE TEST). The site toggle persists this field
  // server-side through the settings intent; it never arms anything.
  mode: "paper" | "live"
  // Live test size in USD (2026-12-19): every live swap is exactly
  // this size while the lane eases in. $2 at Matt's word; raised to
  // $5 at his word 2026-12-25.
  liveTestBuyUsd: number
  // Simulated live-trading fee (2026-12-25, Matt's word): a flat
  // per-round-trip fee deducted from a TOP-STEP ($5 ladder step)
  // close's proceeds/P&L at close time, so the paper record carries
  // what live trading would actually keep. Probes (any step under
  // the top step, incl. $0.10 fallback probes) pay no fee; suspect
  // prints and corpse flips are untouched. Books saved before this
  // field existed load as 0 via settingsFromDisk — the fee only
  // reaches a book born from the new defaults (next reset) or one
  // whose settings are explicitly patched.
  tradeFeeUsd: number
}

export interface MarketCoin {
  coinId: string
  symbol: string
  name: string
  price: number
  marketCap: number
  change24hPct: number
  avg7d: number
  historyPoints: number
}

export interface RankedCoin extends MarketCoin {
  pctBelowAvg: number
  cheapnessScore: number
  rank: number
}

export interface MarketSnapshot {
  source: string
  fetchedAt: string
  coins: MarketCoin[]
  stale: boolean
  warning?: string
}

export interface Position {
  id: string
  coinId: string
  symbol: string
  name: string
  qty: number
  entryPrice: number
  costUsd: number
  openedAt: string
  tradingDay: string
  takeProfitPrice: number
  stopLossPrice: number
  lastPrice: number
  source: PositionSource
  chain?: string
  exchange?: string
  priceStale?: boolean
  /** Consecutive ticks at/past the take-profit line (spike guard: exits need 2). */
  tpTicks?: number
  /** Consecutive ticks at/past the stop-loss line (spike guard: exits need 2). */
  slTicks?: number
  /** Consecutive ticks where an end-of-day sell applied (spike guard: sells need 2). */
  eodTicks?: number
  /** Last few tick marks (oldest first, includes the latest), for the ride lane's momentum check. */
  recentMarks?: number[]
  /** Highest mark since entry, updated every tick. */
  peakPrice?: number
  /** Probe ladder (2026-12-23): the ladder step this position was bought at ($1/$2/$5/$10); absent on non-ladder buys. Steps under $10 are probes — +4%/−4% lines, no rider conversion. */
  ladderStepUsd?: number
  /** Ride lane: converted at the take-profit line instead of selling (momentum held). */
  riding?: boolean
  /** When the ride conversion happened (ISO). The ride time cap runs from here. */
  rideStartedAt?: string
  /** Consecutive ticks at/past the rider exit line (spike guard: exits need 2). */
  rideTicks?: number
  /** Entry-screen logging (2026-12-27): the screen result that admitted this position. */
  entryScreen?: EntryScreen
}

/**
 * Entry-screen logging (2026-12-27, Matt's word): the entry screen
 * result that admitted a position, stamped at open and copied onto
 * the trade at close — record-keeping only, no rule reads it. Any
 * field a lane's screen did not measure is null, never fabricated.
 */
export interface EntryScreen {
  liquidityUsd: number | null
  ageHours: number | null
  roundTripPct: number | null
  buyGapPct: number | null
  change24hPct: number | null
  screenedAt: string
}

export type PositionSource = "daily" | "manual" | "new-listing-auto" | "probe-auto" | "rip-probe"

export type ExitReason = "take_profit" | "stop_loss" | "end_of_day" | "manual" | "max_hold" | "exit_watchdog"

export interface ClosedTrade {
  id: string
  coinId: string
  symbol: string
  name: string
  qty: number
  entryPrice: number
  exitPrice: number
  costUsd: number
  proceedsUsd: number
  pnlUsd: number
  pnlPct: number
  openedAt: string
  closedAt: string
  reason: ExitReason
  /** Where the position came from. Missing on trades closed before this was recorded. */
  source?: PositionSource
  /** Probe ladder (2026-12-23): the ladder step the closed position was bought at, carried from the position so the runner can advance the ladder. */
  ladderStepUsd?: number
  /** Ride lane: the position rode past its take-profit line before closing. */
  ride?: boolean
  /** Ride lane: peak gain over entry, in percent, at the close. */
  peakPct?: number
  /** Entry-screen logging (2026-12-27): carried from the position at close. */
  entryScreen?: EntryScreen
}

export interface EquityPoint {
  t: string
  equity: number
  cash: number
}

/** Counted (non-suspect) close totals for one Pacific calendar day. */
export interface DailyCloseTotals {
  wins: number
  losses: number
  closes: number
  winsUsd: number
  lossesUsd: number
  realizedUsd: number
}

export interface AppState {
  version: 1
  /** Present on accounts whose day clock is Pacific. Missing means the saved book still uses UTC. */
  zone?: "America/Los_Angeles"
  settings: Settings
  cash: number
  /**
   * Suspect-print P&L quarantined out of cash (and therefore out of the
   * headline equity/P&L). Undefined on books saved before the quarantine
   * existed; normalizeState migrates those books once from their trades.
   */
  quarantinedUsd?: number
  /**
   * Cumulative lifetime counters (Matt's word 2026-12-24: "make realized
   * a cumulative counter that never drops history"). trades[] is capped
   * at 500, so any sum over it silently forgets old closes once a book
   * passes 500 trades; these counters move only when a trade closes and
   * are the official record. Suspect prints never count here (their P&L
   * lives in quarantinedUsd). Undefined on books saved before they
   * existed; closePosition seeds them from the visible trades on the
   * first close after the upgrade, and the runner's lifetime-seed
   * intent can seed them exactly from an archived full history.
   */
  lifetimeRealizedPnl?: number
  lifetimeWins?: number
  lifetimeLosses?: number
  lifetimeCloses?: number
  lifetimeWinsUsd?: number
  lifetimeLossesUsd?: number
  /**
   * Per-day close totals, keyed by Pacific calendar date (YYYY-MM-DD),
   * midnight to midnight (Matt's word 2026-12-24: break the record
   * down per day and record it in a tab). Bumped in closePosition for
   * every counted close; suspect prints never land here. USDC swept
   * per day lives on the runner's papersim doc and corpse deductions
   * per day are derived from the exit-verify flip store — the runner
   * joins all three into the /book payload's `daily` rows.
   */
  dailyLedger?: Record<string, DailyCloseTotals>
  baseline: number
  positions: Position[]
  trades: ClosedTrade[]
  equity: EquityPoint[]
  lastRunTradingDay: string | null
  lastRunAt: string | null
  createdAt: string
  lastRanked: RankedCoin[]
  lastSource: string | null
  lastQuoteAt: string | null
  lastStale: boolean
  lastWarning: string | null
  newListingDay: string | null
  newListingBoughtIds: string[]
  /** Coin ids already bought from new listings, including ones later sold or stopped out. */
  seenListingIds: string[]
  /** Bump when saved books should pick up new listing defaults once. */
  bookVersion: number
}

export interface BoughtLot {
  symbol: string
  coinId: string
  qty: number
  price: number
  quoteUsd: number
}

export interface RunResult {
  ok: boolean
  reason: "filled" | "already_ran" | "no_cash" | "no_picks" | "no_fills"
  bought: BoughtLot[]
  tradingDay: string
}
