import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { PaperOrderRouter } from "../src/exchange/router.ts"
import { autoBuyNewListings, freshState, sellPosition } from "../src/paper.ts"
import { auditTrades, chainLabel, clampSweepAmountUsd, isSuspectPrint, paperSweepableUsd, rideLaneSummary, simAdjustedFigures, solEquivalent, splitRecord, summarizeTrades, tradeLane, tradeNetwork } from "../src/scorecard.ts"
import type { ClosedTrade } from "../src/types.ts"

const now = new Date("2026-12-14T12:00:00Z")
let seq = 0
const ids = () => `id-${++seq}`
const router = new PaperOrderRouter()

function trade(partial: Partial<ClosedTrade>): ClosedTrade {
  return {
    id: "t",
    coinId: "bitcoin",
    symbol: "BTC",
    name: "Bitcoin",
    qty: 1,
    entryPrice: 100,
    exitPrice: 100,
    costUsd: 100,
    proceedsUsd: 100,
    pnlUsd: 0,
    pnlPct: 0,
    openedAt: now.toISOString(),
    closedAt: now.toISOString(),
    reason: "take_profit",
    ...partial,
  }
}

describe("scorecard summary", () => {
  it("summarizes wins, losses, averages, and extremes", () => {
    const summary = summarizeTrades([
      trade({ symbol: "AAA", pnlUsd: 20, pnlPct: 20 }),
      trade({ symbol: "BBB", pnlUsd: 10, pnlPct: 40 }),
      trade({ symbol: "CCC", pnlUsd: -5, pnlPct: -10 }),
      trade({ symbol: "DDD", pnlUsd: -15, pnlPct: -30 }),
    ])
    assert.equal(summary.count, 4)
    assert.equal(summary.wins, 2)
    assert.equal(summary.losses, 2)
    assert.equal(summary.winRatePct, 50)
    assert.equal(summary.totalPnlUsd, 10)
    assert.equal(summary.avgWinPct, 30)
    assert.equal(summary.avgLossPct, -20)
    assert.equal(summary.best?.symbol, "BBB")
    assert.equal(summary.worst?.symbol, "DDD")
  })

  it("handles an empty book", () => {
    const summary = summarizeTrades([])
    assert.equal(summary.count, 0)
    assert.equal(summary.winRatePct, null)
    assert.equal(summary.avgWinPct, null)
    assert.equal(summary.avgLossPct, null)
    assert.equal(summary.best, null)
    assert.equal(summary.worst, null)
    assert.equal(summary.totalPnlUsd, 0)
  })

  it("labels lanes from the recorded source, then from the coin id", () => {
    const autoIds = new Set(["solana:AUTO"])
    assert.equal(tradeLane(trade({ coinId: "solana:AUTO" }), autoIds), "New listing")
    assert.equal(tradeLane(trade({ coinId: "solana:HAND", source: "manual" }), autoIds), "Manual")
    assert.equal(tradeLane(trade({ coinId: "solana:HAND" }), autoIds), "Manual")
    assert.equal(tradeLane(trade({ coinId: "bitcoin" }), autoIds), "Daily pick")
    assert.equal(tradeLane(trade({ coinId: "bitcoin", source: "new-listing-auto" }), autoIds), "New listing")
  })

  it("flags suspect prints and keeps the official record clean", () => {
    const qrl = trade({ symbol: "QRL", pnlUsd: 21656.23, pnlPct: 108281.15 })
    const wiped = trade({ symbol: "LARRY", pnlUsd: -20, pnlPct: -100 })
    const big = trade({ symbol: "SANTA", pnlUsd: 34.8, pnlPct: 174 })
    const ordinary = trade({ symbol: "ADA", pnlUsd: -8.18, pnlPct: -4.09 })
    assert.equal(isSuspectPrint(qrl), true)
    assert.equal(isSuspectPrint(wiped), true)
    assert.equal(isSuspectPrint(big), false)
    assert.equal(isSuspectPrint(ordinary), false)
    const audit = auditTrades([qrl, wiped, big, ordinary])
    assert.equal(audit.flagged.length, 2)
    assert.equal(audit.clean.count, 2)
    assert.equal(audit.clean.wins, 1)
    assert.equal(audit.clean.losses, 1)
    assert.equal(audit.clean.totalPnlUsd, 26.62)
  })

  it("ride lane totals are zero with no riders", () => {
    const empty = rideLaneSummary([])
    assert.equal(empty.count, 0)
    assert.equal(empty.totalPnlUsd, 0)
    assert.equal(empty.flatLineUsd, 0)
    assert.equal(empty.bestPeakPct, null)
    // Non-rider trades never count, however big they ran.
    const flat = rideLaneSummary([trade({ symbol: "ADA", pnlUsd: 34.8, pnlPct: 174 })])
    assert.equal(flat.count, 0)
    assert.equal(flat.totalPnlUsd, 0)
    assert.equal(flat.bestPeakPct, null)
  })

  it("ride lane totals a single rider against the flat line", () => {
    const one = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    const summary = rideLaneSummary([one])
    assert.equal(summary.count, 1)
    assert.equal(summary.totalPnlUsd, 9.99)
    assert.equal(summary.flatLineUsd, 0.8)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("ride lane totals mix a runner and a fizzle, flat line charged on each", () => {
    const runner = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    // A fizzled rider banks the +4% floor: it lost money against the flat line, and the totals must say so.
    const fizzle = trade({ symbol: "MEH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 9.5 })
    const summary = rideLaneSummary([runner, fizzle])
    assert.equal(summary.count, 2)
    assert.equal(summary.totalPnlUsd, 10.39)
    assert.equal(summary.flatLineUsd, 1.6)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("ride lane totals can trail the flat line when every rider fizzles", () => {
    const fizzleA = trade({ symbol: "MEH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 9.5 })
    const fizzleB = trade({ symbol: "BLAH", ride: true, costUsd: 10, pnlUsd: 0.4, pnlPct: 4, peakPct: 8.25 })
    const summary = rideLaneSummary([fizzleA, fizzleB])
    assert.equal(summary.count, 2)
    assert.equal(summary.totalPnlUsd, 0.8)
    assert.equal(summary.flatLineUsd, 1.6)
    assert.ok(summary.totalPnlUsd < summary.flatLineUsd)
    assert.equal(summary.bestPeakPct, 9.5)
  })

  it("ride lane totals exclude a suspect-print rider from every field", () => {
    // ACHI-shaped: a rider whose closing print ran past +500% is quarantined, peak included.
    const moon = trade({ symbol: "ACHI", ride: true, costUsd: 10, pnlUsd: 136.07, pnlPct: 1360.7, peakPct: 1523.04 })
    const summary = rideLaneSummary([moon])
    assert.equal(summary.count, 0)
    assert.equal(summary.totalPnlUsd, 0)
    assert.equal(summary.flatLineUsd, 0)
    assert.equal(summary.bestPeakPct, null)
    // The −99% bound excludes too.
    const wiped = trade({ symbol: "GONE", ride: true, costUsd: 10, pnlUsd: -9.95, pnlPct: -99.5, peakPct: 121.5 })
    const wipedSummary = rideLaneSummary([wiped])
    assert.equal(wipedSummary.count, 0)
    assert.equal(wipedSummary.bestPeakPct, null)
  })

  it("ride lane totals count only official riders in a mixed set", () => {
    const one = trade({ symbol: "ONE", ride: true, costUsd: 10, pnlUsd: 9.99, pnlPct: 99.9, peakPct: 122.17 })
    const knight = trade({ symbol: "KNIGHT", ride: true, costUsd: 10, pnlUsd: 6.7, pnlPct: 67, peakPct: 85.55 })
    const brok = trade({ symbol: "BROK", ride: true, costUsd: 10, pnlUsd: 1.2, pnlPct: 12, peakPct: 24.44 })
    const achi = trade({ symbol: "ACHI", ride: true, costUsd: 10, pnlUsd: 136.07, pnlPct: 1360.7, peakPct: 1523.04 })
    const kys = trade({ symbol: "KYS", ride: true, costUsd: 10, pnlUsd: 153.78, pnlPct: 1537.8, peakPct: 1719.73 })
    const summary = rideLaneSummary([one, knight, brok, achi, kys])
    assert.equal(summary.count, 3)
    assert.equal(summary.totalPnlUsd, 17.89)
    assert.equal(summary.flatLineUsd, 2.4)
    assert.equal(summary.bestPeakPct, 122.17)
  })

  it("carries the position source onto the closed trade", () => {
    const coin = { coinId: "solana:TOKEN", symbol: "NEW", name: "New Coin", price: 2 }
    const bought = autoBuyNewListings(freshState(now), [coin], now, ids, router)
    assert.equal(bought.bought.length, 1)
    const sold = sellPosition(bought.state, bought.state.positions[0].id, now, ids, router)
    assert.equal(sold.sold, true)
    assert.equal(sold.state.trades[0].source, "new-listing-auto")
    assert.equal(tradeLane(sold.state.trades[0], new Set(sold.state.seenListingIds)), "New listing")
  })
})

describe("record split — measured chains vs unmeasured", () => {
  // Mixed-chain fixture (2026-12-19): the official record is Solana-only;
  // suspects quarantine on any chain; off-Solana closes are unmeasured.
  const solTp = trade({ coinId: "solana:AAA", symbol: "AAA", pnlUsd: 0.8, pnlPct: 8 })
  const solRide = trade({ coinId: "solana:BBB", symbol: "BBB", ride: true, costUsd: 10, pnlUsd: 0.9, pnlPct: 9, peakPct: 30 })
  const solNoExit = { ...trade({ coinId: "solana:CCC", symbol: "CCC", ride: true, costUsd: 10, pnlUsd: 0.8, pnlPct: 8, peakPct: 20 }), flipReal: false }
  const solSuspect = trade({ coinId: "solana:DDD", symbol: "DDD", pnlUsd: 60, pnlPct: 600 })
  const bscRide = trade({ coinId: "bsc:0x111", symbol: "SHEEP", ride: true, costUsd: 10, pnlUsd: 7.51, pnlPct: 75.1, peakPct: 94.53 })
  const ethTp = trade({ coinId: "eth:0x222", symbol: "MEH", pnlUsd: 0.8, pnlPct: 8 })
  const bscSuspect = trade({ coinId: "bsc:0x333", symbol: "MOON", pnlUsd: 70, pnlPct: 700 })
  const all = [solTp, solRide, solNoExit, solSuspect, bscRide, ethTp, bscSuspect]

  it("reads the network from the coinId prefix", () => {
    assert.equal(tradeNetwork(solTp), "solana")
    assert.equal(tradeNetwork(bscRide), "bsc")
    assert.equal(tradeNetwork(trade({ coinId: "bitcoin" })), "bitcoin")
    assert.equal(chainLabel("bsc"), "BSC")
    assert.equal(chainLabel("eth"), "ETH")
    assert.equal(chainLabel("base"), "Base")
    assert.equal(chainLabel("robinhood"), "Robinhood")
    assert.equal(chainLabel("solana"), "Solana")
  })

  it("partitions the buckets with the right counts and sums", () => {
    const split = splitRecord(all)
    // Stuck-loss accounting (2026-12-20): the NO EXIT trade is IN the
    // official record at −costUsd, so official is 3 trades / −$8.30.
    assert.equal(split.official.length, 3)
    assert.equal(summarizeTrades(split.official).totalPnlUsd, -8.3)
    assert.equal(split.noExit.length, 1)
    assert.equal(split.noExit[0].symbol, "CCC")
    assert.equal(summarizeTrades(split.noExit).totalPnlUsd, 0.8)
    // Suspects quarantine on any chain — the BSC moon print is NOT unmeasured.
    assert.equal(split.suspects.length, 2)
    assert.equal(summarizeTrades(split.suspects).totalPnlUsd, 130)
    assert.equal(split.unmeasured.length, 2)
    assert.equal(summarizeTrades(split.unmeasured).totalPnlUsd, 8.31)
    assert.deepEqual(split.unmeasuredChains, ["BSC", "ETH"])
  })

  it("counts a failed trade at −costUsd in the official bucket", () => {
    // Stuck-loss accounting (2026-12-20, Matt's word): CCC papered
    // +$0.80 but its exit had no route — in a real flip the whole
    // $10 stake is lost, so official tallies it at −$10 / −100%.
    const split = splitRecord(all)
    const counted = split.official.find((t) => t.symbol === "CCC")
    assert.ok(counted)
    assert.equal(counted.pnlUsd, -10)
    assert.equal(counted.pnlPct, -100)
    assert.equal(counted.flipReal, false)
    const summary = summarizeTrades(split.official)
    assert.equal(summary.wins, 2)
    assert.equal(summary.losses, 1)
    // The noExit bucket keeps the same trade at its raw paper figures.
    assert.equal(split.noExit[0].pnlUsd, 0.8)
  })

  it("reconciles: the partition buckets cover every trade exactly once", () => {
    const split = splitRecord(all)
    // noExit is a subset view of official (same trades, raw figures),
    // not a partition bucket of its own.
    assert.ok(split.noExit.every((t) => split.official.some((o) => o.coinId === t.coinId)))
    const buckets = [split.official, split.suspects, split.unmeasured]
    assert.equal(buckets.reduce((n, bucket) => n + bucket.length, 0), all.length)
    // P&L reconciles up to the stuck-loss adjustment: the failed
    // trade's paper P&L (+0.8) plus its full stake (10) come out.
    const bucketPnl = buckets.reduce((sum, bucket) => sum + summarizeTrades(bucket).totalPnlUsd, 0)
    const pooled = summarizeTrades(all).totalPnlUsd
    assert.equal(Math.round(bucketPnl * 100) / 100, Math.round((pooled - 10.8) * 100) / 100)
    // No trade appears in two partition buckets.
    const seen = new Set<string>()
    for (const bucket of buckets) for (const t of bucket) {
      assert.equal(seen.has(t.coinId), false)
      seen.add(t.coinId)
    }
  })

  it("keeps the official ride line Solana-only and folds EVM riders into unmeasured", () => {
    const split = splitRecord(all)
    const officialRide = rideLaneSummary(split.official)
    // The Solana NO EXIT rider is held out of the official ride line too,
    // matching the runner's exit-verified ride lane.
    assert.equal(officialRide.count, 1)
    assert.equal(officialRide.totalPnlUsd, 0.9)
    assert.equal(officialRide.flatLineUsd, 0.8)
    assert.equal(officialRide.bestPeakPct, 30)
    const unmeasuredRide = rideLaneSummary(split.unmeasured)
    assert.equal(unmeasuredRide.count, 1)
    assert.equal(unmeasuredRide.totalPnlUsd, 7.51)
    assert.equal(unmeasuredRide.bestPeakPct, 94.53)
  })

  it("splits an all-Solana book exactly like the old pooled record", () => {
    const split = splitRecord([solTp, solRide, solNoExit, solSuspect])
    assert.equal(split.unmeasured.length, 0)
    assert.deepEqual(split.unmeasuredChains, [])
    assert.equal(split.official.length, 3)
    assert.equal(split.noExit.length, 1)
    assert.equal(split.suspects.length, 1)
  })

  it("holds a pending-verification Solana trade out of the official record until its check lands", () => {
    // Banked realized (2026-12-19): the runner flags a Solana trade
    // whose sell quote has not landed yet with verifyPending — it is
    // neither official nor NO EXIT, and the buckets still cover every
    // trade exactly once.
    const solPending = { ...trade({ coinId: "solana:EEE", symbol: "EEE", pnlUsd: 0.8, pnlPct: 8 }), verifyPending: true }
    const split = splitRecord([...all, solPending])
    assert.equal(split.pending.length, 1)
    assert.equal(split.pending[0].symbol, "EEE")
    assert.equal(summarizeTrades(split.pending).totalPnlUsd, 0.8)
    assert.equal(split.official.length, 3)
    assert.equal(summarizeTrades(split.official).totalPnlUsd, -8.3)
    const buckets = [split.official, split.pending, split.suspects, split.unmeasured]
    assert.equal(buckets.reduce((n, bucket) => n + bucket.length, 0), all.length + 1)
    const seen = new Set<string>()
    for (const bucket of buckets) for (const t of bucket) {
      assert.equal(seen.has(t.coinId), false)
      seen.add(t.coinId)
    }
  })

  it("counts measured-era EVM trades in the official record, legacy EVM stays unmeasured", () => {
    // EVM verification (2026-12-20): the runner measures the EVM
    // chains through Paraswap for trades closing at/after
    // 2026-12-21T02:01:00Z. A measured-era BSC NO EXIT trade joins
    // the official record at −costUsd like a Solana one; the same
    // trade closed before the era stays unmeasured.
    const era = "2026-12-21T03:00:00.000Z"
    const legacy = "2026-12-20T03:00:00.000Z"
    const bscNoExitEra = { ...trade({ coinId: "bsc:0x444", symbol: "ERAFAIL", costUsd: 10, pnlUsd: 0.8, pnlPct: 8, closedAt: era }), flipReal: false }
    const bscTpEra = trade({ coinId: "bsc:0x555", symbol: "ERAOK", costUsd: 10, pnlUsd: 0.8, pnlPct: 8, closedAt: era })
    const bscLegacy = trade({ coinId: "bsc:0x666", symbol: "LEGACY", costUsd: 10, pnlUsd: 7.51, pnlPct: 75.1, closedAt: legacy })
    const split = splitRecord([bscNoExitEra, bscTpEra, bscLegacy])
    assert.equal(split.official.length, 2)
    assert.equal(summarizeTrades(split.official).totalPnlUsd, -9.2) // −10 stuck stake + 0.8
    assert.equal(split.noExit.length, 1)
    assert.equal(split.noExit[0].symbol, "ERAFAIL")
    assert.equal(split.unmeasured.length, 1)
    assert.equal(split.unmeasured[0].symbol, "LEGACY")
    assert.deepEqual(split.unmeasuredChains, ["BSC"])
  })
})

describe("paper USDC sim sweepable", () => {
  it("offers the full realized profit when nothing has been swept", () => {
    assert.equal(paperSweepableUsd(12.01, 0), 12.01)
  })

  it("offers only the profit above what was already swept", () => {
    assert.equal(paperSweepableUsd(20, 7.5), 12.5)
  })

  it("offers nothing once the realized profit is fully swept", () => {
    assert.equal(paperSweepableUsd(12.01, 12.01), 0)
  })

  it("clamps to zero when a reset drops realized P&L below the swept total", () => {
    assert.equal(paperSweepableUsd(3.25, 12.01), 0)
    assert.equal(paperSweepableUsd(0, 12.01), 0)
  })

  it("offers nothing at zero or negative realized P&L", () => {
    assert.equal(paperSweepableUsd(0, 0), 0)
    assert.equal(paperSweepableUsd(-4.4, 0), 0)
  })

  it("rounds to cents and shrugs off non-finite inputs", () => {
    assert.equal(paperSweepableUsd(10.004, 0), 10)
    assert.equal(paperSweepableUsd(Number.NaN, 0), 0)
    assert.equal(paperSweepableUsd(12.01, Number.NaN), 12.01)
  })
})

describe("partial sweep amount clamp", () => {
  it("takes a partial amount exactly, leaving the rest sweepable", () => {
    assert.equal(clampSweepAmountUsd(10, 116.27), 10)
    assert.equal(clampSweepAmountUsd(0.01, 116.27), 0.01)
  })

  it("takes the full amount when it matches the sweepable total", () => {
    assert.equal(clampSweepAmountUsd(116.27, 116.27), 116.27)
  })

  it("clamps an amount above the sweepable total down to it", () => {
    assert.equal(clampSweepAmountUsd(500, 116.27), 116.27)
  })

  it("reads empty, zero, negative, and non-finite amounts as no sweep", () => {
    assert.equal(clampSweepAmountUsd(0, 116.27), 0)
    assert.equal(clampSweepAmountUsd(-5, 116.27), 0)
    assert.equal(clampSweepAmountUsd(Number.NaN, 116.27), 0)
    assert.equal(clampSweepAmountUsd(Number.POSITIVE_INFINITY, 116.27), 0)
  })

  it("reads any amount as no sweep when nothing is sweepable", () => {
    assert.equal(clampSweepAmountUsd(10, 0), 0)
    assert.equal(clampSweepAmountUsd(10, -3), 0)
    assert.equal(clampSweepAmountUsd(10, Number.NaN), 0)
  })

  it("rounds the swept amount to cents", () => {
    assert.equal(clampSweepAmountUsd(10.004, 116.27), 10)
    assert.equal(clampSweepAmountUsd(10.006, 116.27), 10.01)
  })
})

describe("sim-adjusted headline figures", () => {
  const book = { cash: 116.76, equity: 263.25, startingBalance: 100 }

  it("passes the book through unchanged when nothing has been swept", () => {
    assert.deepEqual(simAdjustedFigures(book, 0), {
      cash: 116.76,
      equity: 263.25,
      totalPnl: 163.25,
      sweptShown: 0,
    })
  })

  it("drops cash and equity by the swept amount and total P&L follows", () => {
    assert.deepEqual(simAdjustedFigures(book, 25), {
      cash: 91.76,
      equity: 238.25,
      totalPnl: 138.25,
      sweptShown: 25,
    })
  })

  it("keeps the tile identity: equity − cash (open positions value) never moves", () => {
    const fig = simAdjustedFigures(book, 25)
    assert.equal(Math.round((fig.equity - fig.cash) * 100) / 100, 146.49)
    assert.equal(fig.equity, Math.round((100 + fig.totalPnl) * 100) / 100)
  })

  it("clamps the shown sweep at the cash on hand so no tile goes negative", () => {
    const fig = simAdjustedFigures({ cash: 40, equity: 90, startingBalance: 100 }, 250)
    assert.equal(fig.sweptShown, 40)
    assert.equal(fig.cash, 0)
    assert.equal(fig.equity, 50)
    assert.equal(fig.totalPnl, -50)
  })

  it("treats a negative or non-finite swept total as no sweep", () => {
    for (const swept of [-5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const fig = simAdjustedFigures(book, swept)
      assert.equal(fig.sweptShown, 0)
      assert.equal(fig.cash, 116.76)
      assert.equal(fig.equity, 263.25)
      assert.equal(fig.totalPnl, 163.25)
    }
  })

  it("rounds the adjusted figures to cents", () => {
    const fig = simAdjustedFigures({ cash: 50.07, equity: 80.13, startingBalance: 100 }, 10.02)
    assert.equal(fig.sweptShown, 10.02)
    assert.equal(fig.cash, 40.05)
    assert.equal(fig.equity, 70.11)
    assert.equal(fig.totalPnl, -29.89)
  })
})

describe("SOL equivalent of a dollar figure", () => {
  it("converts at the given SOL price", () => {
    assert.equal(solEquivalent(118.46, 59.23), 2)
    assert.equal(solEquivalent(59.23, 59.23), 1)
    assert.equal(solEquivalent(0, 59.23), 0)
  })

  it("tracks the price: the same dollars read as more SOL when SOL falls", () => {
    const atHigh = solEquivalent(310.15, 62)
    const atLow = solEquivalent(310.15, 31)
    assert.ok(atHigh !== null && atLow !== null && atLow > atHigh)
  })

  it("reads as null with no usable SOL price", () => {
    assert.equal(solEquivalent(310.15, 0), null)
    assert.equal(solEquivalent(310.15, -59.23), null)
    assert.equal(solEquivalent(310.15, Number.NaN), null)
    assert.equal(solEquivalent(310.15, Number.POSITIVE_INFINITY), null)
    assert.equal(solEquivalent(Number.NaN, 59.23), null)
  })
})
