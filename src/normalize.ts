import { DEFAULT_SETTINGS } from "./defaults.ts"
import { roundMoney } from "./money.ts"
import { freshState } from "./paper.ts"
import { chainFromListingId, inferPositionSource, isListingCoinId } from "./positionSource.ts"
import { isSuspectPrint, quarantinedTotal } from "./scorecard.ts"
import { settingsFromDisk } from "./settings.ts"
import type { AppState, ClosedTrade, DailyCloseTotals, EntryScreen, EquityPoint, Position, RankedCoin } from "./types.ts"

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

/**
 * Entry-screen logging (2026-12-27): carry a position's entryScreen
 * record through the load whitelist — each money/percent field must
 * be a finite number or null, screenedAt a string, else the whole
 * record is dropped rather than guessed at.
 */
function loadEntryScreen(value: unknown): EntryScreen | undefined {
  if (!isRecord(value) || typeof value.screenedAt !== "string") return undefined
  const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
  return {
    liquidityUsd: numOrNull(value.liquidityUsd),
    ageHours: numOrNull(value.ageHours),
    roundTripPct: numOrNull(value.roundTripPct),
    buyGapPct: numOrNull(value.buyGapPct),
    change24hPct: numOrNull(value.change24hPct),
    screenedAt: value.screenedAt,
  }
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
      // Ride lane fields are additive and optional: books saved before
      // the lane existed simply have none of them, and nothing here
      // resets or re-versions the book.
      recentMarks: Array.isArray(row.recentMarks)
        ? row.recentMarks.filter((mark): mark is number => typeof mark === "number" && Number.isFinite(mark) && mark > 0).slice(-3)
        : undefined,
      peakPrice:
        typeof row.peakPrice === "number" && Number.isFinite(row.peakPrice) && row.peakPrice > 0 ? row.peakPrice : undefined,
      ladderStepUsd:
        typeof row.ladderStepUsd === "number" && Number.isFinite(row.ladderStepUsd) && row.ladderStepUsd > 0
          ? row.ladderStepUsd
          : undefined,
      riding: row.riding === true,
      rideStartedAt: typeof row.rideStartedAt === "string" ? row.rideStartedAt : undefined,
      rideTicks: finite(row.rideTicks, 0),
      entryScreen: loadEntryScreen(row.entryScreen),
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

export const BOOK_VERSION = 9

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
  return { ...state, bookVersion: BOOK_VERSION, seenListingIds }
}

// Version 8 → 9 migration (2026-12-15, Matt's word): daily picks are
// retired — the book only auto-buys new listings now. The book itself is
// kept whole (cash, positions, trades); only the settings move: the
// automatic daily run turns off, and a book still on the old default of
// 5 listing buys a day rises to 10 so the whole $100 can deploy in
// listings. A customized listing cap is left alone. (The cap field was
// renamed newListingHoldingsTarget on 2026-12-16, when it became the
// holdings floor; settingsFromDisk translates the legacy key before
// this migration reads it.)
function migrateV8Settings(settings: ReturnType<typeof settingsFromDisk>): ReturnType<typeof settingsFromDisk> {
  return {
    ...settings,
    autoRun: false,
    newListingHoldingsTarget: settings.newListingHoldingsTarget === 5 ? 10 : settings.newListingHoldingsTarget,
  }
}

/**
 * Per-day close totals (see AppState.dailyLedger). Keeps only
 * well-formed YYYY-MM-DD keys with finite numbers, pruned to the
 * newest 120 days so the stored book stays bounded.
 */
function loadDailyLedger(value: unknown): Record<string, DailyCloseTotals> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
  const num = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) ? x : 0)
  const out: Record<string, DailyCloseTotals> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !entry || typeof entry !== "object") continue
    const v = entry as Record<string, unknown>
    out[key] = {
      wins: num(v.wins),
      losses: num(v.losses),
      closes: num(v.closes),
      winsUsd: num(v.winsUsd),
      lossesUsd: num(v.lossesUsd),
      realizedUsd: num(v.realizedUsd),
    }
  }
  const keys = Object.keys(out).sort()
  for (const key of keys.slice(0, Math.max(0, keys.length - 120))) delete out[key]
  return Object.keys(out).length ? out : undefined
}

