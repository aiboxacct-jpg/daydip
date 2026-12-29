// Generated from src/view.ts by scripts/bundle-browser.mjs. Do not edit.
import { roundMoney } from "./money.js"
import { guardedMark, isSuspectPrint, quarantinedTotal, rideLaneSummary } from "./scorecard.js"
                                                     
                                                                                       
import { describeTradingClock, strategySummary } from "./strategyText.js"

                                                
                  
                       
                       
                                                                                                            
                        
                                                                                    
                      
                                                                                              
                          
 

                            
                        
                
             
                    
                      
                       
                   
                          
                       
                         
                
                        
                  
              
                        
                
                  
                                                                                             
                        
                      
                                                                                                           
                          
                                
                     
                                                                                    
                           
                       
                  
                     
                    
                         
                     
                           
                       
                                 
 

export function present(state          , now = new Date())            {
  const positions                 = state.positions.map((position) => {
    // Guarded mark: a suspect raw print never reaches the headline —
    // the position is valued at its last trusted mark (or cost).
    const mark = guardedMark(position)
    const valueUsd = position.qty * mark.price
    const unrealizedPnl = valueUsd - position.costUsd
    return {
      ...position,
      valueUsd,
      unrealizedPnl,
      unrealizedPct: position.costUsd ? (unrealizedPnl / position.costUsd) * 100 : 0,
      effectivePrice: mark.price,
      markSuspect: mark.markSuspect,
      rawUnrealizedPnl: mark.rawUnrealizedPnl,
    }
  })
  const markSuspectCount = positions.filter((position) => position.markSuspect).length
  const markSuspectExcludedUsd = roundMoney(
    positions.reduce(
      (sum, position) => sum + (position.markSuspect ? position.rawUnrealizedPnl - position.unrealizedPnl : 0),
      0,
    ),
  )
  const positionsValue = positions.reduce((sum, position) => sum + position.valueUsd, 0)
  const equity = state.cash + positionsValue
  const suspectCount = state.trades.filter(isSuspectPrint).length
  const quarantinedUsd = state.quarantinedUsd ?? quarantinedTotal(state.trades)
  // Headline realized P&L is the official record: suspect prints
  // excluded. Since 2026-12-24 it reads the cumulative lifetime counter
  // (Matt's word: "make realized a cumulative counter that never drops
  // history") — trades[] is capped at 500, so summing it forgets old
  // closes. Books without the counter fall back to the visible sum.
  const realizedPnl =
    typeof state.lifetimeRealizedPnl === "number"
      ? state.lifetimeRealizedPnl
      : state.trades.reduce((sum, trade) => sum + (isSuspectPrint(trade) ? 0 : trade.pnlUsd), 0)
  const countedTrades = state.trades.filter((trade) => !isSuspectPrint(trade))
  const lifetime = {
    grossRealizedPnl: realizedPnl,
    wins: state.lifetimeWins ?? countedTrades.filter((trade) => trade.pnlUsd > 0).length,
    losses: state.lifetimeLosses ?? countedTrades.filter((trade) => trade.pnlUsd < 0).length,
    closes: state.lifetimeCloses ?? countedTrades.length,
    winsUsd:
      state.lifetimeWinsUsd ??
      roundMoney(countedTrades.filter((trade) => trade.pnlUsd > 0).reduce((sum, trade) => sum + trade.pnlUsd, 0)),
    lossesUsd:
      state.lifetimeLossesUsd ??
      roundMoney(countedTrades.filter((trade) => trade.pnlUsd < 0).reduce((sum, trade) => sum - trade.pnlUsd, 0)),
  }
  const unrealizedPnl = positions.reduce((sum, position) => sum + position.unrealizedPnl, 0)
  const totalPnl = equity - state.baseline
  const clock = describeTradingClock(now, state.settings)
  return {
    // The Paper | Live Test toggle's server-side state (restored
    // 2026-12-24): the site reads the mode from here, never from
    // browser storage. "live" only asks the runner's live lane to
    // trade — it stays inert until the arm flag + WALLET_KEY gates
    // also pass (see worker.ts LIVE TEST).
    mode: state.settings?.mode === "live" ? "live" : "paper",
    banner:
      state.settings?.mode === "live"
        ? "Live test: real SOL trades at " + (typeof state.settings?.liveTestBuyUsd === "number" && state.settings.liveTestBuyUsd > 0 ? "$" + (Number.isInteger(state.settings.liveTestBuyUsd) ? String(state.settings.liveTestBuyUsd) : state.settings.liveTestBuyUsd.toFixed(2)) : "$3") + " test size — the paper book keeps running as the control"
        : "Paper trading: no real money",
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
    markSuspectCount,
    markSuspectExcludedUsd,
    realizedPnl,
    lifetime,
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
