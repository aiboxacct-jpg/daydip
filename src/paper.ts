import { DEFAULT_SETTINGS } from "./defaults.ts"
import type { OrderRouter } from "./exchange/router.ts"
import { roundMoney, splitBudget } from "./money.ts"
import { isSuspectPrint } from "./scorecard.ts"
import { rankWatchlist } from "./rank.ts"
import { tradingDayKey } from "./tradingDay.ts"
import type { AppState, ClosedTrade, ExitReason, MarketSnapshot, Position, RankedCoin, RunResult } from "./types.ts"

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
  source?: "manual" | "new-listing-auto"
  /**
   * Entry-stamp inputs (2026-12-20): the listing's market state at
   * buy time, when the caller has it. buyNewListing copies what is
   * usable onto the position as entryLiquidityUsd /
   * entryVolume24hUsd / entryAgeMinutes. Callers without listing
   * data leave them off and the position simply carries no stamp.
   */
  liquidityUsd?: number
  volume24hUsd?: number
  listedAt?: string
}

/**
 * Build the entry stamp for a listing buy. Only values that are
 * actually known are stamped — a missing or unusable field stays
 * absent rather than becoming a fabricated number. Age is derived
 * from the listing's listedAt against the buy time; a listedAt in
 * the future (feed clock skew) yields no age stamp.
 */
function entryStamp(coin: ListingBuy, now: Date): Pick<Position, "entryLiquidityUsd" | "entryVolume24hUsd" | "entryAgeMinutes"> {
  const stamp: Pick<Position, "entryLiquidityUsd" | "entryVolume24hUsd" | "entryAgeMinutes"> = {}
  if (typeof coin.liquidityUsd === "number" && Number.isFinite(coin.liquidityUsd) && coin.liquidityUsd >= 0) {
    stamp.entryLiquidityUsd = coin.liquidityUsd
  }
  if (typeof coin.volume24hUsd === "number" && Number.isFinite(coin.volume24hUsd) && coin.volume24hUsd >= 0) {
    stamp.entryVolume24hUsd = coin.volume24hUsd
  }
  if (typeof coin.listedAt === "string" && coin.listedAt !== "") {
    const listed = Date.parse(coin.listedAt)
    if (Number.isFinite(listed)) {
      const ageMinutes = (now.getTime() - listed) / 60_000
      if (ageMinutes >= 0) stamp.entryAgeMinutes = Math.round(ageMinutes * 10) / 10
    }
  }
  return stamp
}

/**
 * Re-buy eligibility (2026-12-21, Matt's word): a coin may be bought
 * a second time — exactly once — when ALL of these hold:
 *  - the setting is on;
 *  - the coin has exactly ONE prior closed trade in this book (so a
 *    re-buy that already happened and closed bars a third buy);
 *  - that trade was a winner (pnlUsd > 0) whose exit was VERIFIED
 *    real — the runner stamped flipVerified true on the stored trade.
 *    A NO EXIT winner (flipVerified false) or an unmeasured winner
 *    (no stamp) never qualifies;
 *  - the cooldown since that close has passed.
 * The candidate still passes the lane filters and the runner's entry
 * screen before the buy, exactly like a first buy.
 */
export function rebuyEligible(state: AppState, coinId: string, now: Date): boolean {
  if (!state.settings.newListingRebuyVerifiedWinners) return false
  const prior = state.trades.filter((trade) => trade.coinId === coinId)
  if (prior.length !== 1) return false
  const trade = prior[0]
  if (!(trade.pnlUsd > 0)) return false
  if (trade.flipVerified !== true) return false
  const closedAt = Date.parse(trade.closedAt)
  if (!Number.isFinite(closedAt)) return false
  const cooldownMs = (state.settings.newListingRebuyCooldownMinutes ?? 30) * 60_000
  return now.getTime() - closedAt >= cooldownMs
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
  const isRebuy = (state.seenListingIds ?? []).includes(coin.coinId)
  if (isRebuy && coin.source === "new-listing-auto" && !rebuyEligible(state, coin.coinId, now)) {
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
    takeProfitPrice: fill.price * (1 + state.settings.takeProfitPct / 100),
    stopLossPrice: fill.price * (1 - state.settings.stopLossPct / 100),
    lastPrice: fill.price,
    source: coin.source ?? "manual",
    chain: coin.chain,
    exchange: coin.exchange,
    priceStale: false,
    ...entryStamp(coin, now),
    ...(isRebuy && coin.source === "new-listing-auto" ? { rebuy: true } : {}),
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
    if (confirmedIds && !confirmedIds.has(coin.coinId)) continue
    // Chain gate (2026-12-17, Matt's word): the auto-buyer only buys
    // chains the real flip can trade — SOL only for now. A coin on any
    // other chain is skipped however well it passes the filters; an
    // empty list lifts the restriction. The network is the coinId
    // prefix before ":". Manual buys never pass through here.
    const autoBuyChains = state.settings.newListingAutoBuyChains
    if (autoBuyChains && autoBuyChains.length > 0 && !autoBuyChains.includes(coin.coinId.split(":")[0])) continue
    if (seen.has(coin.coinId) && !rebuyEligible(next, coin.coinId, now)) continue
    // Stake for this candidate: the one re-buy of a verified winner
    // stakes newListingRebuyBuyUsd (2026-12-21, Matt's word: $15 on
    // the live book); a first buy stakes newListingBuyUsd.
    const stake = seen.has(coin.coinId)
      ? (next.settings.newListingRebuyBuyUsd ?? next.settings.newListingBuyUsd)
      : next.settings.newListingBuyUsd
    // Cash reserve (2026-12-17, Matt's word): never let a buy take
    // cash below the reserve — with the reserve at $20 the book stops
    // buying at $30 cash (one $10 buy would land exactly on $20) and
    // waits for a sell, instead of draining to zero under the floor.
    // A reserve of 0 reduces this to the old "can fund a full buy"
    // check (cash - buy < 0). Checked per candidate with that
    // candidate's stake, and as a skip rather than a break, so an
    // unaffordable $15 re-buy never blocks an affordable $10 first
    // buy later in the same list.
    if (next.cash - stake < (next.settings.newListingMinCashReserveUsd ?? 0)) continue
    const result = buyNewListing(next, { ...coin, source: "new-listing-auto" }, stake, now, id, router)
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
  const proceeds = roundMoney(sold.proceedsUsd)
  const pnl = roundMoney(proceeds - position.costUsd)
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
    // Entry stamps ride onto the closing trade so the floor-decision
    // dataset survives the close (positions leave the book at sell).
    ...(position.entryLiquidityUsd !== undefined ? { entryLiquidityUsd: position.entryLiquidityUsd } : {}),
    ...(position.entryVolume24hUsd !== undefined ? { entryVolume24hUsd: position.entryVolume24hUsd } : {}),
    ...(position.entryAgeMinutes !== undefined ? { entryAgeMinutes: position.entryAgeMinutes } : {}),
    ...(position.rebuy ? { rebuy: true } : {}),
  }
  // Quarantine: a suspect print's P&L never lands in spendable cash. The
  // trade stays in the ledger (flagged on the Scorecard); only its money
  // is parked in quarantinedUsd, so headline cash/equity/P&L stay real.
  const suspect = isSuspectPrint(trade)
  return {
    ...state,
    cash: roundMoney(state.cash + proceeds - (suspect ? pnl : 0)),
    quarantinedUsd: roundMoney((state.quarantinedUsd ?? 0) + (suspect ? pnl : 0)),
    positions: state.positions.filter((item) => item.id !== position.id),
    trades: [trade, ...state.trades].slice(0, 500),
  }
}