export function normalizeState(raw: unknown): AppState {
  if (!isRecord(raw)) throw new Error("State file is not an object")
  if (raw.bookVersion !== BOOK_VERSION && raw.bookVersion !== 8) return freshState(new Date(), DEFAULT_SETTINGS)
  const parsedSettings = settingsFromDisk(raw.settings)
  const settings = raw.bookVersion === 8 ? migrateV8Settings(parsedSettings) : parsedSettings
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
    lifetimeRealizedPnl:
      typeof raw.lifetimeRealizedPnl === "number" && Number.isFinite(raw.lifetimeRealizedPnl)
        ? raw.lifetimeRealizedPnl
        : undefined,
    lifetimeWins:
      typeof raw.lifetimeWins === "number" && Number.isFinite(raw.lifetimeWins) ? raw.lifetimeWins : undefined,
    lifetimeLosses:
      typeof raw.lifetimeLosses === "number" && Number.isFinite(raw.lifetimeLosses) ? raw.lifetimeLosses : undefined,
    lifetimeCloses:
      typeof raw.lifetimeCloses === "number" && Number.isFinite(raw.lifetimeCloses) ? raw.lifetimeCloses : undefined,
    lifetimeWinsUsd:
      typeof raw.lifetimeWinsUsd === "number" && Number.isFinite(raw.lifetimeWinsUsd) ? raw.lifetimeWinsUsd : undefined,
    lifetimeLossesUsd:
      typeof raw.lifetimeLossesUsd === "number" && Number.isFinite(raw.lifetimeLossesUsd)
        ? raw.lifetimeLossesUsd
        : undefined,
    dailyLedger: loadDailyLedger(raw.dailyLedger),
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
 *
 * The quarantinedUsd field is the marker, but markers can be lost — an
 * older build round-tripping the book drops unknown fields. So when the
 * marker is absent, the ledger itself arbitrates: raw cash must equal
 * baseline − open costs − closed costs + closed proceeds. If the stored
 * cash matches that, the book was never migrated and the quarantine
 * applies; if it matches raw-minus-quarantine, it was already migrated
 * and only the marker is restored. Anything else is treated as migrated
 * (never subtract twice).
 */
function applyQuarantine(loaded: AppState, raw: Record<string, unknown>): AppState {
  const total = quarantinedTotal(loaded.trades)
  if (total === 0) {
    return typeof raw.quarantinedUsd === "number" && Number.isFinite(raw.quarantinedUsd)
      ? { ...loaded, quarantinedUsd: raw.quarantinedUsd }
      : { ...loaded, quarantinedUsd: 0 }
  }
  const openCosts = loaded.positions.reduce((sum, position) => sum + position.costUsd, 0)
  const closedCosts = loaded.trades.reduce((sum, trade) => sum + trade.costUsd, 0)
  const closedProceeds = loaded.trades.reduce((sum, trade) => sum + trade.proceedsUsd, 0)
  const rawCash = roundMoney(loaded.baseline - openCosts - closedCosts + closedProceeds)
  const officialCash = roundMoney(rawCash - total)
  if (typeof raw.quarantinedUsd === "number" && Number.isFinite(raw.quarantinedUsd)) {
    // Migrated book: the marker and the stored cash are authoritative -
    // closePosition maintains both incrementally. (2026-12-24 fix: this
    // branch used to "repair" cash from the trades ledger whenever it
    // disagreed, but trades[] is capped at 500, so once a book passed
    // 500 closes the ledger here is only a window and the repair wrote
    // real cash and quarantine down to the window's figures - the
    // Christmas Eve book lost $126.89 of cash and a $61,664 suspect
    // print out of its quarantine that way. The ledger arbitration
    // below now runs only when the marker is genuinely absent.)
    return { ...loaded, quarantinedUsd: raw.quarantinedUsd }
  }
  if (Math.abs(loaded.cash - rawCash) > 0.05) {
    // Marker lost (an older build round-tripped the book) and cash is not
    // the un-migrated figure: it was already migrated — possibly more
    // than once. Heal cash to the ledger's official figure, restore the
    // marker, and leave the curve alone (it was restated when the book
    // first migrated).
    return { ...loaded, quarantinedUsd: total, cash: officialCash }
  }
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
