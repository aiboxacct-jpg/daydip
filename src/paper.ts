import { DEFAULT_SETTINGS } from "./defaults.ts"
import type { OrderRouter } from "./exchange/router.ts"
import { roundMoney, splitBudget } from "./money.ts"
import { isSuspectPrint } from "./scorecard.ts"
import { rankWatchlist } from "./rank.ts"
import { tradingDayKey } from "./tradingDay.ts"
import type { AppState, ClosedTrade, DailyCloseTotals, EntryScreen, ExitReason, MarketSnapshot, Position, RankedCoin, RunResult } from "./types.ts"

export function freshState(now: Date, settings = DEFAULT_SETTINGS): AppState {
  const cash = settings.startingBalance
  return {
    version: 1,
    zone: "America/Los_Angeles",
    settings: { ...settings },
    cash,
    quarantinedUsd: 0,
    baseline: cash,
    positions: [],
    trades: [],
    equity: [{ t: now.toISOString(), equity: roundMoney(cash), cash: roundMoney(cash) }],
    lastRunTradingDay: null,
    lastRunAt: null,
    createdAt: now.toISOString(),
    lastRanked: [],
    lastSource: null,
    lastQuoteAt: null,
    lastStale: false,
    lastWarning: null,
    newListingDay: null,
    newListingBoughtIds: [],
    seenListingIds: [],
    bookVersion: 9,
  }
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

export function markedEquity(state: AppState): number {
  const open = state.positions.reduce((sum, position) => sum + position.qty * position.lastPrice, 0)
  return state.cash + open
}

export function buyDaily(
  state: AppState,
  ranked: RankedCoin[],
  now: Date,
  id: () => string,
  router: OrderRouter,
): { state: AppState; result: RunResult } {
  const day = tradingDayKey(now, state.settings.dayStartHour, state.settings.dayStartMinute)
  if (state.lastRunTradingDay === day) {
    return { state, result: { ok: false, reason: "already_ran", bought: [], tradingDay: day } }
  }
  const picks = ranked.slice(0, state.settings.pickCount).filter((coin) => coin.price > 0)
  if (picks.length === 0) {
    return { state, result: { ok: false, reason: "no_picks", bought: [], tradingDay: day } }
  }
  const budget = Math.min(state.settings.dollarsPerDay, state.cash)
  if (!(budget >= 0.01)) {
    return { state, result: { ok: false, reason: "no_cash", bought: [], tradingDay: day } }
  }

  const spends = splitBudget(budget, picks.length)
  const bought: RunResult["bought"] = []
  const positions: Position[] = []
  let cash = state.cash
  for (let i = 0; i < picks.length; i++) {
    const pick = picks[i]
    const quoteUsd = spends[i] ?? 0
    if (quoteUsd < 0.01 || quoteUsd > cash + 0.001) continue
    let fill
    try {
      fill = router.quoteBuy({ coinId: pick.coinId, symbol: pick.symbol, quoteUsd, price: pick.price })
    } catch {
      continue
    }
    const spend = roundMoney(Math.min(fill.quoteUsd, cash))
    if (!(spend >= 0.01) || !(fill.quoteUsd > 0) || !(fill.qty > 0) || !(fill.price > 0)) continue
    const qty = fill.qty * (spend / fill.quoteUsd)
    cash = roundMoney(cash - spend)
    positions.push({
      id: id(),
      coinId: pick.coinId,
      symbol: pick.symbol,
      name: pick.name,
      qty,
      entryPrice: fill.price,
      costUsd: spend,
      openedAt: now.toISOString(),
      tradingDay: day,
      takeProfitPrice: fill.price * (1 + state.settings.takeProfitPct / 100),
      stopLossPrice: fill.price * (1 - state.settings.stopLossPct / 100),
      lastPrice: fill.price,
      source: "daily",
    })
    bought.push({ symbol: pick.symbol, coinId: pick.coinId, qty, price: fill.price, quoteUsd: spend })
  }

  if (bought.length === 0) {
    return { state, result: { ok: false, reason: "no_fills", bought: [], tradingDay: day } }
  }
  return {
    state: {
      ...state,
      cash,
      positions: [...state.positions, ...positions],
      lastRunTradingDay: day,
      lastRunAt: now.toISOString(),
    },
    result: { ok: true, reason: "filled", bought, tradingDay: day },
  }
}

export interface ListingBuy {
  coinId: string
  symbol: string
  name: string
  price: number
  chain?: string
  exchange?: string
  source?: "manual" | "new-listing-auto" | "probe-auto" | "rip-probe"
  /** Probe ladder (2026-12-23): the ladder step sizing this buy. Steps under the top step are probes — +4%/−4% lines, no rider conversion. */
  ladderStepUsd?: number
  /** Entry-screen logging (2026-12-27): the screen result that admitted this buy, stamped onto the position. Logging only. */
  entryScreen?: EntryScreen
}

// Probe ladder lines (Matt's word 2026-12-23): a probe must prove
// its exit route small — it flat-sells at +4% and stops at −4%, and
// never converts to a rider. Only the top step ($5 since Matt set
// the big buy to $5 on 2026-12-23) trades under the normal
// settings lines with rider conversion allowed.
const PROBE_TAKE_PROFIT_PCT = 4
const PROBE_STOP_LOSS_PCT = 4
const LADDER_TOP_STEP_USD = 5

export function isProbeStep(ladderStepUsd: number | undefined): boolean {
  return typeof ladderStepUsd === "number" && ladderStepUsd > 0 && ladderStepUsd < LADDER_TOP_STEP_USD
}

export function buyNewListing(
  state: AppState,
  coin: ListingBuy,
  quoteUsd: number,
  now: Date,
  id: () => string,
  router: OrderRouter,
): { state: AppState; bought: boolean; message: string } {
  if (!(coin.price > 0)) return { state, bought: false, message: `No price for ${coin.symbol}.` }
  if (state.positions.some((position) => position.coinId === coin.coinId)) {
    return { state, bought: false, message: `${coin.symbol} is already in the paper book.` }
  }
  if ((state.seenListingIds ?? []).includes(coin.coinId) && coin.source === "new-listing-auto") {
    return { state, bought: false, message: `${coin.symbol} was already bought.` }
  }
  const budget = roundMoney(Math.min(quoteUsd, state.cash))
  if (!(budget >= 0.01)) return { state, bought: false, message: "No cash left for a paper buy." }
  let fill
  try {
    fill = router.quoteBuy({ coinId: coin.coinId, symbol: coin.symbol, quoteUsd: budget, price: coin.price })
  } catch {
    return { state, bought: false, message: "The paper broker did not fill that buy." }
  }
  const spend = roundMoney(Math.min(fill.quoteUsd, state.cash))
  if (!(spend >= 0.01) || !(fill.qty > 0) || !(fill.price > 0)) {
    return { state, bought: false, message: "The paper broker did not fill that buy." }
  }
  const qty = fill.qty * (spend / fill.quoteUsd)
  const day = tradingDayKey(now, state.settings.dayStartHour, state.settings.dayStartMinute)
  const probe = isProbeStep(coin.ladderStepUsd)
  const position: Position = {
    id: id(),
    coinId: coin.coinId,
    symbol: coin.symbol,
    name: coin.name,
    qty,
    entryPrice: fill.price,
    costUsd: spend,
    openedAt: now.toISOString(),
    tradingDay: day,
    takeProfitPrice: fill.price * (1 + (probe ? PROBE_TAKE_PROFIT_PCT : state.settings.takeProfitPct) / 100),
    stopLossPrice: fill.price * (1 - (probe ? PROBE_STOP_LOSS_PCT : state.settings.stopLossPct) / 100),
    lastPrice: fill.price,
    source: coin.source ?? "manual",
    chain: coin.chain,
    exchange: coin.exchange,
    priceStale: false,
    ...(typeof coin.ladderStepUsd === "number" && coin.ladderStepUsd > 0
      ? { ladderStepUsd: coin.ladderStepUsd }
      : {}),
    ...(coin.entryScreen ? { entryScreen: coin.entryScreen } : {}),
  }
  return {
    state: {
      ...state,
      cash: roundMoney(state.cash - spend),
      positions: [...state.positions, position],
      seenListingIds: [...new Set([...(state.seenListingIds ?? []), coin.coinId])].slice(0, 2000),
    },
    bought: true,
    message: `Paper bought ${coin.symbol} for $${spend.toFixed(2)}.`,
  }
}

export function autoBuyNewListings(
  state: AppState,
  listings: ListingBuy[],
  now: Date,
  id: () => string,
  router: OrderRouter,
  // Entry guard: when the caller supplies an eligibility set, only coins
  // in it may be bought. The app builds that set from coins confirmed
  // with a real (nonzero) price on 2 feed reads (sticky for the session)
  // plus fresh-lane coins fast-tracked on first sighting, so a one-print
  // phantom pool never gets an entry. Callers that pass nothing keep the
  // old behavior.
  confirmedIds?: ReadonlySet<string>,
): { state: AppState; bought: string[] } {
  if (!state.settings.newListingAutoBuy) return { state, bought: [] }
  const day = tradingDayKey(now, state.settings.dayStartHour, state.settings.dayStartMinute)
  const already = state.newListingDay === day ? state.newListingBoughtIds : []
  // Holdings floor (Matt, 2026-12-16: "if our holdings show zero or
  // less then 10 listed we need to refill despite the 4 per hour rule
  // it needs to always have a min 10 holdings listed — or however many
  // we can take stake in"): the book always holds
  // newListingHoldingsTarget open positions — every open position
  // counts, auto or manual, exactly what My holdings shows. Below the
  // floor the auto-buyer refills on this tick until the floor is
  // reached, cash can no longer fund a full buy, or the feed runs out
  // of eligible candidates. The old gates are gone at Matt's word: no
  // net day cap and no rolling-hour pacing below the floor. The floor
  // is also the ceiling — at or above it, auto-buys do not fire.
  // newListingBoughtIds keeps recording gross buys per day for the
  // record; a listing can only ever be bought once (seenListingIds).
  const room = state.settings.newListingHoldingsTarget - state.positions.length
  if (room <= 0) return { state: { ...state, newListingDay: day, newListingBoughtIds: already }, bought: [] }
  let next = state
  const bought: string[] = []
  const added: string[] = []
  const seen = new Set([...already, ...(state.seenListingIds ?? [])])
  for (const coin of listings) {
    if (bought.length >= room) break
    // Cash reserve (2026-12-17, Matt's word): never let a buy take
    // cash below the reserve — with the reserve at $20 the book stops
    // buying at $30 cash (one $10 buy would land exactly on $20) and
    // waits for a sell, instead of draining to zero under the floor.
    // A reserve of 0 reduces this to the old "can fund a full buy"
    // check (cash - buy < 0).
    if (next.cash - next.settings.newListingBuyUsd < (next.settings.newListingMinCashReserveUsd ?? 0)) break
    if (confirmedIds && !confirmedIds.has(coin.coinId)) continue
    // Chain gate (2026-12-17, Matt's word): the auto-buyer only buys
    // chains the real flip can trade — SOL only for now. A coin on any
    // other chain is skipped however well it passes the filters; an
    // empty list lifts the restriction. The network is the coinId
    // prefix before ":". Manual buys never pass through here.
    const autoBuyChains = state.settings.newListingAutoBuyChains
    if (autoBuyChains && autoBuyChains.length > 0 && !autoBuyChains.includes(coin.coinId.split(":")[0])) continue
    if (seen.has(coin.coinId)) continue
    const result = buyNewListing(next, { ...coin, source: "new-listing-auto" }, next.settings.newListingBuyUsd, now, id, router)
    if (!result.bought) {
      if (result.message.startsWith("No cash")) break
      continue
    }
    next = result.state
    seen.add(coin.coinId)
    added.push(coin.coinId)
    bought.push(coin.symbol)
  }
  return {
    state: { ...next, newListingDay: day, newListingBoughtIds: [...already, ...added] },
    bought,
  }
}

/**
 * Bump the per-day close totals for one counted close (Matt's word
 * 2026-12-24: per-day breakdown, midnight to midnight Pacific). The
 * day key is the Pacific calendar date — tradingDayKey at 00:00.
 * Pruned to the newest 120 days, matching normalize's load cap.
 */
function bumpDailyLedger(
  prev: AppState["dailyLedger"],
  now: Date,
  pnl: number,
): Record<string, DailyCloseTotals> {
  const key = tradingDayKey(now, 0, 0)
  const ledger: Record<string, DailyCloseTotals> = { ...(prev ?? {}) }
  const cur = ledger[key] ?? { wins: 0, losses: 0, closes: 0, winsUsd: 0, lossesUsd: 0, realizedUsd: 0 }
  ledger[key] = {
    wins: cur.wins + (pnl > 0 ? 1 : 0),
    losses: cur.losses + (pnl < 0 ? 1 : 0),
    closes: cur.closes + 1,
    winsUsd: roundMoney(cur.winsUsd + (pnl > 0 ? pnl : 0)),
    lossesUsd: roundMoney(cur.lossesUsd + (pnl < 0 ? -pnl : 0)),
    realizedUsd: roundMoney(cur.realizedUsd + pnl),
  }
  const keys = Object.keys(ledger).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete ledger[k]
  return ledger
}

function closePosition(
  state: AppState,
  position: Position,
  exitPrice: number,
  reason: ExitReason,
  now: Date,
  id: () => string,
  router: OrderRouter,
): AppState {
  const sold = router.quoteSell({
    coinId: position.coinId,
    symbol: position.symbol,
    qty: position.qty,
    price: exitPrice,
  })
  let proceeds = roundMoney(sold.proceedsUsd)
  let pnl = roundMoney(proceeds - position.costUsd)
  const trade: ClosedTrade = {
    id: id(),
    coinId: position.coinId,
    symbol: position.symbol,
    name: position.name,
    qty: position.qty,
    entryPrice: position.entryPrice,
    exitPrice: sold.price,
    costUsd: position.costUsd,
    proceedsUsd: proceeds,
    pnlUsd: pnl,
    pnlPct: position.costUsd ? (pnl / position.costUsd) * 100 : 0,
    openedAt: position.openedAt,
    closedAt: now.toISOString(),
    reason,
    source: position.source,
    // Probe ladder: the step rides onto the trade so the runner's
    // ladder pass can advance / reset / ban the coin on this close.
    ...(typeof position.ladderStepUsd === "number" ? { ladderStepUsd: position.ladderStepUsd } : {}),
    // Entry-screen logging (2026-12-27): the position's entry screen
    // record rides onto the trade so per-coin history keeps it.
    ...(position.entryScreen ? { entryScreen: position.entryScreen } : {}),
    // Ride lane: a position that rode past its take-profit line flags
    // its closing trade, with the peak gain it reached, so the record
    // separates riders from line exits. Manual sells of a rider carry
    // the flags too — the position's stored peak is current as of the
    // last tick.
    ...(position.riding
      ? {
          ride: true,
          peakPct: Math.round((((position.peakPrice ?? position.entryPrice) / position.entryPrice) - 1) * 10000) / 100,
        }
      : {}),
  }
  // Quarantine: a suspect print's P&L never lands in spendable cash. The
  // trade stays in the ledger (flagged on the Scorecard); only its money
  // is parked in quarantinedUsd, so headline cash/equity/P&L stay real.
  // The suspect judgment runs on the GROSS print, before any fee: the
  // fee below is not a market move and never moves a print across the
  // quarantine bounds.
  const suspect = isSuspectPrint(trade)
  // Simulated live-trading fee (2026-12-25, Matt's word): a flat
  // tradeFeeUsd comes off a TOP-STEP close's proceeds and P&L here at
  // the single close choke point, before cash, the lifetime counters,
  // the daily ledger, sweep eligibility and ladder step judging see
  // the figure — the whole record nets the way a live round trip
  // would. One fee per round trip, charged once at the close (a rider
  // pays once, at its close, not per leg). Probes pay nothing: any
  // step under the top step is a probe (isProbeStep), including $0.10
  // fallback probes, whose ladderStepUsd stays under the top step.
  // Suspect prints are exempt — quarantined untouched, as before.
  // Corpse flips need no special handling: the exit-verify deduction
  // is (trade pnl + stake), so a fee inside pnl washes out of the
  // reversal and a corpse still lands at exactly −stake. pnlPct
  // deliberately stays the gross price move — it is the suspect-print
  // yardstick, not a money figure.
  const feeUsd =
    !suspect && typeof position.ladderStepUsd === "number" && !isProbeStep(position.ladderStepUsd)
      ? roundMoney(state.settings.tradeFeeUsd ?? 0)
      : 0
  if (feeUsd > 0) {
    proceeds = roundMoney(proceeds - feeUsd)
    pnl = roundMoney(pnl - feeUsd)
    trade.proceedsUsd = proceeds
    trade.pnlUsd = pnl
  }
  const life = lifetimeBase(state)
  return {
    ...state,
    cash: roundMoney(state.cash + proceeds - (suspect ? pnl : 0)),
    quarantinedUsd: roundMoney((state.quarantinedUsd ?? 0) + (suspect ? pnl : 0)),
    lifetimeRealizedPnl: roundMoney(life.realized + (suspect ? 0 : pnl)),
    lifetimeWins: life.wins + (!suspect && pnl > 0 ? 1 : 0),
    lifetimeLosses: life.losses + (!suspect && pnl < 0 ? 1 : 0),
    lifetimeCloses: life.closes + (suspect ? 0 : 1),
    lifetimeWinsUsd: roundMoney(life.winsUsd + (!suspect && pnl > 0 ? pnl : 0)),
    lifetimeLossesUsd: roundMoney(life.lossesUsd + (!suspect && pnl < 0 ? -pnl : 0)),
    dailyLedger: suspect ? state.dailyLedger : bumpDailyLedger(state.dailyLedger, now, pnl),
    positions: state.positions.filter((item) => item.id !== position.id),
    trades: [trade, ...state.trades].slice(0, 500),
  }
}

/**
 * The lifetime counters' current values: the stored counters when the
 * book carries them, otherwise a one-time seed summed from the trades
 * still visible (books saved before the counters existed). state.trades
 * at close time is the history BEFORE the closing trade, so the seed
 * plus this close is exact for books that never passed the 500 cap;
 * the runner's lifetime-seed intent repairs books that already did.
 */
function lifetimeBase(state: AppState): {
  realized: number
  wins: number
  losses: number
  closes: number
  winsUsd: number
  lossesUsd: number
} {
  if (typeof state.lifetimeRealizedPnl === "number") {
    return {
      realized: state.lifetimeRealizedPnl,
      wins: state.lifetimeWins ?? 0,
      losses: state.lifetimeLosses ?? 0,
      closes: state.lifetimeCloses ?? 0,
      winsUsd: state.lifetimeWinsUsd ?? 0,
      lossesUsd: state.lifetimeLossesUsd ?? 0,
    }
  }
  const counted = state.trades.filter((t) => !isSuspectPrint(t))
  return {
    realized: roundMoney(counted.reduce((sum, t) => sum + t.pnlUsd, 0)),
    wins: counted.filter((t) => t.pnlUsd > 0).length,
    losses: counted.filter((t) => t.pnlUsd < 0).length,
    closes: counted.length,
    winsUsd: roundMoney(counted.filter((t) => t.pnlUsd > 0).reduce((sum, t) => sum + t.pnlUsd, 0)),
    lossesUsd: roundMoney(counted.filter((t) => t.pnlUsd < 0).reduce((sum, t) => sum - t.pnlUsd, 0)),
  }
}

export function sellPosition(
  state: AppState,
  positionId: string,
  now: Date,
  id: () => string,
  router: OrderRouter,
  // The manual sell intent takes the default. The runner's exit
  // watchdog (2026-12-20, restored 2026-12-22) passes
  // "exit_watchdog" so its early exits book under their own reason
  // through this same sell path.
  reason: ExitReason = "manual",
): { state: AppState; sold: boolean; message: string } {
  const position = state.positions.find((item) => item.id === positionId)
  if (!position) return { state, sold: false, message: "That pick is already closed." }
  if (!(position.lastPrice > 0)) return { state, sold: false, message: `No price to sell ${position.symbol}.` }
  return {
    state: closePosition(state, position, position.lastPrice, reason, now, id, router),
    sold: true,
    message: `Paper sold ${position.symbol}.`,
  }
}

export function noteListingMarks(state: AppState, freshIds: ReadonlySet<string>): AppState {
  return {
    ...state,
    positions: state.positions.map((position) => {
      if (position.source !== "manual" && position.source !== "new-listing-auto" && position.source !== "probe-auto" && position.source !== "rip-probe") {
        return position.priceStale ? { ...position, priceStale: false } : position
      }
      const stale = !freshIds.has(position.coinId)
      return position.priceStale === stale ? position : { ...position, priceStale: stale }
    }),
  }
}

// Ride lane (Matt's word, 2026-12-16: "if it seems there is total
// momentum let the token go and you pick a reasonable sell price").
// When a take-profit would fire, a position whose last two marks both
// rose and which sits at its highest mark since entry does not sell —
// it converts to a rider and runs behind a trailing line: the higher
// of 95% of its peak and +4% over entry, so a rider can never give back
// the whole win. The ride ends on that line (booked at the line), or at
// market once the ride is 2 hours old. The −4% stop no longer applies
// once riding; the +4% floor supersedes it.
// Trail tightened 90% → 95% of peak at Matt's word, 2026-12-22.
// Hard bank (Matt's word 2026-12-23, the FLAPPYBIRD lesson): a rider
// whose peak reaches this multiple of its entry banks at market on
// the spot instead of trailing on. FLAPPYBIRD peaked +110.91% on the
// feed while its pool died under a green chart; the trail line never
// triggered because the price never dipped. Banking the double
// shrinks the window a rider spends exposed past +100%.
const RIDE_HARD_BANK_FACTOR = 2
const RIDE_TRAIL_FACTOR = 0.95
const RIDE_FLOOR_FACTOR = 1.04
const RIDE_TIME_CAP_MS = 2 * 3_600_000
// Max hold (Matt, 2026-12-17): a non-rider position still open 4
// hours after entry sells at market. Wired at 12h that morning after
// the era record showed prices that park between the stop and target
// lines have no exit at all; Matt shortened it to 4h the same evening
// when the fresh book parked again (9 of 10 holdings past 4h, 6 past
// 8h) — turnover feeds the auto-buyer fresh slots. Like the rider cap
// this is a clock, not a print: no spike guard, books at market.
const MAX_HOLD_MS = 4 * 3_600_000

export function applyRiskExits(
  state: AppState,
  prices: Map<string, number>,
  now: Date,
  id: () => string,
  router: OrderRouter,
): AppState {
  let next = state
  // Spike guard: an exit only fills when the price holds past its line for
  // 2 consecutive ticks. One-tick prints from thin pools (a momentary
  // +100,000% spike, or a gap to $0) no longer book fantasy fills in
  // either direction; real moves survive two ticks easily.
  // Probe exception (Matt's word 2026-12-23 7:59 PM PT: "Speed up
  // probe exits to 1 tick"): probe-ladder positions (steps under the
  // top step) confirm on ONE tick — pools die in ~3 minutes, so a
  // probe's protection is getting out inside the first window, and
  // the exit check still judges the close (a fake print whose sell
  // quote is dead lands as a corpse, never a counted win). The top
  // step keeps the 2-tick guard.
  // Fill-at-line (Matt's word, 2026-12-15): once the guard confirms, a
  // take-profit books at exactly the take-profit price and a stop-loss
  // at exactly the stop price — never at the (possibly far-gapped)
  // confirming print. The record then matches the stated +8%/−4%
  // strategy instead of gap luck in either direction. End-of-day sells
  // have no line and still book at the market price.
  // Per-position tick state: the guard counters plus the ride lane's
  // marks trail, running peak, and conversion state. Marks seed from
  // the stored trail, or from lastPrice (the previous mark) on books
  // that predate the trail; the peak seeds the same way, so the live
  // book carries over untouched.
  interface TickState {
    tp: number
    sl: number
    eod: number
    ride: number
    marks: number[]
    peak: number
    riding: boolean
    rideStartedAt?: string
  }
  const counters = new Map<string, TickState>()
  const baseCounter = (position: Position): TickState => ({
    tp: position.tpTicks ?? 0,
    sl: position.slTicks ?? 0,
    eod: position.eodTicks ?? 0,
    ride: position.rideTicks ?? 0,
    marks: position.recentMarks ?? [position.lastPrice],
    peak: position.peakPrice ?? Math.max(position.entryPrice, position.lastPrice),
    riding: position.riding === true,
    rideStartedAt: position.rideStartedAt,
  })
  for (const position of state.positions) {
    const price = prices.get(position.coinId)
    if (!(price && price > 0)) {
      counters.set(position.id, baseCounter(position))
      continue
    }
    const current = next.positions.find((item) => item.id === position.id)
    if (!current) continue
    const base = baseCounter(current)
    const marks = [...base.marks, price].slice(-3)
    const peak = Math.max(base.peak, price)
    if (current.riding) {
      // Rider exits, behind the same 2-tick spike guard: the trailing
      // line is the higher of 95% of the peak and the +4% floor, and a
      // confirmed cross books at the line. The 2-hour cap is a clock,
      // not a print, so it needs no guard — it books at market through
      // the engine's at-market reason ("end_of_day") and fires even
      // while a line cross is still arming.
      const exitLine = Math.max(peak * RIDE_TRAIL_FACTOR, current.entryPrice * RIDE_FLOOR_FACTOR)
      const ride = price <= exitLine ? base.ride + 1 : 0
      // Hard bank first: the peak is a persisted level, not a print,
      // so no extra confirmation ticks — and the close books at the
      // current market price, so a peak set by a one-tick wick banks
      // only what the market still shows, never the wick itself.
      const hardBank = peak >= current.entryPrice * RIDE_HARD_BANK_FACTOR
      const capReached =
        base.rideStartedAt != null && now.getTime() - Date.parse(base.rideStartedAt) >= RIDE_TIME_CAP_MS
      if (hardBank) {
        next = closePosition(next, { ...current, peakPrice: peak }, price, "take_profit", now, id, router)
      } else if (ride >= 2) {
        next = closePosition(next, { ...current, peakPrice: peak }, exitLine, "take_profit", now, id, router)
      } else if (capReached) {
        next = closePosition(next, { ...current, peakPrice: peak }, price, "end_of_day", now, id, router)
      } else {
        counters.set(current.id, { ...base, tp: 0, sl: 0, ride, marks, peak })
      }
      continue
    }
    const confirmTicks = isProbeStep(current.ladderStepUsd) ? 1 : 2
    if (price <= current.stopLossPrice) {
      const sl = base.sl + 1
      if (sl >= confirmTicks) {
        next = closePosition(next, current, current.stopLossPrice, "stop_loss", now, id, router)
      } else {
        counters.set(current.id, { ...base, tp: 0, sl, marks, peak })
      }
    } else if (price >= current.takeProfitPrice) {
      const tp = base.tp + 1
      if (tp >= confirmTicks) {
        // Ride conversion: momentum means the last two tick-to-tick
        // moves both rose strictly and this mark is the highest since
        // entry (base.peak excludes the current mark). Anything less
        // sells at the line exactly as before. Probe-ladder positions
        // (steps under the top step) never convert — a probe always flat-sells
        // at its line (Matt's word 2026-12-23).
        const rising = marks.length >= 3 && marks[2] > marks[1] && marks[1] > marks[0]
        if (!isProbeStep(current.ladderStepUsd) && rising && price >= base.peak) {
          counters.set(current.id, {
            ...base,
            tp: 0,
            sl: 0,
            ride: 0,
            marks,
            peak,
            riding: true,
            rideStartedAt: now.toISOString(),
          })
        } else {
          next = closePosition(next, current, current.takeProfitPrice, "take_profit", now, id, router)
        }
      } else {
        counters.set(current.id, { ...base, tp, sl: 0, marks, peak })
      }
    } else {
      counters.set(current.id, { ...base, tp: 0, sl: 0, marks, peak })
    }
  }

  // Max-hold pass: any non-rider position at or past the 4h cap
  // sells at market, whatever its price did or didn't do. Riders are
  // exempt — they answer to the ride exits (trail / floor / 2h cap) —
  // including one converted this very tick, whose stored flag the
  // final pass below has not applied yet.
  for (const position of [...next.positions]) {
    if (position.riding || counters.get(position.id)?.riding) continue
    if (now.getTime() - Date.parse(position.openedAt) < MAX_HOLD_MS) continue
    const price = prices.get(position.coinId) ?? position.lastPrice
    if (!(price > 0)) continue
    try {
      next = closePosition(next, position, price, "max_hold", now, id, router)
    } catch {
      continue
    }
  }

  if (next.settings.endOfDaySell) {
    const day = tradingDayKey(now, next.settings.dayStartHour, next.settings.dayStartMinute)
    for (const position of [...next.positions]) {
      if (position.source === "manual" || position.source === "new-listing-auto" || position.source === "probe-auto" || position.source === "rip-probe") continue
      if (position.tradingDay === day) continue
      // A rider answers to the ride exits (trail / floor / time cap),
      // not the day rollover — including one converted this very tick,
      // whose stored flag the final pass below has not applied yet.
      if (position.riding || counters.get(position.id)?.riding) continue
      const price = prices.get(position.coinId) ?? position.lastPrice
      if (!(price > 0)) continue
      // Same spike guard as the other exits: the rollover sell needs the
      // position to still be a leftover on 2 consecutive ticks, so a
      // one-tick print at the day boundary can't set the fill price.
      const counter = counters.get(position.id) ?? baseCounter(position)
      if (counter.eod < 1) {
        counters.set(position.id, { ...counter, eod: counter.eod + 1 })
        continue
      }
      try {
        next = closePosition(next, position, price, "end_of_day", now, id, router)
      } catch {
        continue
      }
    }
  }

  return {
    ...next,
    positions: next.positions.map((position) => {
      const price = prices.get(position.coinId)
      const counter = counters.get(position.id)
      const withCounter = counter
        ? {
            ...position,
            tpTicks: counter.tp,
            slTicks: counter.sl,
            eodTicks: counter.eod,
            rideTicks: counter.ride,
            recentMarks: counter.marks,
            peakPrice: counter.peak,
            riding: counter.riding,
            rideStartedAt: counter.rideStartedAt,
          }
        : position
      return price && price > 0 ? { ...withCounter, lastPrice: price } : withCounter
    }),
  }
}

export function withEquity(state: AppState, now: Date): AppState {
  const equity = roundMoney(markedEquity(state))
  const cash = roundMoney(state.cash)
  const point = { t: now.toISOString(), equity, cash }
  const prev = state.equity[state.equity.length - 1]
  if (prev && Math.abs(prev.equity - equity) < 0.009 && Math.abs(prev.cash - cash) < 0.009) {
    const age = now.getTime() - Date.parse(prev.t)
    if (age < 60_000) return state
  }
  const equityCurve = [...state.equity, point]
  const trimmed = equityCurve.length <= 1500 ? equityCurve : [equityCurve[0], ...equityCurve.slice(-1499)]
  return { ...state, equity: trimmed }
}

export interface TickInput {
  forceRun?: boolean
  id: () => string
}

export function runTradingTick(
  state: AppState,
  snapshot: MarketSnapshot,
  now: Date,
  router: OrderRouter,
  input: TickInput,
): { state: AppState; run: RunResult | null } {
  const prices = new Map(snapshot.coins.map((coin) => [coin.coinId, coin.price]))
  let next = applyRiskExits(state, prices, now, input.id, router)
  const ranked = rankWatchlist(snapshot.coins, next.settings.watchlistSize)
  let run: RunResult | null = null
  if (input.forceRun || next.settings.autoRun) {
    const bought = buyDaily(next, ranked, now, input.id, router)
    next = bought.state
    run = bought.result
  }
  next = {
    ...next,
    lastRanked: ranked,
    lastSource: snapshot.source,
    lastQuoteAt: snapshot.fetchedAt,
    lastStale: snapshot.stale,
    lastWarning: snapshot.warning ?? null,
  }
  next = withEquity(next, now)
  return { state: next, run }
}

export function describeRun(result: RunResult): string {
  if (result.reason === "filled") {
    const spent = roundMoney(result.bought.reduce((sum, lot) => sum + lot.quoteUsd, 0))
    const names = result.bought.map((lot) => lot.symbol).join(", ")
    return `Bought ${result.bought.length} for $${spent.toFixed(2)}: ${names}.`
  }
  if (result.reason === "already_ran") return `Today's picks already ran for ${result.tradingDay}.`
  if (result.reason === "no_cash") return "No cash left for today's picks."
  if (result.reason === "no_picks") return "No ranked coins to buy yet."
  return "The paper broker did not fill any orders."
}
