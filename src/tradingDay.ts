export const PACIFIC = "America/Los_Angeles"

export interface PacificParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

export function pacificParts(now: Date): PacificParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
  const bag: Record<string, string> = {}
  for (const part of fmt.formatToParts(now)) {
    if (part.type !== "literal") bag[part.type] = part.value
  }
  let hour = Number(bag.hour)
  if (hour === 24) hour = 0
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour,
    minute: Number(bag.minute),
    second: Number(bag.second),
  }
}

function zoneOffsetMs(instant: Date): number {
  const parts = pacificParts(instant)
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return wall - instant.getTime()
}

/** Pacific civil time to a UTC instant. Midnight is outside the DST overlap, so it is unambiguous. */
export function pacificCivilToUtc(year: number, month: number, day: number, hour: number, minute: number): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0)
  let utc = guess - zoneOffsetMs(new Date(guess))
  utc = guess - zoneOffsetMs(new Date(utc))
  return new Date(utc)
}

function shiftDate(year: number, month: number, day: number, days: number): { year: number; month: number; day: number } {
  const next = new Date(Date.UTC(year, month - 1, day + days))
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() }
}

function dayKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

/** Trading-day key in America/Los_Angeles. Before the configured start, the key is the previous Pacific date. */
export function tradingDayKey(now: Date, hour: number, minute: number): string {
  const parts = pacificParts(now)
  const threshold = hour * 60 + minute
  const minutes = parts.hour * 60 + parts.minute
  const date = minutes < threshold ? shiftDate(parts.year, parts.month, parts.day, -1) : parts
  return dayKey(date.year, date.month, date.day)
}

