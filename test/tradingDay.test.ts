import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eraSummary } from "../src/tradingDay.ts"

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
