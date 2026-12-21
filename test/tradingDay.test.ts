import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { dailyLedger, eraSummary } from "../src/tradingDay.ts"

// Saturday Dec 19, 2026, 8:15 PM PT. Today's Pacific midnight is 2026-12-19T08:00:00Z.
const now = new Date("2026-12-20T04:15:00Z")

describe("eraSummary", () => {
  it("reports a null today and a Day 1 era starting today when the curve is empty", () => {
    const era = eraSummary([], 100, now)
    assert.equal(era.todayPnl, null)
    assert.equal(era.eraStartLabel, "Dec 19")
    assert.equal(era.eraDay, 1)
  })

  it("uses the era's first point as the baseline when the book started today", () => {
    const era = eraSummary([{ t: "2026-12-20T00:06:35.036Z", equity: 100 }], 205, now)
    assert.equal(era.todayPnl, 105)
    assert.equal(era.eraStartLabel, "Dec 19")
    assert.equal(era.eraDay, 1)
  })

  it("measures today from the last point at or before Pacific midnight and counts era days inclusively", () => {
    const curve = [
      { t: "2026-12-17T18:00:00Z", equity: 100 }, // Dec 17, 10:00 AM PT
      { t: "2026-12-19T07:59:00Z", equity: 130 }, // Dec 18, 11:59 PM PT
      { t: "2026-12-19T08:00:00Z", equity: 131 }, // Dec 19, 12:00 AM PT exactly
      { t: "2026-12-19T17:00:00Z", equity: 150 }, // Dec 19, 9:00 AM PT
    ]
    const era = eraSummary(curve, 160, now)
    assert.equal(era.todayPnl, 29)
    assert.equal(era.eraStartLabel, "Dec 17")
    assert.equal(era.eraDay, 3)
  })

  it("falls back to the last pre-midnight point when no point sits exactly on midnight", () => {
    const curve = [
      { t: "2026-12-19T07:00:00Z", equity: 120 }, // Dec 18, 11:00 PM PT
      { t: "2026-12-19T09:00:00Z", equity: 125 }, // Dec 19, 1:00 AM PT
    ]
    const era = eraSummary(curve, 130, now)
    assert.equal(era.todayPnl, 10)
    assert.equal(era.eraStartLabel, "Dec 18")
    assert.equal(era.eraDay, 2)
  })

  it("flags today as echoing the total when it matches the passed total P&L to the cent", () => {
    const curve = [{ t: "2026-12-20T00:06:35.036Z", equity: 100 }] // book started today (Dec 19 PT)
    assert.equal(eraSummary(curve, 205, now, 105).todayEchoesTotal, true)
    assert.equal(eraSummary(curve, 205, now, 105.004).todayEchoesTotal, true) // same displayed cent
    assert.equal(eraSummary(curve, 205, now, 40).todayEchoesTotal, false)
    assert.equal(eraSummary(curve, 205, now).todayEchoesTotal, false) // no total passed
    assert.equal(eraSummary([], 100, now, 0).todayEchoesTotal, false) // empty curve never echoes
  })

  it("counts era days across a month boundary and allows a negative today", () => {
    const dec2 = new Date("2026-12-02T20:00:00Z") // Dec 2, 12:00 PM PT
    const curve = [
      { t: "2026-11-30T18:00:00Z", equity: 200 }, // Nov 30, 10:00 AM PT
      { t: "2026-12-02T07:30:00Z", equity: 212 }, // Dec 1, 11:30 PM PT
    ]
    const era = eraSummary(curve, 185, dec2)
    assert.equal(era.todayPnl, -27)
    assert.equal(era.eraStartLabel, "Nov 30")
    assert.equal(era.eraDay, 3)
  })
})

