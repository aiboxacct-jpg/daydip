import { readFile, rename, writeFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { freshState } from "./paper.ts"
import { settingsFromDisk } from "./settings.ts"
import type { AppState, ClosedTrade, EquityPoint, Position, RankedCoin } from "./types.ts"

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function loadPositions(value: unknown): Position[] {
  if (!Array.isArray(value)) return []
  const positions: Position[] = []
  for (const row of value) {
    if (!isRecord(row) || typeof row.id !== "string" || typeof row.coinId !== "string") continue
    const entryPrice = finite(row.entryPrice, 0)
    const qty = finite(row.qty, 0)
    if (!(entryPrice > 0) || !(qty > 0)) continue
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

export function normalizeState(raw: unknown): AppState {
  if (!isRecord(raw)) throw new Error("State file is not an object")
  const settings = settingsFromDisk(raw.settings)
  const base = freshState(new Date(), settings)
  return {
    ...base,
    settings,
    cash: finite(raw.cash, settings.startingBalance),
    baseline: finite(raw.baseline, settings.startingBalance),
    positions: loadPositions(raw.positions),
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
  }
}

export async function loadState(file: string): Promise<AppState> {
  try {
    const raw = await readFile(file, "utf8")
    return normalizeState(JSON.parse(raw) as unknown)
  } catch (error) {
    const code = isRecord(error) ? error.code : undefined
    if (code === "ENOENT") return freshState(new Date())
    throw error
  }
}

export async function saveState(file: string, state: AppState): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp`
  await writeFile(tmp, JSON.stringify(state))
  await rename(tmp, file)
}
