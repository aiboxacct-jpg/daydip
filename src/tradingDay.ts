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
export function eraSummary(curve: EquityCurvePoint[], currentEquity: number, now: Date): EraSummary {
  const today = pacificParts(now)
  const label = (parts: PacificParts) => `${MONTH_SHORT[parts.month - 1]} ${parts.day}`
  if (!curve.length) {
    return { todayPnl: null, eraStartLabel: label(today), eraDay: 1 }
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
  return {
    todayPnl: currentEquity - baseline.equity,
    eraStartLabel: label(first),
    eraDay: Math.max(1, dayDiff + 1),
  }
}
