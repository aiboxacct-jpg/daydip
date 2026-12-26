import { roundMoney } from "./money.ts"
import { inferPositionSource } from "./positionSource.ts"
import type { ClosedTrade, Position } from "./types.ts"

export type TradeLane = "Daily pick" | "New listing" | "Manual" | "Rip probe" | "Quote-momentum probe"

/** Which lane a closed trade came from, for scorecard labels. */
export function tradeLane(trade: ClosedTrade, autoIds: ReadonlySet<string>): TradeLane {
  const source = inferPositionSource(trade.source, trade.coinId, autoIds)
  if (source === "new-listing-auto") return "New listing"
  if (source === "probe-auto") return "Auto ladder"
  if (source === "rip-probe") return "Rip probe"
  if (source === "quote-momentum") return "Quote-momentum probe"
  if (source === "manual") return "Manual"
  return "Daily pick"
}

/** A trade past these bounds is a feed print, not a market move. */
export const SUSPECT_GAIN_PCT = 500
export const SUSPECT_LOSS_PCT = -99

export function isSuspectPrint(trade: ClosedTrade): boolean {
  return trade.pnlPct > SUSPECT_GAIN_PCT || trade.pnlPct <= SUSPECT_LOSS_PCT
}

/** An unrealized pct past the same bounds as a suspect print is a suspect mark, not money. */
export function isSuspectMarkPct(unrealizedPct: number): boolean {
  return unrealizedPct > SUSPECT_GAIN_PCT || unrealizedPct <= SUSPECT_LOSS_PCT
}

export interface GuardedMark {
  /** Price the headline numbers use for this position. */
  price: number
  /** True when the raw last price was a suspect print and got held out. */
  markSuspect: boolean
  /** Unrealized P&L at the raw last price — what the headline is suppressing. */
  rawUnrealizedPnl: number
}

/**
 * Guarded mark for an open position (2026-12-16, Matt's word): the
 * closed-trade quarantine's open-position twin. When the current mark
 * implies an unrealized move past the suspect bounds, the headline
 * values the position at its most recent non-suspect mark from its own
 * trail (recentMarks, newest last), falling back to entry price when
 * the trail holds no trusted mark. Display only — exits and the spike
 * guard keep using the raw feed exactly as before.
 */
export function guardedMark(position: Position): GuardedMark {
  const rawUnrealizedPnl = position.qty * position.lastPrice - position.costUsd
  const pctAt = (price: number) =>
    position.costUsd ? ((position.qty * price - position.costUsd) / position.costUsd) * 100 : 0
  if (!isSuspectMarkPct(pctAt(position.lastPrice))) {
    return { price: position.lastPrice, markSuspect: false, rawUnrealizedPnl }
  }
  const trail = position.recentMarks ?? []
  for (let i = trail.length - 1; i >= 0; i--) {
    const mark = trail[i]
    if (mark > 0 && !isSuspectMarkPct(pctAt(mark))) {
      return { price: mark, markSuspect: true, rawUnrealizedPnl }
    }
  }
  return { price: position.entryPrice, markSuspect: true, rawUnrealizedPnl }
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

/**
 * Paper-mode rehearsal of the live "Take profit → USDC" sweep: how
 * much realized profit could be swept right now. Only realized profit
 * above what has already been (sim-)swept counts, and the result
 * clamps at zero — after a book reset, realized P&L can sit below the
 * swept total, and that is a quiet $0, never a negative or an error.
 * Non-finite inputs read as 0. The paper book itself is never touched;
 * this only feeds the simulation tile on the site.
 * (Ported back onto the Dec 18 rollback 2026-12-22 at Matt's word:
 * "Make sure to keep the sweeping usdc.")
 */
export function paperSweepableUsd(realizedPnlUsd: number, alreadySweptUsd: number): number {
  const realized = Number.isFinite(realizedPnlUsd) ? realizedPnlUsd : 0
  const swept = Number.isFinite(alreadySweptUsd) && alreadySweptUsd > 0 ? alreadySweptUsd : 0
  return Math.max(0, roundMoney(realized - swept))
}

/**
 * Partial sweep amounts (Matt's word 2026-12-19): how much of the
 * sweepable profit a typed-in amount actually takes. A valid amount
 * (finite, > 0) sweeps exactly that much, clamped to the sweepable
 * total and rounded to cents — the rest stays in the wallet as
 * trading funds. An empty/invalid/non-positive amount, or nothing
 * sweepable, reads as 0, which callers treat as "no sweep — flag
 * the input" rather than silently sweeping everything.
 */
export function clampSweepAmountUsd(requestedUsd: number, sweepableUsd: number): number {
  const sweepable = Number.isFinite(sweepableUsd) && sweepableUsd > 0 ? sweepableUsd : 0
  if (!Number.isFinite(requestedUsd) || requestedUsd <= 0 || sweepable <= 0) return 0
  return Math.max(0, roundMoney(Math.min(requestedUsd, sweepable)))
}

export interface SimAdjustedFigures {
  /** Cash tile value with the sim sweep taken out. */
  cash: number
  /** Equity tile value with the sim sweep taken out. */
  equity: number
  /** Total P&L recomputed from the adjusted equity, so the tile row reconciles. */
  totalPnl: number
  /** How much of the swept total the clamp actually took out of the tiles. */
  sweptShown: number
}

/**
 * Sim-adjusted headline figures (Matt's word 2026-12-20, "Make the
 * sim drop the cash tile when I sweep"): the headline tiles show the
 * book AS IF the profit the paper USDC sim has swept had already
 * left it — cash and equity drop by the same swept amount, and total
 * P&L is recomputed from the adjusted equity (equity = starting
 * balance + total P&L) so the row still reconciles. One clamp —
 * sweptShown = min(totalSwept, cash) — is applied identically to both
 * tiles, so the identity equity − cash (the open positions' value)
 * never changes and no tile can go negative. A zero, negative, or
 * non-finite swept total is the identity: the untouched book figures.
 * Display only — the paper engine, its state, and its trading are
 * never touched; the equity chart and the footer raw line keep the
 * official un-swept record.
 */
export function simAdjustedFigures(
  book: { cash: number; equity: number; startingBalance: number },
  totalSwept: number,
): SimAdjustedFigures {
  const cash = Number.isFinite(book.cash) ? book.cash : 0
  const equity = Number.isFinite(book.equity) ? book.equity : 0
  const start = Number.isFinite(book.startingBalance) && book.startingBalance > 0 ? book.startingBalance : 100
  const swept = Number.isFinite(totalSwept) && totalSwept > 0 ? totalSwept : 0
  const sweptShown = roundMoney(Math.min(swept, Math.max(0, cash)))
  const adjustedEquity = roundMoney(equity - sweptShown)
  return {
    cash: roundMoney(cash - sweptShown),
    equity: adjustedEquity,
    totalPnl: roundMoney(adjustedEquity - start),
    sweptShown,
  }
}
