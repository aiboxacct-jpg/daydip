import { isSuspectPrint, quarantinedTotal, rideLaneSummary } from "./scorecard.ts"
import type { RideLaneSummary } from "./scorecard.ts"
import type { AppState, ClosedTrade, Position, RankedCoin, Settings } from "./types.ts"
import { describeTradingClock, strategySummary } from "./strategyText.ts"

export interface PositionView extends Position {
  valueUsd: number
  unrealizedPnl: number
  unrealizedPct: number
}

export interface Dashboard {
  mode: "paper"
  banner: string
  now: string
  tradingDay: string
  nextDayStart: string
  dayStartLabel: string
  ranToday: boolean
  lastRunAt: string | null
  source: string | null
  quotedAt: string | null
  stale: boolean
  warning: string | null
  strategy: string
  cash: number
  positionsValue: number
  equity: number
  baseline: number
  /** Suspect-print P&L parked outside the headline numbers, and how many trades carry it. */
  quarantinedUsd: number
  suspectCount: number
  realizedPnl: number
  /** Ride-lane totals: riders banked vs. what the flat +8% line would have paid. */
  rideLane: RideLaneSummary
  unrealizedPnl: number
  totalPnl: number
  totalPnlPct: number
  settings: Settings
  watchlist: RankedCoin[]
  picks: RankedCoin[]
  positions: PositionView[]
  trades: ClosedTrade[]
  equityCurve: AppState["equity"]
}

export function present(state: AppState, now = new Date()): Dashboard {
  const positions: PositionView[] = state.positions.map((position) => {
    const valueUsd = position.qty * position.lastPrice
    const unrealizedPnl = valueUsd - position.costUsd
    return {
      ...position,
      valueUsd,
      unrealizedPnl,
      unrealizedPct: position.costUsd ? (unrealizedPnl / position.costUsd) * 100 : 0,
    }
  })
  const positionsValue = positions.reduce((sum, position) => sum + position.valueUsd, 0)
  const equity = state.cash + positionsValue
  const suspectCount = state.trades.filter(isSuspectPrint).length
  const quarantinedUsd = state.quarantinedUsd ?? quarantinedTotal(state.trades)
  // Headline realized P&L is the official record: suspect prints excluded.
  const realizedPnl = state.trades.reduce((sum, trade) => sum + (isSuspectPrint(trade) ? 0 : trade.pnlUsd), 0)
  const unrealizedPnl = positions.reduce((sum, position) => sum + position.unrealizedPnl, 0)
  const totalPnl = equity - state.baseline
  const clock = describeTradingClock(now, state.settings)
  return {
    mode: "paper",
    banner: "Paper trading: no real money",
    now: now.toISOString(),
    tradingDay: clock.tradingDay,
    nextDayStart: clock.nextDayStart,
    dayStartLabel: clock.dayStartLabel,
    ranToday: state.lastRunTradingDay === clock.tradingDay,
    lastRunAt: state.lastRunAt,
    source: state.lastSource,
    quotedAt: state.lastQuoteAt,
    stale: state.lastStale,
    warning: state.lastWarning,
    strategy: strategySummary(state.settings),
    cash: state.cash,
    positionsValue,
    equity,
    baseline: state.baseline,
    quarantinedUsd,
    suspectCount,
    realizedPnl,
    rideLane: rideLaneSummary(state.trades),
    unrealizedPnl,
    totalPnl,
    totalPnlPct: state.baseline ? (totalPnl / state.baseline) * 100 : 0,
    settings: state.settings,
    watchlist: state.lastRanked,
    picks: state.lastRanked.slice(0, state.settings.pickCount),
    positions,
    trades: state.trades,
    equityCurve: state.equity,
  }
}
