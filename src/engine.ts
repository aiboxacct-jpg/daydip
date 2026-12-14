import type { MarketData } from "./exchange/marketData.ts"
import type { OrderRouter } from "./exchange/router.ts"
import { describeRun, freshState, runTradingTick } from "./paper.ts"
import { updateSettings } from "./settings.ts"
import { saveState } from "./store.ts"
import type { AppState, RunResult } from "./types.ts"

export interface TickOutcome {
  run: RunResult | null
  warning: string | null
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function resetAccountState(state: AppState, now = new Date()): AppState {
  const next = freshState(now, state.settings)
  next.lastRanked = state.lastRanked
  next.lastSource = state.lastSource
  next.lastQuoteAt = state.lastQuoteAt
  next.lastStale = state.lastStale
  next.lastWarning = null
  return next
}

export class Engine {
  private tail: Promise<unknown> = Promise.resolve()
  private state: AppState
  private readonly market: MarketData
  private readonly router: OrderRouter
  private readonly file: string

  constructor(state: AppState, market: MarketData, router: OrderRouter, file: string) {
    this.state = state
    this.market = market
    this.router = router
    this.file = file
  }

  snapshot(): AppState {
    return this.state
  }

  tick(options?: { forceRun?: boolean; fresh?: boolean }): Promise<TickOutcome> {
    return this.enqueue(() => this.tickNow(options))
  }

  saveSettings(patch: unknown): Promise<{ error: string | null }> {
    return this.enqueue(async () => {
      const updated = updateSettings(this.state.settings, patch)
      if (!updated.settings) return { error: updated.error ?? "Invalid settings." }
      this.state = { ...this.state, settings: updated.settings }
      await this.persist()
      await this.tickNow({ forceRun: false, fresh: false })
      return { error: null }
    })
  }

  reset(): Promise<void> {
    return this.enqueue(async () => {
      this.state = resetAccountState(this.state, new Date())
      await this.persist()
    })
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const job = this.tail.then(fn, fn)
    this.tail = job.then(() => undefined, () => undefined)
    return job
  }

  private async tickNow(options?: { forceRun?: boolean; fresh?: boolean }): Promise<TickOutcome> {
    const limit = Math.min(250, Math.max(100, this.state.settings.watchlistSize * 3))
    let snapshot
    try {
      snapshot = await this.market.fetchMarkets(limit, { fresh: options?.fresh === true })
    } catch (error) {
      const warning = messageOf(error)
      this.state = { ...this.state, lastWarning: warning }
      await this.persist()
      return { run: null, warning }
    }

    try {
      const out = runTradingTick(this.state, snapshot, new Date(), this.router, {
        forceRun: options?.forceRun === true,
        id: () => crypto.randomUUID(),
      })
      this.state = out.state
      await this.persist()
      if (out.run && out.run.bought.length > 0) console.log(`[day-dip] ${describeRun(out.run)}`)
      return { run: out.run, warning: this.state.lastWarning }
    } catch (error) {
      const warning = messageOf(error)
      this.state = { ...this.state, lastWarning: warning }
      await this.persist()
      return { run: null, warning }
    }
  }

  private async persist(): Promise<void> {
    try {
      await saveState(this.file, this.state)
    } catch (error) {
      console.error(`[day-dip] could not save state: ${messageOf(error)}`)
    }
  }
}