export function sellPosition(
  state: AppState,
  positionId: string,
  now: Date,
  id: () => string,
  router: OrderRouter,
  // The manual sell intent takes the default. The runner's exit
  // watchdog (2026-12-20) passes "exit_watchdog" so its early exits
  // book under their own reason through this same sell path.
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
      if (position.source !== "manual" && position.source !== "new-listing-auto") {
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
// of 90% of its peak and +4% over entry, so a rider can never give back
// the whole win. The ride ends on that line (booked at the line), or at
// market once the ride is 2 hours old. The −4% stop no longer applies
// once riding; the +4% floor supersedes it.
const RIDE_TRAIL_FACTOR = 0.9
const RIDE_FLOOR_FACTOR = 1.04
const RIDE_TIME_CAP_MS = 2 * 3_600_000
// Max hold (Matt, 2026-12-17): a non-rider position still open 4
// hours after entry sells at market. Wired at 12h that morning after
// the era record showed prices that park between the stop and target
// lines have no exit at all; Matt shortened it to 4h the same evening
// when the fresh book parked again (9 of 10 holdings past 4h, 6 past
// 8h) — turnover feeds the auto-buyer fresh slots. Matt cut it again
// to 2h on 2026-12-22, alongside the $5 size-up: pools that sit parked
// for hours were dying during the long hold and closing NO EXIT, so
// the book gets out while a route usually still exists. Like the
// rider cap this is a clock, not a print: no spike guard, books at
// market.
const MAX_HOLD_MS = 2 * 3_600_000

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
      // line is the higher of 90% of the peak and the +4% floor, and a
      // confirmed cross books at the line. The 2-hour cap is a clock,
      // not a print, so it needs no guard — it books at market through
      // the engine's at-market reason ("end_of_day") and fires even
      // while a line cross is still arming.
      const exitLine = Math.max(peak * RIDE_TRAIL_FACTOR, current.entryPrice * RIDE_FLOOR_FACTOR)
      const ride = price <= exitLine ? base.ride + 1 : 0
      const capReached =
        base.rideStartedAt != null && now.getTime() - Date.parse(base.rideStartedAt) >= RIDE_TIME_CAP_MS
      if (ride >= 2) {
        next = closePosition(next, { ...current, peakPrice: peak }, exitLine, "take_profit", now, id, router)
      } else if (capReached) {
        next = closePosition(next, { ...current, peakPrice: peak }, price, "end_of_day", now, id, router)
      } else {
        counters.set(current.id, { ...base, tp: 0, sl: 0, ride, marks, peak })
      }
      continue
    }
    if (price <= current.stopLossPrice) {
      const sl = base.sl + 1
      if (sl >= 2) {
        next = closePosition(next, current, current.stopLossPrice, "stop_loss", now, id, router)
      } else {
        counters.set(current.id, { ...base, tp: 0, sl, marks, peak })
      }
    } else if (price >= current.takeProfitPrice) {
      const tp = base.tp + 1
      if (tp >= 2) {
        // Ride conversion: momentum means the last two tick-to-tick
        // moves both rose strictly and this mark is the highest since
        // entry (base.peak excludes the current mark). Anything less
        // sells at the line exactly as before.
        const rising = marks.length >= 3 && marks[2] > marks[1] && marks[1] > marks[0]
        if (rising && price >= base.peak) {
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

  // Max-hold pass: any non-rider position at or past the 2h cap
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
      if (position.source === "manual" || position.source === "new-listing-auto") continue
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