describe("dailyLedger", () => {
  // Sunday Dec 20, 2026, 9:00 AM PT.
  const ledgerNow = new Date("2026-12-20T17:00:00Z")
  const curve = [
    { t: "2026-12-19T20:00:00Z", equity: 100 }, // Dec 19, 12:00 PM PT — book start
    { t: "2026-12-20T04:00:00Z", equity: 130 }, // Dec 19, 8:00 PM PT
    { t: "2026-12-20T09:00:00Z", equity: 125 }, // Dec 20, 1:00 AM PT
  ]

  it("returns no rows for an empty curve", () => {
    assert.deepEqual(dailyLedger([], [], ledgerNow), [])
  })

  it("splits the curve into per-day P&L, newest first, with era day numbers", () => {
    const rows = dailyLedger(curve, [], ledgerNow)
    assert.equal(rows.length, 2)
    assert.equal(rows[0].dateKey, "2026-12-20")
    assert.equal(rows[0].dateLabel, "Sun, Dec 20")
    assert.equal(rows[0].eraDay, 2)
    assert.equal(rows[0].endEquity, 125)
    assert.equal(rows[0].dayPnl, -5)
    assert.equal(rows[1].dateKey, "2026-12-19")
    assert.equal(rows[1].dateLabel, "Sat, Dec 19")
    assert.equal(rows[1].eraDay, 1)
    assert.equal(rows[1].endEquity, 130)
    assert.equal(rows[1].dayPnl, 30) // measured from the first point, the $100 start
  })

  it("buckets trades by the Pacific date of their close, riders included", () => {
    const trades = [
      { closedAt: "2026-12-20T05:30:00Z", pnlUsd: 0.8 }, // Dec 19, 9:30 PM PT
      { closedAt: "2026-12-20T07:15:00Z", pnlUsd: -0.4 }, // Dec 19, 11:15 PM PT
      { closedAt: "2026-12-20T10:00:00Z", pnlUsd: 12.29, ride: true }, // Dec 20, 2:00 AM PT
      { closedAt: "2026-12-20T11:00:00Z", pnlUsd: 0 }, // flat counts as neither win nor loss
    ]
    const rows = dailyLedger(curve, trades, ledgerNow)
    assert.equal(rows[1].closed, 2)
    assert.equal(rows[1].wins, 1)
    assert.equal(rows[1].losses, 1)
    assert.equal(rows[1].realizedPnl, 0.4)
    assert.equal(rows[0].closed, 2)
    assert.equal(rows[0].wins, 1)
    assert.equal(rows[0].losses, 0)
    assert.equal(rows[0].realizedPnl, 12.29)
    assert.equal(rows[0].riders, 1)
    assert.equal(rows[0].riderPnl, 12.29)
  })

  it("records the time period each day covers", () => {
    const rows = dailyLedger(curve, [], ledgerNow)
    // Era's first day is partial: the book started at 12:00 PM PT.
    assert.equal(rows[1].periodLabel, "12:00 PM – 11:59 PM PT")
    // Today is still open: midnight to the current time (9:00 AM PT).
    assert.equal(rows[0].periodLabel, "12:00 AM – 9:00 AM PT · in progress")
  })

  it("gives a point-less middle day the full midnight-to-midnight period", () => {
    const sparse = [
      { t: "2026-12-18T20:00:00Z", equity: 100 }, // Dec 18, 12:00 PM PT
      { t: "2026-12-20T09:00:00Z", equity: 110 }, // Dec 20, 1:00 AM PT — nothing on Dec 19
    ]
    const rows = dailyLedger(sparse, [], ledgerNow)
    assert.equal(rows[1].dateKey, "2026-12-19")
    assert.equal(rows[1].periodLabel, "12:00 AM – 11:59 PM PT")
  })

  it("carries equity forward across a point-less day at $0 P&L", () => {
    const sparse = [
      { t: "2026-12-18T20:00:00Z", equity: 100 }, // Dec 18, 12:00 PM PT
      { t: "2026-12-20T09:00:00Z", equity: 110 }, // Dec 20, 1:00 AM PT — nothing on Dec 19
    ]
    const rows = dailyLedger(sparse, [], ledgerNow)
    assert.equal(rows.length, 3)
    assert.equal(rows[1].dateKey, "2026-12-19")
    assert.equal(rows[1].endEquity, 100)
    assert.equal(rows[1].dayPnl, 0)
    assert.equal(rows[0].dayPnl, 10)
  })
})
