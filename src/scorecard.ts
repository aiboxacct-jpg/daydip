import { roundMoney } from "./money.ts"
import { inferPositionSource } from "./positionSource.ts"
import type { ClosedTrade, Position } from "./types.ts"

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

/** An unrealized pct past the same bounds as a suspect print is a suspect mark, not money. */
export function isSuspectMarkPct(unrealizedPct: number): boolean {
  return unrealizedPct > SUSPECT_GAIN_PCT || unrealizedPct <= SUSPECT_LOSS_PCT
}

export interface GuardedMark {
  /** Price the headline numbers use for this position. */
  price: number
  /** True when the raw last price was a suspect print and got held out. */
  markSuspect: boolean
  /** True when the mark is a first print not yet confirmed by a second mark, valued at cost. */
  markUnconfirmed: boolean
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
 *
 * A position whose mark has not yet been confirmed by a second mark
 * (trail shorter than 2) is valued at entry price too, flagged
 * markUnconfirmed rather than markSuspect — see the note in the body.
 */
export function guardedMark(position: Position): GuardedMark {
  const rawUnrealizedPnl = position.qty * position.lastPrice - position.costUsd
  const pctAt = (price: number) =>
    position.costUsd ? ((position.qty * price - position.costUsd) / position.costUsd) * 100 : 0
  const trail = position.recentMarks ?? []
  if (!isSuspectMarkPct(pctAt(position.lastPrice))) {
    // First-mark confirmation (Matt's word 2026-12-19, the SAMSUNG /
    // LIPREADER flash): the trail seeds with the entry-side mark and
    // gains one entry per later tick mark, so a trail shorter than 2
    // means no second, independent mark has corroborated the first
    // print since entry. A lone first print — hot or crashed — is
    // valued at cost in the headline until the next tick confirms it,
    // the view-layer twin of the book's 2-tick spike guard. (Books
    // under the current engine always carry a trail once ticked, so a
    // missing/short trail in the view means genuinely new.)
    if (trail.length < 2) {
      return { price: position.entryPrice, markSuspect: false, markUnconfirmed: true, rawUnrealizedPnl }
    }
    return { price: position.lastPrice, markSuspect: false, markUnconfirmed: false, rawUnrealizedPnl }
  }
  for (let i = trail.length - 1; i >= 0; i--) {
    const mark = trail[i]
    if (mark > 0 && !isSuspectMarkPct(pctAt(mark))) {
      return { price: mark, markSuspect: true, markUnconfirmed: false, rawUnrealizedPnl }
    }
  }
  return { price: position.entryPrice, markSuspect: true, markUnconfirmed: false, rawUnrealizedPnl }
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

/** A closed trade as the site's view carries it — the runner's exit verification adds flipReal / verifyPending. */
export type ViewClosedTrade = ClosedTrade & { flipReal?: boolean; verifyPending?: boolean }

/** The network a trade's coin lives on — the coinId prefix before ":". */
export function tradeNetwork(trade: ClosedTrade): string {
  const colon = trade.coinId.indexOf(":")
  return (colon === -1 ? trade.coinId : trade.coinId.slice(0, colon)).toLowerCase()
}

const CHAIN_LABELS: Record<string, string> = {
  solana: "Solana",
  bsc: "BSC",
  eth: "ETH",
  base: "Base",
  robinhood: "Robinhood",
}

/** Display name for a network prefix ("bsc" → "BSC"). */
export function chainLabel(network: string): string {
  return CHAIN_LABELS[network] ?? (network.charAt(0).toUpperCase() + network.slice(1))
}

/** Stable display order for the chains the unmeasured line can name. */
const UNMEASURED_CHAIN_ORDER = ["bsc", "eth", "base", "robinhood"]

/** EVM chains the runner measures through Paraswap (2026-12-20). */
const MEASURED_EVM_NETWORKS = ["bsc", "eth", "base", "robinhood"]

/**
 * When EVM measurement started — the moment the Paraswap layer
 * deployed (2026-12-20 ~6:01 PM PT). EVM trades that closed before
 * it were never quoted, so they stay UNMEASURED forever; trades
 * closing at or after it carry the runner's verdicts. Must match
 * EVM_MEASURED_SINCE_MS in the runner's worker.ts.
 */
export const EVM_MEASURED_SINCE_MS = Date.parse("2026-12-21T02:01:00.000Z")

/** Whether the runner measures this trade: Solana always; a measured
 * EVM chain only for trades that closed in the measurement era. */
export function isMeasuredTrade(trade: ClosedTrade): boolean {
  const network = tradeNetwork(trade)
  if (network === "solana") return true
  if (!MEASURED_EVM_NETWORKS.includes(network)) return false
  const closedMs = Date.parse(trade.closedAt)
  return Number.isFinite(closedMs) && closedMs >= EVM_MEASURED_SINCE_MS
}

export interface RecordSplit {
  /** Measured-chain trades that count in the official record (not suspect, verification landed).
   * NO EXIT trades are IN here since 2026-12-20 (stuck-loss accounting, Matt's word),
   * tallied at pnlUsd = −costUsd / pnlPct = −100 — a real flip loses the whole stake. */
  official: ViewClosedTrade[]
  /** Measured NO EXIT trades at their raw paper figures — a subset of `official`
   * (which carries them at −costUsd), kept for the explanatory lines. */
  noExit: ViewClosedTrade[]
  /** Measured trades whose exit check has not landed yet (banked realized, 2026-12-19) —
   * held out of the official record until the runner's quote resolves them. */
  pending: ViewClosedTrade[]
  /** Suspect prints on any chain — quarantined out of every record line. */
  suspects: ViewClosedTrade[]
  /** Non-measured, non-suspect trades — real paper closes the runner cannot
   * verify: unmeasured chains, plus EVM trades from before the measurement era. */
  unmeasured: ViewClosedTrade[]
  /** Display labels for the chains present in the unmeasured bucket, in stable order. */
  unmeasuredChains: string[]
}

/**
 * Partition the closed trades for the Scorecard's record lines
 * (2026-12-19, Matt's word; widened 2026-12-20): exit verification
 * covers the MEASURED chains — Solana (Jupiter quotes) and, since the
 * Paraswap layer landed, the EVM chains for trades closing in the
 * measurement era (isMeasuredTrade). Everything else is UNMEASURED
 * and must never blend into the verified record. Suspect prints are
 * quarantined first, on any chain — the same bucket the headline
 * quarantine uses — then the rest splits by measurement: measured
 * trades divide into the official record and the pending-verification
 * holdout (banked realized, 2026-12-19 — a trade whose exit check has
 * not landed yet is out of the official tallies until it resolves),
 * and unmeasured trades land in unmeasured. The partition buckets
 * (official, pending, suspects, unmeasured) are disjoint and cover
 * every closed trade.
 *
 * Stuck-loss accounting (2026-12-20, Matt's word): a NO EXIT trade is
 * no longer held out of the official record at $0 — in a real flip it
 * loses the whole stake, so `official` carries it as a copy tallied
 * at pnlUsd = −costUsd and pnlPct = −100 (a loss). `noExit` keeps the
 * same trades at their raw paper figures for the explanatory lines.
 */
export function splitRecord(trades: readonly ViewClosedTrade[]): RecordSplit {
  const suspects = trades.filter(isSuspectPrint)
  const rest = trades.filter((trade) => !isSuspectPrint(trade))
  const measured = rest.filter((trade) => isMeasuredTrade(trade))
  const present = new Set(rest.filter((trade) => !isMeasuredTrade(trade)).map(tradeNetwork))
  const ordered = [
    ...UNMEASURED_CHAIN_ORDER.filter((network) => present.has(network)),
    ...[...present].filter((network) => !UNMEASURED_CHAIN_ORDER.includes(network)),
  ]
  return {
    official: measured
      .filter((trade) => trade.verifyPending !== true)
      .map((trade) => (trade.flipReal === false ? { ...trade, pnlUsd: -trade.costUsd, pnlPct: -100 } : trade)),
    noExit: measured.filter((trade) => trade.flipReal === false),
    pending: measured.filter((trade) => trade.flipReal !== false && trade.verifyPending === true),
    suspects,
    unmeasured: rest.filter((trade) => !isMeasuredTrade(trade)),
    unmeasuredChains: ordered.map(chainLabel),
  }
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
 * Official record only: suspect prints are quarantined out, same as the headline numbers.
 * Exit-failed riders (flipReal === false on view trades) stay out too — the lane
 * is computed over unfailed trades exactly as before stuck-loss accounting
 * (2026-12-20); their −costUsd counts in the headline, never in this line. */
export function rideLaneSummary(trades: readonly ClosedTrade[]): RideLaneSummary {
  const riders = trades.filter(
    (trade) => trade.ride === true && !isSuspectPrint(trade) && (trade as ViewClosedTrade).flipReal !== false,
  )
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

/**
 * SOL-denominated reading of a dollar figure (Matt's word 2026-12-20:
 * "attach my amount in cash and equity to the SOL price as well so
 * get a fair assessment"). In a live flip the bankroll sits in SOL,
 * so the dollar tiles drift with SOL's price even when nothing
 * trades; the same figure expressed in SOL strips that drift out —
 * if the SOL amount grows, the book actually earned. Returns null
 * when there is no usable SOL price (missing, non-finite, or not
 * positive) so the site can leave the line blank instead of printing
 * a made-up number. Display only; nothing here touches the book.
 */
export function solEquivalent(usd: number, solPriceUsd: number): number | null {
  if (!Number.isFinite(usd) || !Number.isFinite(solPriceUsd) || solPriceUsd <= 0) return null
  return usd / solPriceUsd
}
