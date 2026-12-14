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
