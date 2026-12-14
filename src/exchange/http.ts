import type { MarketCoin, MarketSnapshot } from "../types.ts"

export class MarketDataError extends Error {
  readonly status: number
  readonly source: string

  constructor(message: string, status: number, source: string) {
    super(message)
    this.name = "MarketDataError"
    this.status = status
    this.source = source
  }
}

export function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : fallback
}

export async function fetchJson(url: string, source: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "day-dip-paper/1.0",
    },
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 429) throw new MarketDataError(`${source} rate limited`, 429, source)
  if (!response.ok) throw new MarketDataError(`${source} HTTP ${response.status}`, response.status, source)
  return response.json() as Promise<unknown>
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function snapshot(source: string, coins: MarketCoin[], warning?: string): MarketSnapshot {
  return {
    source,
    fetchedAt: new Date().toISOString(),
    coins,
    stale: false,
    warning,
  }
}
