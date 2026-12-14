import { roundMoney } from "./money.ts"
import { freshState } from "./paper.ts"
import { chainFromListingId, inferPositionSource, isListingCoinId } from "./positionSource.ts"
import { isSuspectPrint, quarantinedTotal } from "./scorecard.ts"
import { settingsFromDisk } from "./settings.ts"
import type { AppState, ClosedTrade, EquityPoint, Position, RankedCoin } from "./types.ts"

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function loadPositions(value: unknown, autoIds: ReadonlySet<string>): Position[] {
  if (!Array.isArray(value)) return []
  const positions: Position[] = []
  for (const row of value) {
    if (!isRecord(row) || typeof row.id !== "string" || typeof row.coinId !== "string") continue
    const entryPrice = finite(row.entryPrice, 0)
    const qty = finite(row.qty, 0)
    if (!(entryPrice > 0) || !(qty > 0)) continue
    const chain = typeof row.chain === "string" && row.chain.trim() !== "" ? row.chain : chainFromListingId(row.coinId)
    positions.push({
      id: row.id,
      coinId: row.coinId,
      symbol: typeof row.symbol === "string" ? row.symbol : row.coinId,
      name: typeof row.name === "string" ? row.name : row.coinId,
      qty,
      entryPrice,
      costUsd: finite(row.costUsd, 0),
      openedAt: typeof row.openedAt === "string" ? row.openedAt : new Date(0).toISOString(),
      tradingDay: typeof row.tradingDay === "string" ? row.tradingDay : "",
      takeProfitPrice: finite(row.takeProfitPrice, entryPrice),
      stopLossPrice: finite(row.stopLossPrice, entryPrice),
      lastPrice: finite(row.lastPrice, entryPrice),
      source: inferPositionSource(row.source, row.coinId, autoIds),
      chain,
      exchange: typeof row.exchange === "string" && row.exchange.trim() !== "" ? row.exchange : undefined,
      priceStale: row.priceStale === true,
      tpTicks: finite(row.tpTicks, 0),
      slTicks: finite(row.slTicks, 0),
      eodTicks: finite(row.eodTicks, 0),
    })
  }
  return positions
}

function loadTrades(value: unknown): ClosedTrade[] {
  if (!Array.isArray(value)) return []
  return value.filter((row): row is ClosedTrade => {
    return isRecord(row) && typeof row.id === "string" && typeof row.symbol === "string" && typeof row.pnlUsd === "number"
  })
}

function loadEquity(value: unknown, fallback: EquityPoint[]): EquityPoint[] {
  if (!Array.isArray(value)) return fallback
  const points = value.filter((row): row is EquityPoint => {
    return isRecord(row) && typeof row.t === "string" && typeof row.equity === "number" && typeof row.cash === "number"
  })
  return points.length > 0 ? points : fallback
}

function loadRanked(value: unknown): RankedCoin[] {
  if (!Array.isArray(value)) return []
  return value.filter((row): row is RankedCoin => {
    return isRecord(row) && typeof row.coinId === "string" && typeof row.price === "number" && typeof row.cheapnessScore === "number"
  })
}

export const BOOK_VERSION = 4

function rememberListingIds(state: AppState): string[] {
  const ids = new Set<string>(state.seenListingIds ?? [])
  for (const id of state.newListingBoughtIds) ids.add(id)
  for (const position of state.positions) {
    if (isListingCoinId(position.coinId)) ids.add(position.coinId)
  }
  for (const trade of state.trades) {
    if (isListingCoinId(trade.coinId)) ids.add(trade.coinId)
  }
  return [...ids].slice(0, 2000)
}

function withBookVersion(state: AppState, rawVersion: unknown): AppState {
  const seenListingIds = rememberListingIds(state)
  if (rawVersion === BOOK_VERSION) return { ...state, bookVersion: BOOK_VERSION, seenListingIds }
  return {
    ...state,
    bookVersion: BOOK_VERSION,
    seenListingIds,
    settings: {
      ...state.settings,
      newListingAutoBuy: true,
      newListingBuyUsd: 20,
      newListingAutoCount: 10,
      newListingFreshCatch: true,
      newListingFreshMaxAgeHours: 2,
      newListingFreshMinLiquidityUsd: 1_000,
      newListingMaxPerHour: 2,
    },
  }
}

export function normalizeState(raw: unknown): AppState {
  if (!isRecord(raw)) throw new Error("State file is not an object")
  const settings = settingsFromDisk(raw.settings)
  const base = freshState(new Date(), settings)
  const autoIds = new Set(
    Array.isArray(raw.newListingBoughtIds)
      ? raw.newListingBoughtIds.filter((id): id is string => typeof id === "string")
      : [],
  )
  const loaded: AppState = {
    ...base,
    settings,
    cash: finite(raw.cash, settings.startingBalance),
    baseline: finite(raw.baseline, settings.startingBalance),
    positions: loadPositions(raw.positions, autoIds),
    trades: loadTrades(raw.trades),
    equity: loadEquity(raw.equity, base.equity),
    lastRunTradingDay: typeof raw.lastRunTradingDay === "string" ? raw.lastRunTradingDay : null,
    lastRunAt: typeof raw.lastRunAt === "string" ? raw.lastRunAt : null,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : base.createdAt,
    lastRanked: loadRanked(raw.lastRanked),
    lastSource: typeof raw.lastSource === "string" ? raw.lastSource : null,
    lastQuoteAt: typeof raw.lastQuoteAt === "string" ? raw.lastQuoteAt : null,
    lastStale: raw.lastStale === true,
    lastWarning: typeof raw.lastWarning === "string" ? raw.lastWarning : null,
    newListingDay: typeof raw.newListingDay === "string" ? raw.newListingDay : null,
    newListingBoughtIds: Array.isArray(raw.newListingBoughtIds)
      ? raw.newListingBoughtIds.filter((id): id is string => typeof id === "string").slice(0, 100)
      : [],
    seenListingIds: Array.isArray(raw.seenListingIds)
      ? raw.seenListingIds.filter((id): id is string => typeof id === "string").slice(0, 2000)
      : [],
  }
  return withBookVersion(applyQuarantine(loaded, raw), raw.bookVersion)
}

/**
 * One-time migration for books saved before the quarantine existed: move
 * the P&L of every suspect-print trade out of cash, and restate the equity
 * curve the same way (each point loses the suspect P&L booked by then).
 * Books that already carry quarantinedUsd keep it untouched.
 */
function applyQuarantine(loaded: AppState, raw: Record<string, unknown>): AppState {
  if (typeof raw.quarantinedUsd === "number" && Number.isFinite(raw.quarantinedUsd)) {
    return { ...loaded, quarantinedUsd: raw.quarantinedUsd }
  }
  const total = quarantinedTotal(loaded.trades)
  if (total === 0) return { ...loaded, quarantinedUsd: 0 }
  const suspects = loaded.trades.filter(isSuspectPrint)
  const bookedBy = (iso: string) =>
    roundMoney(suspects.filter((trade) => trade.closedAt <= iso).reduce((sum, trade) => sum + trade.pnlUsd, 0))
  return {
    ...loaded,
    quarantinedUsd: total,
    cash: roundMoney(loaded.cash - total),
    equity: loaded.equity.map((point) => {
      const byThen = bookedBy(point.t)
      return byThen === 0
        ? point
        : { ...point, equity: roundMoney(point.equity - byThen), cash: roundMoney(point.cash - byThen) }
    }),
  }
}
