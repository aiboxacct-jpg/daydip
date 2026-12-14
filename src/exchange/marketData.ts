import type { MarketSnapshot } from "../types.ts"

export interface MarketSource {
  readonly name: string
  fetchMarkets(limit: number): Promise<MarketSnapshot>
}

export interface MarketData {
  fetchMarkets(limit: number, options?: { fresh?: boolean }): Promise<MarketSnapshot>
}

export class CachingMarketData implements MarketData {
  private cached: { at: number; limit: number; snapshot: MarketSnapshot } | null = null
  private inflight: Promise<MarketSnapshot> | null = null
  private pauseUntil = 0
  private readonly sources: MarketSource[]
  private readonly ttlMs: number

  constructor(sources: MarketSource[], ttlMs = 60_000) {
    this.sources = sources
    this.ttlMs = ttlMs
  }

  fetchMarkets(limit: number, options?: { fresh?: boolean }): Promise<MarketSnapshot> {
    const fresh = options?.fresh === true
    if (!fresh && this.cached && this.cached.limit >= limit && Date.now() - this.cached.at < this.ttlMs) {
      return Promise.resolve(this.cached.snapshot)
    }
    if (!fresh && this.cached && Date.now() < this.pauseUntil) {
      return Promise.resolve({
        ...this.cached.snapshot,
        stale: true,
        warning: this.cached.snapshot.warning ?? "Serving cached prices while the feed cools down.",
      })
    }
    if (this.inflight && !fresh) return this.inflight
    const run = this.load(limit).finally(() => {
      if (this.inflight === run) this.inflight = null
    })
    this.inflight = run
    return run
  }

  private async load(limit: number): Promise<MarketSnapshot> {
    const errors: string[] = []
    for (const source of this.sources) {
      try {
        const snapshot = await source.fetchMarkets(limit)
        if (snapshot.coins.length === 0) {
          errors.push(`${source.name}: empty`)
          continue
        }
        const stored = { ...snapshot, stale: false }
        this.cached = { at: Date.now(), limit, snapshot: stored }
        this.pauseUntil = 0
        return stored
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        errors.push(`${source.name}: ${message}`)
        console.error(`[day-dip] ${source.name} failed: ${message}`)
      }
    }
    this.pauseUntil = Date.now() + 30_000
    if (this.cached) {
      const warning = `Using cached prices. ${errors.join("; ")}`
      return { ...this.cached.snapshot, stale: true, warning }
    }
    throw new Error(errors.join("; ") || "No market data")
  }
}
