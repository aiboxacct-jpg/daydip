import { roundMoney } from "./money.ts"
import { inferPositionSource } from "./positionSource.ts"
import type { ClosedTrade } from "./types.ts"

export type TradeLane = "Daily pick" | "New listing" | "Manual"

/** Which lane a closed trade came from, for scorecard labels. */
export function tradeLane(trade: ClosedTrade, autoIds: ReadonlySet<string>): TradeLane {
  const source = inferPositionSource(trade.source, trade.coinId, autoIds)
  if (source === "new-listing-auto") return "New listing"
  if (source === "manual") return "Manual"
  return "Daily pick"
}

/** A trade past these bounds is a feed print, not a market move. */
export const SUSPECT_GAIN_PCT = 500
export const SUSPECT_LOSS_PCT = -99

export function isSuspectPrint(trade: ClosedTrade): boolean {
  return trade.pnlPct > SUSPECT_GAIN_PCT || trade.pnlPct <= SUSPECT_LOSS_PCT
}

/** Total P&L carried by suspect prints — the amount quarantined out of the headline numbers. */
export function quarantinedTotal(trades: readonly ClosedTrade[]): number {
  return roundMoney(trades.filter(isSuspectPrint).reduce((sum, trade) => sum + trade.pnlUsd, 0))
}

export interface TradeAudit {
  flagged: ClosedTrade[]
  /** Summary over the un-flagged trades only — the official record. */
  clean: ScorecardSummary
}

export function auditTrades(trades: readonly ClosedTrade[]): TradeAudit {
  const flagged = trades.filter(isSuspectPrint)
  return { flagged, clean: summarizeTrades(trades.filter((trade) => !isSuspectPrint(trade))) }
}

export interface RideLaneSummary {
  /** Closed trades that rode past their take-profit line. */
  count: number
  /** What the riders actually banked, summed. */
  totalPnlUsd: number
  /** What those same trades would have banked at the flat +8% line (cost × 8%). */
  flatLineUsd: number
  /** Highest peak gain over entry among riders; null when there are none. */
  bestPeakPct: number | null
}

/** The flat take-profit line, as a fraction of cost. A rider is judged against banking this instead. */
export const FLAT_TAKE_PROFIT_FRACTION = 0.08

/** Ride-lane totals: did letting winners run beat the flat +8% line?
 * Official record only: suspect prints are quarantined out, same as the headline numbers. */
export function rideLaneSummary(trades: readonly ClosedTrade[]): RideLaneSummary {
  const riders = trades.filter((trade) => trade.ride === true && !isSuspectPrint(trade))
  let bestPeakPct: number | null = null
  for (const trade of riders) {
    const peak = trade.peakPct ?? 0
    if (bestPeakPct === null || peak > bestPeakPct) bestPeakPct = peak
  }
  return {
    count: riders.length,
    totalPnlUsd: roundMoney(riders.reduce((sum, trade) => sum + trade.pnlUsd, 0)),
    flatLineUsd: roundMoney(riders.reduce((sum, trade) => sum + trade.costUsd * FLAT_TAKE_PROFIT_FRACTION, 0)),
    bestPeakPct: bestPeakPct === null ? null : roundMoney(bestPeakPct),
  }
}

export interface ScorecardSummary {
  count: number
  wins: number
  losses: number
  /** Percent of closed trades with pnl > 0; null when there are no trades. */
  winRatePct: number | null
  totalPnlUsd: number
  /** Mean pnlPct across winning trades; null when there are no wins. */
  avgWinPct: number | null
  /** Mean pnlPct across losing trades (negative); null when there are no losses. */
  avgLossPct: number | null
  /** Highest pnlPct trade; null when there are no trades. */
  best: ClosedTrade | null
  /** Lowest pnlPct trade; null when there are no trades. */
  worst: ClosedTrade | null
}

function mean(values: number[]): number | null {
  if (!values.length) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function summarizeTrades(trades: readonly ClosedTrade[]): ScorecardSummary {
  const wins = trades.filter((trade) => trade.pnlUsd > 0)
  const losses = trades.filter((trade) => trade.pnlUsd < 0)
  let best: ClosedTrade | null = null
  let worst: ClosedTrade | null = null
  for (const trade of trades) {
    if (!best || trade.pnlPct > best.pnlPct) best = trade
    if (!worst || trade.pnlPct < worst.pnlPct) worst = trade
  }
  return {
    count: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRatePct: trades.length ? (wins.length / trades.length) * 100 : null,
    totalPnlUsd: roundMoney(trades.reduce((sum, trade) => sum + trade.pnlUsd, 0)),
    avgWinPct: mean(wins.map((trade) => trade.pnlPct)),
    avgLossPct: mean(losses.map((trade) => trade.pnlPct)),
    best,
    worst,
  }
}
