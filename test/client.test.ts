import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { accountFromStorage, applySnapshot, describeTick, resetStoredAccount, snapshotFromPayload } from "../src/clientAccount.ts"
import { DEFAULT_SETTINGS } from "../src/defaults.ts"
import { freshState, markedEquity } from "../src/paper.ts"
import { present } from "../src/view.ts"
import type { MarketCoin, MarketSnapshot, Settings } from "../src/types.ts"

function ids() {
  let n = 0
  return () => `id-${++n}`
}

function coin(partial: Partial<MarketCoin> & Pick<MarketCoin, "coinId" | "symbol" | "price">): MarketCoin {
  return {
    name: partial.name ?? partial.symbol,
    marketCap: partial.marketCap ?? 10,
    avg7d: partial.avg7d ?? partial.price,
    change24hPct: partial.change24hPct ?? 0,
    historyPoints: 4,
    ...partial,
  }
}

function snap(now: Date, coins: MarketCoin[]): MarketSnapshot {
  return { source: "test", fetchedAt: now.toISOString(), coins, stale: false }
}

describe("browser paper account", () => {
  const now = new Date("2026-12-14T12:00:00Z")
  const near = coin({ coinId: "near", symbol: "NEAR", name: "NEAR", price: 100, marketCap: 10, avg7d: 110, change24hPct: -2 })

  function book(partial: Partial<Settings> = {}) {
    return freshState(now, { ...DEFAULT_SETTINGS, pickCount: 1, dollarsPerDay: 200, ...partial })
  }

  it("starts a fresh account when storage is empty or junk", () => {
    assert.equal(accountFromStorage(null, now).cash, 10_000)
    assert.equal(accountFromStorage("{", now).positions.length, 0)
    assert.throws(() => snapshotFromPayload({ error: "nope" }))
  })

  it("buys today's picks when the desk opens after the day start", () => {
    const open = new Date("2026-12-14T00:05:00Z")
    const state = accountFromStorage(null, open)
    const coins = ["AAA", "BBB", "CCC", "DDD", "EEE"].map((symbol, index) => coin({
      coinId: symbol.toLowerCase(),
      symbol,
      price: 100 - index,
      marketCap: 100 - index,
      avg7d: 130 - index,
      change24hPct: -3,
    }))
    const bought = applySnapshot(state, snap(open, coins), open, { id: ids() })
    assert.equal(bought.run?.reason, "filled")
    assert.equal(bought.run?.tradingDay, "2026-12-14")
    assert.equal(bought.state.positions.length, 5)
    assert.equal(bought.state.cash, 9000)
    const view = present(bought.state, open)
    assert.equal(view.ranToday, true)
    assert.equal(view.totalPnl, 0)
    assert.match(describeTick(state, bought) ?? "", /Bought 5/)
  })

  it("checks take-profit on the next open, then buys the new day", () => {
    const opened = applySnapshot(book({ autoRun: true, endOfDaySell: false }), snap(now, [near]), now, { id: ids() })
    assert.equal(opened.state.positions.length, 1)
    const nextMorning = new Date("2026-12-15T00:10:00Z")
    const rolled = applySnapshot(opened.state, snap(nextMorning, [{ ...near, price: 120 }]), nextMorning, { id: ids() })
    assert.equal(rolled.state.trades[0].reason, "take_profit")
    assert.equal(rolled.state.trades[0].pnlUsd, 40)
    assert.equal(rolled.run?.reason, "filled")
    assert.equal(rolled.state.positions.length, 1)
    assert.equal(rolled.state.positions[0].tradingDay, "2026-12-15")
    const view = present(rolled.state, nextMorning)
    assert.equal(view.realizedPnl, 40)
    assert.equal(view.totalPnl, 40)
    assert.match(describeTick(opened.state, rolled) ?? "", /Closed 1 position/)
  })

  it("marks open P&L on a later price check and does not buy twice", () => {
    const opened = applySnapshot(book(), snap(now, [near]), now, { id: ids() })
    const later = new Date("2026-12-14T13:00:00Z")
    const moved = applySnapshot(opened.state, snap(later, [{ ...near, price: 101 }]), later, { id: ids() })
    assert.equal(moved.run?.reason, "already_ran")
    assert.equal(moved.state.positions.length, 1)
    assert.equal(moved.state.positions[0].lastPrice, 101)
    assert.equal(markedEquity(moved.state), 10002)
    assert.equal(present(moved.state, later).unrealizedPnl, 2)
    assert.equal(describeTick(opened.state, moved), null)
    assert.match(describeTick(opened.state, moved, { announceRun: true }) ?? "", /already ran/i)
  })

  it("does not buy on open when automatic daily run is off", () => {
    const quiet = applySnapshot(book({ autoRun: false }), snap(now, [near]), now, { id: ids() })
    assert.equal(quiet.run, null)
    assert.equal(quiet.state.positions.length, 0)
    assert.equal(quiet.state.lastRanked[0].symbol, "NEAR")
  })

  it("resets cash and positions and keeps the last ranking", () => {
    const opened = applySnapshot(book(), snap(now, [near]), now, { id: ids() })
    const reset = resetStoredAccount(opened.state, now)
    assert.equal(reset.cash, 10_000)
    assert.equal(reset.positions.length, 0)
    assert.equal(reset.trades.length, 0)
    assert.equal(reset.lastRunTradingDay, null)
    assert.equal(reset.lastRanked[0].symbol, "NEAR")
    assert.equal(reset.lastSource, "test")
  })
})
