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
  // Holdings target for the auto-buyer (2026-12-16, Matt's word): the
  // book always refills to this many open positions; there is no daily
  // cap or hourly pace anymore. Stored before 2026-12-16 as
  // newListingAutoCount (the old per-day cap) — settingsFromDisk
  // translates the legacy key.
  newListingHoldingsTarget: number
  newListingFreshCatch: boolean
  newListingFreshMaxAgeHours: number
  newListingFreshMinLiquidityUsd: number
  // Survivor rule (2026-12-20, Matt's word): the fresh-catch lane
  // only buys listings at least this many minutes old — pools that
  // die usually die in their first minutes, so a listing still alive
  // and liquid past the minimum has survived the kill window. 0 (the
  // code default) turns the minimum off; the live book runs 30.
  newListingFreshMinAgeMinutes: number
  /** Standard-lane survivor floor (2026-12-21, Matt's word after CHCAM + RAILGHO): standard-lane listings must be at least this many minutes old. 0 = no minimum. */
  newListingMinAgeMinutes: number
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
  newListingMinCashReserveUsd: number
  // Re-buys (2026-12-21, Matt's word): the one-shot rule normally
  // bars a coin forever after its first buy. With this on, a coin
  // whose single prior trade closed as a VERIFIED winner (the runner
  // stamped flipVerified true on the stored trade — a real exit route
  // existed) becomes eligible for exactly ONE re-buy, after the
  // cooldown below, and only by passing the lane filters and the
  // entry screen again like any new buy. A NO EXIT or unverified
  // winner can never be re-bought. Code default off; the live book
  // runs it on.
  newListingRebuyVerifiedWinners: boolean
  // Minutes after a verified winner's close before its one re-buy
  // may fire (2026-12-21, Matt's pick: 30).
  newListingRebuyCooldownMinutes: number
  // Stake for the one re-buy of a verified winner (2026-12-21,
  // Matt's word: $15 — one notch above the standard buy, because a
  // re-buy is the best-filtered entry in the book: proven winner,
  // verified exit, screened twice. First buys keep newListingBuyUsd.)
  newListingRebuyBuyUsd: number
  // Paper / Live Test mode (2026-12-19, Matt's word): "paper" is the
  // book exactly as it has always run. "live" asks the runner's live
  // test lane to mirror paper trades with real SOL swaps — but the
  // lane only executes while the runner ALSO holds a wallet key
  // (WALLET_KEY secret); this setting alone moves no money.
  mode: "paper" | "live"
  // Live test trade size in USD (2026-12-19, Matt's pick: $2 per
  // live test trade, Solana only, easing in).
  liveTestBuyUsd: number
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
  /** Ride lane: converted at the take-profit line instead of selling (momentum held). */
  riding?: boolean
  /** When the ride conversion happened (ISO). The ride time cap runs from here. */
  rideStartedAt?: string
  /** Consecutive ticks at/past the rider exit line (spike guard: exits need 2). */
  rideTicks?: number
  /**
   * Entry stamps (2026-12-20, Matt's word): the listing's market state
   * at buy time — liquidity, 24h volume, age — recorded so the record
   * can later test whether thin/young pools die (NO EXIT) more often
   * and set the fresh-catch floor from data. Measurement only: nothing
   * reads these to trade. Absent when the buy path carried no listing
   * data (e.g. daily picks) or on positions opened before the stamp.
   */
  entryLiquidityUsd?: number
  entryVolume24hUsd?: number
  entryAgeMinutes?: number
  /** Re-buy (2026-12-21): this position is the one allowed second buy of a verified winner. */
  rebuy?: boolean
}

export type PositionSource = "daily" | "manual" | "new-listing-auto"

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
  /** Ride lane: the position rode past its take-profit line before closing. */
  ride?: boolean
  /** Ride lane: peak gain over entry, in percent, at the close. */
  peakPct?: number
  /** Entry stamps, copied from the position at close (see Position). */
  entryLiquidityUsd?: number
  entryVolume24hUsd?: number
  entryAgeMinutes?: number
  /** Re-buy (2026-12-21): copied from the position at close (see Position). */
  rebuy?: boolean
  /**
   * Exit-verification verdict (2026-12-20): stamped onto the stored
   * trade by the runner's settle step — true when the exit quote
   * confirmed a real route out, false when the exit was a NO EXIT.
   * Absent while unmeasured or still pending. The re-buy rule reads
   * it; the repo engine itself never sets it.
   */
  flipVerified?: boolean
}

export interface EquityPoint {
  t: string
  equity: number
  cash: number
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
