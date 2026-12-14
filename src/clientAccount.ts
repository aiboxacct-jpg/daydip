import { normalizeState } from "./normalize.ts"
import { describeRun, freshState, resetAccountState, runTradingTick } from "./paper.ts"
import { PaperOrderRouter } from "./exchange/router.ts"
import { tradingDayKey, utcTradingDayKey } from "./tradingDay.ts"
import type { AppState, MarketCoin, MarketSnapshot, RunResult } from "./types.ts"

export const STORAGE_KEY = "day-dip.account.v1"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Old books stamped the trading day in UTC, with midnight UTC as the default start.
 * Those 00:00 values become midnight Pacific. A buy already recorded for the UTC day
 * of that run is restamped with the Pacific day of the same instant, so it is not bought again.
 */
export function migrateFromUtc(state: AppState, raw: unknown, now: Date): AppState {
  if (isRecord(raw) && raw.zone === "America/Los_Angeles") {
    return { ...state, zone: "America/Los_Angeles" }
  }
  const hour = state.settings.dayStartHour
  const minute = state.settings.dayStartMinute
  let lastRun = state.lastRunTradingDay
  const ranAt = state.lastRunAt ? new Date(state.lastRunAt) : null
  if (ranAt && !Number.isNaN(ranAt.getTime()) && lastRun === utcTradingDayKey(ranAt, hour, minute)) {
    lastRun = tradingDayKey(ranAt, hour, minute)
  } else if (lastRun === utcTradingDayKey(now, hour, minute)) {
    lastRun = tradingDayKey(now, hour, minute)
  }
  return { ...state, zone: "America/Los_Angeles", lastRunTradingDay: lastRun }
}

export function accountFromStorage(raw: string | null, now = new Date()): AppState {
  if (!raw) return freshState(now)
  try {
    const parsed = JSON.parse(raw) as unknown
    return migrateFromUtc(normalizeState(parsed), parsed, now)
  } catch {
    return freshState(now)
  }
}

export function snapshotFromPayload(value: unknown): MarketSnapshot {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Price feed returned an unexpected payload.")
  }
  const body = value as Record<string, unknown>
  if (typeof body.source !== "string" || !Array.isArray(body.coins)) {
    throw new Error("Price feed returned an unexpected payload.")
  }
  const coins = body.coins.filter((coin): coin is MarketCoin => {
    if (typeof coin !== "object" || coin === null) return false
    const row = coin as Partial<MarketCoin>
    return typeof row.coinId === "string" && typeof row.symbol === "string" && typeof row.price === "number"
  })
  return {
    source: body.source,
    fetchedAt: typeof body.fetchedAt === "string" ? body.fetchedAt : new Date().toISOString(),
    coins,
    stale: body.stale === true,
    warning: typeof body.warning === "string" ? body.warning : undefined,
  }
}

export function applySnapshot(
  state: AppState,
  snapshot: MarketSnapshot,
  now: Date,
  options?: { forceRun?: boolean; id?: () => string },
): { state: AppState; run: RunResult | null } {
  return runTradingTick(state, snapshot, now, new PaperOrderRouter(), {
    forceRun: options?.forceRun === true,
    id: options?.id ?? (() => crypto.randomUUID()),
  })
}

export function noteFeedError(state: AppState, warning: string): AppState {
  return { ...state, lastWarning: warning }
}

export function resetStoredAccount(state: AppState, now = new Date()): AppState {
  return resetAccountState(state, now)
}

export function describeTick(
  before: AppState,
  outcome: { state: AppState; run: RunResult | null },
  options?: { announceRun?: boolean },
): string | null {
  const parts: string[] = []
  const previous = new Set(before.trades.map((trade) => trade.id))
  const closed = outcome.state.trades.filter((trade) => !previous.has(trade.id)).length
  if (closed > 0) {
    parts.push(closed === 1 ? "Closed 1 position on the latest prices." : `Closed ${closed} positions on the latest prices.`)
  }
  if (outcome.run && (options?.announceRun || outcome.run.reason === "filled")) {
    parts.push(describeRun(outcome.run))
  }
  return parts.length > 0 ? parts.join(" ") : null
}