/** Previous UTC day key, used only to recognize a buy stamped before the Pacific migration. */
export function utcTradingDayKey(now: Date, hour: number, minute: number): string {
  const threshold = hour * 60 + minute
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  if (minutes < threshold) date.setUTCDate(date.getUTCDate() - 1)
  return dayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

export function nextDayStart(now: Date, hour: number, minute: number): Date {
  const parts = pacificParts(now)
  const threshold = hour * 60 + minute
  const minutes = parts.hour * 60 + parts.minute
  const date = minutes < threshold
    ? { year: parts.year, month: parts.month, day: parts.day }
    : shiftDate(parts.year, parts.month, parts.day, 1)
  return pacificCivilToUtc(date.year, date.month, date.day, hour, minute)
}

export function formatClock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} PT`
}

function pacificText(instant: Date, options: Intl.DateTimeFormatOptions): string {
  const text = new Intl.DateTimeFormat("en-US", { timeZone: PACIFIC, ...options }).format(instant)
  return text.replace(/\u202f/g, " ").replace(/\u00a0/g, " ")
}

export function formatPacificStamp(instant: Date): string {
  return `${pacificText(instant, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
  })} PT`
}

export function formatPacificClock(instant: Date): string {
  return `${pacificText(instant, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h12",
  })} PT`
}

export function countdown(now: Date, next: Date): string {
  const ms = next.getTime() - now.getTime()
  if (ms <= 0) return "now"
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  if (hours > 0) return `in ${hours}h ${minutes}m`
  if (minutes > 0) return `in ${minutes}m`
  return `in ${Math.max(1, Math.ceil(ms / 1000))}s`
}

export function nextBuyLine(now: Date, next: Date): string {
  const clock = pacificText(next, { hour: "numeric", minute: "2-digit", hourCycle: "h12" })
  return `Next daily buy: ${clock} PT (${countdown(now, next)})`
}

export interface EquityCurvePoint {
  t: string
  equity: number
}

export interface EraSummary {
  /** Official equity change since today's Pacific midnight; null when the curve is empty. */
  todayPnl: number | null
  /**
   * True when today's P&L is the same figure, to the cent, as the book's
   * total P&L the caller passed in — on Day 1 of an era the two are always
   * identical, so the era line can drop its "Today" segment instead of
   * repeating the Total P&L tile (Matt's word 2026-12-20: "I see a double
   * $34" → "Hide the era line's 'Today' when it matches the tile").
   */
  todayEchoesTotal: boolean
  /** Era start label like "Dec 19" — the Pacific date of the first curve point. */
  eraStartLabel: string
  /** Calendar days from the era start to today inclusive — the start day is Day 1. */
  eraDay: number
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/**
 * Today-vs-era summary for the Trading Day tile, computed from the official
 * (adjusted) equity curve the client already receives. Today's profit is the
 * current official equity minus the last curve point at or before today's
 * Pacific midnight; when the book started today there is no such point, so
 * the era's first point is the baseline and Today equals the total P&L. The
 * era starts at the first curve point (the reset/start moment — the curve
 * keeps its first point when trimmed). An empty curve yields todayPnl null
 * and a Day 1 era starting today, so the caller can render a placeholder.
 */
export interface LedgerTradeInput {
  closedAt: string
  pnlUsd: number
  ride?: boolean | null
}

export interface DailyLedgerRow {
  /** Pacific date key, "2026-12-20". */
  dateKey: string
  /** "Sat, Dec 20" style label. */
  dateLabel: string
  /** 1-based day number counting from the era's first day. */
  eraDay: number
  /**
   * The period the row covers, in Pacific clock times (Matt's word
   * 2026-12-21: "make sure the daily record records the time period"):
   * the era's first day starts at the book's first curve point (a
   * mid-day reset is a partial day), a full day reads
   * "12:00 AM – 11:59 PM PT", and today reads "… · in progress" with
   * the current time as its end.
   */
  periodLabel: string
  /** Official equity change across the day (curve-based). */
  dayPnl: number
  /** Official equity at the day's last curve point (carried forward on point-less days). */
  endEquity: number
  closed: number
  wins: number
  losses: number
  realizedPnl: number
  riders: number
  riderPnl: number
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/**
 * Per-day ledger for the Daily record section (Matt's word 2026-12-20:
 * "make a tab that records each days data like P/L ... by dates").
 * One row per Pacific calendar day from the curve's first point
 * through today, newest first. Day P&L and end equity come from the
 * official (adjusted) equity curve: a day's P&L is its last point
 * minus the previous day's last point, and the first day measures
 * from the curve's first point (the book's starting equity). Days
 * with no curve points carry the last equity forward at $0 P&L, so
 * the rows always sum to the era's total move. The trades passed in
 * are bucketed by the Pacific date of their close — the CALLER
 * passes only official trades (no suspects, no NO EXIT, no
 * still-being-checked), so the counts and realized figures are the
 * official record, matching the Scorecard. Wins/losses use the same
 * half-cent band as the site's signed-money formatting; a flat trade
 * counts as neither. An empty curve yields no rows.
 */
export function dailyLedger(curve: EquityCurvePoint[], trades: LedgerTradeInput[], now: Date): DailyLedgerRow[] {
  if (!curve.length) return []
  const lastEquityByDay = new Map<string, number>()
  for (const point of curve) {
    const parts = pacificParts(new Date(point.t))
    lastEquityByDay.set(dayKey(parts.year, parts.month, parts.day), point.equity)
  }
  const firstParts = pacificParts(new Date(curve[0].t))
  const todayParts = pacificParts(now)
  const byDay = new Map<string, DailyLedgerRow>()
  const rows: DailyLedgerRow[] = []
  let prevEquity = curve[0].equity
  let cursor = { year: firstParts.year, month: firstParts.month, day: firstParts.day }
  let eraDay = 0
  for (;;) {
    eraDay += 1
    const key = dayKey(cursor.year, cursor.month, cursor.day)
    const endEquity = lastEquityByDay.has(key) ? (lastEquityByDay.get(key) as number) : prevEquity
    const weekday = WEEKDAY_SHORT[new Date(Date.UTC(cursor.year, cursor.month - 1, cursor.day)).getUTCDay()]
    // Period label: the Pacific day runs midnight to midnight; the
    // era's first day is partial when the book started mid-day (its
    // first curve point is the period start), and today is still
    // open, ending at the current time.
    const clock = (d: Date) => pacificText(d, { hour: "numeric", minute: "2-digit", hourCycle: "h12" })
    const dayStart = pacificCivilToUtc(cursor.year, cursor.month, cursor.day, 0, 0)
    const firstPointMs = Date.parse(curve[0].t)
    const periodStart = eraDay === 1 && firstPointMs > dayStart.getTime() ? new Date(firstPointMs) : dayStart
    const isToday = cursor.year === todayParts.year && cursor.month === todayParts.month && cursor.day === todayParts.day
    const nextDate = shiftDate(cursor.year, cursor.month, cursor.day, 1)
    const periodEnd = isToday
      ? now
      : new Date(pacificCivilToUtc(nextDate.year, nextDate.month, nextDate.day, 0, 0).getTime() - 60_000)
    const periodLabel = `${clock(periodStart)} – ${clock(periodEnd)} PT${isToday ? " · in progress" : ""}`
    const row: DailyLedgerRow = {
      dateKey: key,
      dateLabel: `${weekday}, ${MONTH_SHORT[cursor.month - 1]} ${cursor.day}`,
      eraDay,
      periodLabel,
      dayPnl: endEquity - prevEquity,
      endEquity,
      closed: 0,
      wins: 0,
      losses: 0,
      realizedPnl: 0,
      riders: 0,
      riderPnl: 0,
    }
    byDay.set(key, row)
    rows.push(row)
    prevEquity = endEquity
    if (cursor.year === todayParts.year && cursor.month === todayParts.month && cursor.day === todayParts.day) break
    cursor = shiftDate(cursor.year, cursor.month, cursor.day, 1)
    if (eraDay > 3660) break // safety: never spin forever on a bad clock
  }
  for (const trade of trades) {
    const parts = pacificParts(new Date(trade.closedAt))
    const row = byDay.get(dayKey(parts.year, parts.month, parts.day))
    if (!row) continue
    row.closed += 1
    if (trade.pnlUsd > 0.004) row.wins += 1
    else if (trade.pnlUsd < -0.004) row.losses += 1
    row.realizedPnl += trade.pnlUsd
    if (trade.ride) {
      row.riders += 1
      row.riderPnl += trade.pnlUsd
    }
  }
  return rows.reverse()
}

export function eraSummary(curve: EquityCurvePoint[], currentEquity: number, now: Date, totalPnl?: number): EraSummary {
  const today = pacificParts(now)
  const label = (parts: PacificParts) => `${MONTH_SHORT[parts.month - 1]} ${parts.day}`
  if (!curve.length) {
    return { todayPnl: null, todayEchoesTotal: false, eraStartLabel: label(today), eraDay: 1 }
  }
  const dayStartMs = pacificCivilToUtc(today.year, today.month, today.day, 0, 0).getTime()
  let baseline = curve[0]
  for (const point of curve) {
    if (Date.parse(point.t) <= dayStartMs) baseline = point
    else break
  }
  const first = pacificParts(new Date(curve[0].t))
  const dayDiff = Math.round(
    (Date.UTC(today.year, today.month - 1, today.day) - Date.UTC(first.year, first.month - 1, first.day)) / 86_400_000,
  )
  const todayPnl = currentEquity - baseline.equity
  return {
    todayPnl,
    todayEchoesTotal:
      typeof totalPnl === "number" &&
      Number.isFinite(totalPnl) &&
      Math.round(todayPnl * 100) === Math.round(totalPnl * 100),
    eraStartLabel: label(first),
    eraDay: Math.max(1, dayDiff + 1),
  }
}
