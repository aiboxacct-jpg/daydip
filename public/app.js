import { updateSettings } from "/lib/settings.js"
import { formatPacificClock, formatPacificStamp, nextBuyLine } from "/lib/tradingDay.js"
import { filterListings, passesFreshLane } from "/lib/listings.js"
import { auditTrades, clampSweepAmountUsd, isSuspectPrint, paperSweepableUsd, simAdjustedFigures, summarizeTrades, tradeLane } from "/lib/scorecard.js"

const $ = (id) => document.getElementById(id)

const REASONS = {
  take_profit: "Take profit",
  stop_loss: "Stop loss",
  end_of_day: "End of day",
  manual: "Sold",
  max_hold: "Max hold",
  exit_watchdog: "Exit watchdog",
}

let settingsDirty = false
let lastState = null
let lastListings = []
let listingNote = "Waiting for newly listed pools."
let busy = false
// The book lives on the DayDip runner now (a Cloudflare Worker that
// ticks every minute, page open or not). This page is a viewer: it
// polls the book and sends buy/sell/settings/reset intents, which the
// runner applies as the book's only writer.
const RUNNER = "https://daydip-runner.aiboxacct.workers.dev"
let account = null
let serverView = null
let chain = Promise.resolve()

function applyBookPayload(payload) {
  if (payload && payload.state && payload.view) {
    account = payload.state
    serverView = payload.view
  }
  // The paper USDC sim state lives on the runner (D1 `papersim`,
  // served as paperSim on every /book payload — Matt's word
  // 2026-12-20; ported back onto the Dec 18 rollback 2026-12-22 at
  // Matt's word "Make sure to keep the sweeping usdc") so it follows
  // him across devices.
  if (payload && payload.paperSim) {
    const sim = payload.paperSim
    const totalSwept = Number.isFinite(sim.totalSwept) && sim.totalSwept > 0 ? sim.totalSwept : 0
    const last = sim.last && Number.isFinite(sim.last.amountUsd) && typeof sim.last.at === "string"
      ? { amountUsd: sim.last.amountUsd, at: sim.last.at, ...(sim.last.auto === true ? { auto: true } : {}), ...(sim.last.unsweep === true ? { unsweep: true } : {}) }
      : null
    paperUsdc = { totalSwept, last, autoSweep: sim.autoSweep !== false }
  }
}

async function fetchBook() {
  const response = await fetch(`${RUNNER}/book`, { headers: { accept: "application/json" } })
  if (!response.ok) throw new Error("Couldn't reach the DayDip book.")
  applyBookPayload(await response.json())
}

function storedBookKey() {
  try {
    return localStorage.getItem("daydip-key") || ""
  } catch {
    return ""
  }
}

async function sendIntent(body) {
  const attempt = (key) =>
    fetch(`${RUNNER}/intent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-daydip-key": key },
      body: JSON.stringify(body),
    })
  let response = await attempt(storedBookKey())
  if (response.status === 401) {
    const entered = window.prompt("Enter the DayDip book key to make changes (Everest posted it in the DayDip chat):")
    if (!entered) throw new Error("That needs the book key.")
    try {
      localStorage.setItem("daydip-key", entered.trim())
    } catch {
      // the key just won't persist in this browser
    }
    response = await attempt(entered.trim())
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error((payload && payload.error) || "The book didn't take that.")
  applyBookPayload(payload)
  return payload
}

function enqueue(fn) {
  const job = chain.then(fn, fn)
  chain = job.then(() => undefined, () => undefined)
  return job
}

function money(value) {
  const abs = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${value < 0 ? "-" : ""}$${abs}`
}

function signedMoney(value) {
  const body = money(Math.abs(value))
  if (value > 0.004) return `+${body}`
  if (value < -0.004) return `-${body}`
  return money(0)
}

function pct(value) {
  const sign = value > 0.004 ? "+" : ""
  return `${sign}${value.toFixed(2)}%`
}

function px(value) {
  if (value >= 1) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (value >= 0.01) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })
  return value.toLocaleString("en-US", { maximumFractionDigits: 6 })
}

function qty(value) {
  const digits = value >= 100 ? 2 : value >= 1 ? 4 : 6
  return value.toLocaleString("en-US", { maximumFractionDigits: digits })
}

function tone(value) {
  if (value > 0.004) return "up"
  if (value < -0.004) return "down"
  return "flat"
}

function when(iso) {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return formatPacificStamp(date)
}

function ago(iso) {
  if (!iso) return "not yet"
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  if (seconds < 5) return "just now"
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 90) return `${minutes}m ago`
  return when(iso)
}

function cell(text, className) {
  const td = document.createElement("td")
  if (className) td.className = className
  td.textContent = text
  return td
}

function setMessage(text, bad = false) {
  const el = $("message")
  el.textContent = text || ""
  el.classList.toggle("bad", bad && Boolean(text))
}

function fillSettings(settings) {
  if (settingsDirty) return
  const form = $("settings")
  form.watchlistSize.value = settings.watchlistSize
  form.pickCount.value = settings.pickCount
  form.dollarsPerDay.value = settings.dollarsPerDay
  form.takeProfitPct.value = settings.takeProfitPct
  form.stopLossPct.value = settings.stopLossPct
  form.dayStart.value = `${String(settings.dayStartHour).padStart(2, "0")}:${String(settings.dayStartMinute).padStart(2, "0")}`
  form.autoRun.checked = settings.autoRun
  form.endOfDaySell.checked = settings.endOfDaySell
  form.startingBalance.value = settings.startingBalance
}

function renderTicker(state) {
  const rows = state.watchlist || []
  const find = (symbol) => rows.find((coin) => coin.symbol === symbol)
  const paint = (symbol, coin) => {
    const priceEl = $(`ticker-${symbol.toLowerCase()}-price`)
    const changeEl = $(`ticker-${symbol.toLowerCase()}-change`)
    if (!priceEl || !changeEl) return
    if (!coin) {
      priceEl.textContent = "—"
      changeEl.textContent = "—"
      changeEl.className = "ticker-change flat"
      return
    }
    priceEl.textContent = `$${px(coin.price)}`
    const arrow = coin.change24hPct > 0.004 ? "▲" : coin.change24hPct < -0.004 ? "▼" : "•"
    changeEl.textContent = `${arrow} ${pct(coin.change24hPct)} 24h`
    changeEl.className = `ticker-change ${tone(coin.change24hPct)}`
  }
  const btc = find("BTC")
  const eth = find("ETH")
  const sol = find("SOL")
  paint("BTC", btc)
  paint("ETH", eth)
  paint("SOL", sol)
  const verdict = $("ticker-verdict")
  if (verdict) {
    if (!btc) {
      verdict.textContent = "Market today: waiting for prices…"
    } else if (btc.change24hPct > 0.004) {
      verdict.textContent = "Market today: UP — BTC is green, and BTC usually sets the day's direction."
    } else if (btc.change24hPct < -0.004) {
      verdict.textContent = "Market today: DOWN — BTC is red, and BTC usually sets the day's direction."
    } else {
      verdict.textContent = "Market today: FLAT — BTC is barely moving, no clear direction yet."
    }
  }
}

function renderWatch(state) {
  const body = $("watch-body")
  body.replaceChildren()
  const rows = state.watchlist || []
  if (!rows.length) {
    const tr = document.createElement("tr")
    tr.append(cell(state.warning || "No coins ranked yet.", "empty"))
    tr.firstChild.colSpan = 7
    body.append(tr)
    return
  }
  const maxScore = Math.max(0.01, ...rows.map((coin) => coin.cheapnessScore))
  const held = new Set((state.positions || []).map((position) => position.coinId))
  for (const coin of rows) {
    const tr = document.createElement("tr")
    if (coin.rank <= state.settings.pickCount) tr.className = "pick"
    const coinCell = document.createElement("td")
    coinCell.className = "coin"
    const symbol = document.createElement("span")
    symbol.className = "symbol"
    symbol.textContent = coin.symbol
    coinCell.append(symbol)
    const heldNow = held.has(coin.coinId)
    const wouldBuy = !state.ranToday && coin.rank <= state.settings.pickCount
    if (heldNow || wouldBuy) {
      const badge = document.createElement("span")
      badge.className = "badge"
      badge.textContent = heldNow ? "HELD" : "BUY"
      coinCell.append(badge)
    }
    const name = document.createElement("span")
    name.className = "name"
    name.textContent = coin.name
    coinCell.append(name)

    const score = document.createElement("td")
    score.className = "num"
    const wrap = document.createElement("div")
    wrap.className = "score"
    const label = document.createElement("span")
    label.textContent = coin.cheapnessScore.toFixed(2)
    const bar = document.createElement("span")
    bar.className = "bar"
    const fill = document.createElement("span")
    fill.style.width = `${Math.max(0, coin.cheapnessScore) / maxScore * 100}%`
    bar.append(fill)
    wrap.append(label, bar)
    score.append(wrap)

    tr.append(
      cell(String(coin.rank)),
      coinCell,
      cell(px(coin.price), "num"),
      cell(px(coin.avg7d), "num"),
      cell(pct(coin.pctBelowAvg), `num ${coin.pctBelowAvg > 0.05 ? "cheap" : coin.pctBelowAvg < -0.05 ? "down" : "flat"}`),
      cell(pct(coin.change24hPct), `num ${tone(coin.change24hPct)}`),
      score,
    )
    body.append(tr)
  }
}


function holdingBadge(source) {
  if (source === "new-listing-auto") return "Auto · New"
  if (source === "manual") return "Mine"
  return "Auto"
}

const HOLDING_SORT_LABELS = { coin: "Coin", bought: "Timestamp", chain: "Chain", qty: "Qty", entry: "Entry", last: "Last", value: "Value", pnl: "P&L", stop: "Stop", target: "Target" }
function chainOf(position) {
  return [position.chain, position.exchange].filter(Boolean).join(" · ")
}
const HOLDING_SORTS = {
  coin: (a, b) => a.symbol.localeCompare(b.symbol),
  chain: (a, b) => chainOf(a).localeCompare(chainOf(b)),
  qty: (a, b) => a.qty - b.qty,
  entry: (a, b) => a.entryPrice - b.entryPrice,
  last: (a, b) => a.lastPrice - b.lastPrice,
  value: (a, b) => a.valueUsd - b.valueUsd,
  pnl: (a, b) => a.unrealizedPnl - b.unrealizedPnl,
  stop: (a, b) => a.stopLossPrice - b.stopLossPrice,
  target: (a, b) => a.takeProfitPrice - b.takeProfitPrice,
  newest: (a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime(),
  bought: (a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime(),
}
let holdingsSort = { key: "newest", dir: -1 }
try {
  const saved = JSON.parse(localStorage.getItem("daydip-holdings-sort") || "null")
  if (saved && HOLDING_SORTS[saved.key]) holdingsSort = { key: saved.key, dir: saved.dir === 1 ? 1 : -1 }
} catch (e) {}
function paintHoldingSortHeaders() {
  document.querySelectorAll("#picks-table .sort").forEach((button) => {
    const key = button.dataset.sort
    const active = holdingsSort.key === key
    button.textContent = HOLDING_SORT_LABELS[key] + (active ? (holdingsSort.dir === 1 ? " ↑" : " ↓") : "")
  })
  const reset = $("holdings-newest")
  if (reset) reset.hidden = holdingsSort.key === "newest"
}

function kvRow(label, value, valueClass) {
  const row = document.createElement("div")
  row.className = "kv-row"
  const key = document.createElement("span")
  key.className = "kv-key"
  key.textContent = label
  const val = document.createElement("span")
  val.className = `kv-val${valueClass ? ` ${valueClass}` : ""}`
  if (value instanceof Node) val.append(value)
  else val.textContent = value
  row.append(key, val)
  return row
}

function dirArrow(pnl, blink) {
  const arrow = document.createElement("span")
  if (pnl > 0) {
    arrow.className = `dir-arrow up${blink ? " blink" : ""}`
    arrow.textContent = "▲ "
  } else if (pnl < 0) {
    arrow.className = `dir-arrow down${blink ? " blink" : ""}`
    arrow.textContent = "▼ "
  } else {
    return null
  }
  return arrow
}

function stackItem(head, rows) {
  const item = document.createElement("div")
  item.className = "stack-item"
  const grid = document.createElement("div")
  grid.className = "kv-grid"
  grid.append(...rows)
  item.append(head, grid)
  return item
}

// Open-position strips (Matt's word 2026-12-22 as quick-sell chips;
// one-line strips in the Manual Desk layout, 2026-12-23): one strip
// per open position under the sweep strip — symbol, a riding tag
// when the position is riding, the dollars in, and the current mark
// value (the sell itself still runs exit verification, so a dead
// exit is exposed on the sell, not by this number), plus a Sell
// button (same data-sell intent as the holdings list), riders first,
// then biggest open gain first. Hidden when nothing is open.
function renderQuickSell(state) {
  const strip = $("quick-sell")
  if (!strip) return
  const rows = [...(state.positions || [])].sort(
    (a, b) =>
      Number(b.riding) - Number(a.riding) ||
      (b.unrealizedPnl || 0) - (a.unrealizedPnl || 0),
  )
  strip.replaceChildren()
  strip.hidden = !rows.length
  if (!rows.length) return
  const label = document.createElement("p")
  label.className = "desk-label"
  label.textContent = "Open positions"
  strip.append(label)
  for (const position of rows) {
    const row = document.createElement("div")
    row.className = "os-strip"
    const left = document.createElement("span")
    left.className = "os-left"
    const sym = document.createElement("span")
    sym.className = "os-sym"
    sym.textContent = position.symbol
    left.append(sym)
    if (position.riding) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = "riding"
      left.append(document.createTextNode(" "), tag)
    }
    const inEl = document.createElement("span")
    inEl.className = "os-in"
    inEl.textContent = `${money(position.costUsd)} in`
    left.append(document.createTextNode(" · "), inEl)
    const right = document.createElement("span")
    right.className = "os-right"
    const val = document.createElement("span")
    val.className = `os-val ${tone(position.unrealizedPnl)}`
    val.textContent = money(position.valueUsd)
    const pctEl = document.createElement("span")
    pctEl.className = `os-pct ${tone(position.unrealizedPnl)}`
    pctEl.textContent = pct(position.unrealizedPct)
    const button = document.createElement("button")
    button.type = "button"
    button.className = "os-sell"
    button.dataset.sell = position.id
    button.textContent = "Sell"
    right.append(val, document.createTextNode(" "), pctEl, document.createTextNode(" "), button)
    row.append(left, right)
    strip.append(row)
  }
}

function renderPicks(state) {
  const body = $("picks-body")
  if (!body) return
  body.replaceChildren()
  const compare = HOLDING_SORTS[holdingsSort.key] || HOLDING_SORTS.newest
  const rows = [...(state.positions || [])].sort((a, b) => holdingsSort.dir * compare(a, b))
  paintHoldingSortHeaders()
  const meta = $("picks-meta")
  if (meta) {
    meta.textContent = rows.length
      ? `${rows.length} open · cash, equity, and P&L include all of them`
      : "Every open paper position."
  }
  const empty = $("picks-empty")
  const table = $("picks-table")
  if (!rows.length) {
    if (empty) empty.hidden = false
    if (table) table.hidden = true
    return
  }
  if (empty) empty.hidden = true
  if (table) table.hidden = false
  for (const position of rows) {
    const head = document.createElement("div")
    head.className = "stack-head"
    const coin = document.createElement("div")
    coin.className = "coin"
    const symbol = document.createElement("span")
    symbol.className = "symbol"
    symbol.textContent = position.symbol
    const name = document.createElement("span")
    name.className = "name"
    name.textContent = position.name
    const badge = document.createElement("span")
    badge.className = "badge"
    badge.textContent = holdingBadge(position.source)
    coin.append(symbol, badge, name)
    if (position.riding) {
      const rideBadge = document.createElement("span")
      rideBadge.className = "badge riding"
      const peak = position.peakPrice ?? position.lastPrice
      rideBadge.textContent = `RIDING · peak ${pct((peak / position.entryPrice - 1) * 100)}`
      coin.append(rideBadge)
    }
    if (position.markSuspect) {
      const markBadge = document.createElement("span")
      markBadge.className = "badge suspect"
      markBadge.textContent = "SUSPECT MARK"
      coin.append(markBadge)
    }
    const button = document.createElement("button")
    button.type = "button"
    button.className = "ghost"
    button.dataset.sell = position.id
    button.textContent = "Sell"
    head.append(coin, button)
    const where = [position.chain, position.exchange].filter(Boolean).join(" · ") || "—"
    const shownPrice = position.markSuspect ? (position.effectivePrice ?? position.lastPrice) : position.lastPrice
    const lastText = position.priceStale
      ? `${px(shownPrice)} · price stale`
      : position.markSuspect
        ? `${px(shownPrice)} · raw print held out`
        : px(shownPrice)
    const valueVal = document.createElement("span")
    const valueArrow = dirArrow(position.unrealizedPnl, true)
    if (valueArrow) valueVal.append(valueArrow)
    valueVal.append(document.createTextNode(money(position.valueUsd)))
    const pnlVal = document.createElement("span")
    const pnlArrow = dirArrow(position.unrealizedPnl, false)
    if (pnlArrow) pnlVal.append(pnlArrow)
    pnlVal.append(document.createTextNode(`${signedMoney(position.unrealizedPnl)} (${pct(position.unrealizedPct)})`))
    body.append(stackItem(head, [
      kvRow("Timestamp", when(position.openedAt)),
      kvRow("Chain", where),
      kvRow("Qty", qty(position.qty)),
      kvRow("Entry", px(position.entryPrice)),
      kvRow("Last", lastText),
      kvRow("Value", valueVal, tone(position.unrealizedPnl)),
      kvRow("P&L", pnlVal, tone(position.unrealizedPnl)),
      kvRow("Stop", px(position.stopLossPrice)),
      kvRow("Target", px(position.takeProfitPrice)),
    ]))
  }
}

// Closed-trade pop (Matt's word 2026-12-18): when a new official
// closed trade lands, a small $ bubble floats up in the corner.
// Suspect prints and NO EXIT trades never pop — they are not real
// closes in the official record. The first render seeds silently.
const seenClosedTradeIds = new Set()
let closedTradesSeeded = false
function popClosedTrade(trade) {
  const host = $("trade-pops")
  if (!host) return
  while (host.children.length >= 4) host.firstChild.remove()
  const el = document.createElement("div")
  el.className = `trade-pop ${trade.pnlUsd > 0 ? "up" : trade.pnlUsd < 0 ? "down" : ""}`
  const coin = document.createElement("span")
  coin.className = "trade-pop-coin"
  coin.textContent = "$"
  const text = document.createElement("span")
  text.textContent = `${trade.symbol} closed ${signedMoney(trade.pnlUsd)}`
  el.append(coin, text)
  host.append(el)
  setTimeout(() => el.remove(), 4200)
}
function noteClosedTrades(trades) {
  const fresh = []
  for (const trade of trades || []) {
    if (!trade.id || seenClosedTradeIds.has(trade.id)) continue
    seenClosedTradeIds.add(trade.id)
    if (closedTradesSeeded && !isSuspectPrint(trade) && trade.flipReal !== false) fresh.push(trade)
  }
  closedTradesSeeded = true
  fresh.slice(-4).forEach((trade, i) => setTimeout(() => popClosedTrade(trade), i * 250))
}

function renderTrades(state) {
  const body = $("trade-body")
  body.replaceChildren()
  const rows = state.trades || []
  noteClosedTrades(rows)
  if (!rows.length) {
    const tr = document.createElement("tr")
    tr.append(cell("No closed trades yet. Take-profit, stop-loss, and end-of-day sells land here.", "empty"))
    tr.firstChild.colSpan = 6
    body.append(tr)
    return
  }
  for (const trade of rows) {
    const tr = document.createElement("tr")
    const coin = document.createElement("td")
    coin.textContent = trade.symbol
    tr.append(
      cell(when(trade.closedAt)),
      coin,
      cell(REASONS[trade.reason] || trade.reason),
      cell(px(trade.entryPrice), "num"),
      cell(px(trade.exitPrice), "num"),
      cell(`${signedMoney(trade.pnlUsd)} (${pct(trade.pnlPct)})`, `num ${tone(trade.pnlUsd)}`),
    )
    body.append(tr)
  }
}

// Closed trades, compact (Manual Desk, Matt's word 2026-12-23): the
// latest closes as one-line rows directly under the Next picks, so
// the desk's first screen ends with what just happened. The full
// ledger table stays below the fold. A NO EXIT corpse reads
// "CORPSE — no exit" in red at the stake it deducted.
function renderClosedCompact(state) {
  const wrap = $("cc-rows")
  if (!wrap) return
  wrap.replaceChildren()
  const rows = (state.trades || []).slice(0, 8)
  if (!rows.length) {
    const note = document.createElement("p")
    note.className = "empty-note cc-empty"
    note.textContent = "No closed trades yet."
    wrap.append(note)
    return
  }
  for (const trade of rows) {
    const row = document.createElement("div")
    row.className = "cc-row"
    const left = document.createElement("span")
    const sym = document.createElement("span")
    sym.className = "cc-sym"
    sym.textContent = trade.symbol
    left.append(sym, document.createTextNode(" "))
    const corpse = trade.flipReal === false && !isSuspectPrint(trade)
    if (corpse) {
      const tag = document.createElement("span")
      tag.className = "cc-corpse"
      tag.textContent = "CORPSE — no exit"
      left.append(tag)
    } else {
      const reason = document.createElement("span")
      reason.className = "cc-reason"
      reason.textContent = (REASONS[trade.reason] || trade.reason || "").toLowerCase()
      left.append(reason)
    }
    const pnl = document.createElement("span")
    if (corpse) {
      pnl.className = "cc-pnl down"
      pnl.textContent = signedMoney(-(trade.costUsd || 0))
    } else {
      pnl.className = `cc-pnl ${tone(trade.pnlUsd)}`
      pnl.textContent = signedMoney(trade.pnlUsd)
    }
    row.append(left, pnl)
    wrap.append(row)
  }
}

// Next picks (Manual Desk, Matt's word 2026-12-23): the runner's
// route-tested suggestions (GET /picks — Solana upswings quoted in
// and back out on Jupiter at $10 before they are ever shown). A
// Buy $10 button exists only on a pick whose route test passed;
// traps render greyed and dashed with their reason and no button.
// Buys go through the same book-key intent flow as every other
// manual buy on the page.
let serverPicks = null
let picksFailed = false

function npPct(value) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return `${sign}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
}

function renderNextPicks() {
  const grid = $("np-grid")
  const screened = $("np-screened")
  if (!grid || !screened) return
  const picks = serverPicks && Array.isArray(serverPicks.picks) ? serverPicks.picks : null
  if (!picks) {
    if (picksFailed) {
      screened.textContent = "The picks screen didn't answer."
      grid.replaceChildren()
      const note = document.createElement("p")
      note.className = "empty-note"
      note.textContent = "No route-confirmed picks right now — next screen in ~15 min."
      grid.append(note)
    }
    return
  }
  screened.textContent = serverPicks.computedAt
    ? `Screened ${formatPacificClock(new Date(serverPicks.computedAt))}`
    : "Screened just now"
  grid.replaceChildren()
  if (!picks.length) {
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "No route-confirmed picks right now — next screen in ~15 min."
    grid.append(note)
    return
  }
  for (const pick of picks) {
    const tile = document.createElement("div")
    tile.className = pick.pass ? "np-tile" : "np-tile trap"
    const top = document.createElement("div")
    top.className = "np-top"
    const sym = document.createElement("span")
    sym.className = "np-sym"
    sym.textContent = pick.symbol
    const chg = document.createElement("span")
    chg.className = "np-chg"
    chg.textContent = npPct(pick.change24hPct || 0)
    top.append(sym, chg)
    tile.append(top)
    if (pick.pass) {
      const meta = document.createElement("div")
      meta.className = "np-meta"
      const rt = typeof pick.roundTripPct === "number" ? `${pick.roundTripPct.toFixed(2)}%` : "—"
      const gap = typeof pick.buyGapPct === "number" ? pct(pick.buyGapPct) : "—"
      meta.textContent = `Liq ${compactUsd(pick.liquidityUsd || 0)} · Vol ${compactUsd(pick.volume24hUsd || 0)} · RT ${rt} · gap ${gap}`
      const why = document.createElement("div")
      why.className = "np-why"
      why.textContent = pick.why || ""
      const button = document.createElement("button")
      button.type = "button"
      button.className = "np-buy"
      button.dataset.pickBuy = pick.coinId
      button.textContent = "Buy $10"
      tile.append(meta, why, button)
    } else {
      const trap = document.createElement("div")
      trap.className = "np-trap"
      trap.textContent = `TRAP — ${pick.trapReason || "failed the route test"}. ${pick.why || ""}`
      tile.append(trap)
    }
    grid.append(tile)
  }
}

async function fetchPicks() {
  try {
    const response = await fetch(`${RUNNER}/picks`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("picks unavailable")
    serverPicks = await response.json()
    picksFailed = false
  } catch {
    picksFailed = true
  }
  renderNextPicks()
}

function renderRideLane(state) {
  const el = $("ride-lane")
  if (!el) return
  const ride = state.rideLane || { count: 0, totalPnlUsd: 0, flatLineUsd: 0, bestPeakPct: null }
  el.replaceChildren()
  const label = document.createElement("span")
  label.className = "badge riding"
  label.textContent = "Ride lane"
  el.append(label)
  if (!ride.count) {
    const none = document.createElement("span")
    none.className = "meta"
    none.textContent = "No riders yet — when a winner runs past its take-profit line instead of selling, its result lands here."
    el.append(none)
    return
  }
  const banked = document.createElement("span")
  banked.className = `banked ${tone(ride.totalPnlUsd)}`
  banked.textContent = signedMoney(ride.totalPnlUsd)
  const edge = ride.totalPnlUsd - ride.flatLineUsd
  const rest = document.createElement("span")
  rest.textContent = `banked on ${ride.count} rider${ride.count === 1 ? "" : "s"} · vs ${signedMoney(ride.flatLineUsd)} at the flat +8% line (${signedMoney(edge)} edge) · best peak ${ride.bestPeakPct == null ? "—" : pct(ride.bestPeakPct)}`
  el.append(banked, rest)
}

function renderScorecard(state) {
  renderRideLane(state)
  const wrap = $("score-cards")
  const summary = $("score-summary")
  const more = $("score-more")
  if (!wrap || !summary || !more) return
  const trades = state.trades || []
  wrap.replaceChildren()
  if (!trades.length) {
    summary.textContent = "Every closed trade as a card: what was bought, what it sold for, and the % up or down."
    const empty = document.createElement("p")
    empty.className = "empty"
    empty.textContent = "No closed trades yet — your first scorecard lands with the first sell."
    wrap.append(empty)
    more.textContent = ""
    return
  }
  const stats = summarizeTrades(trades)
  const parts = [
    `${stats.count} closed`,
    `${stats.wins}–${stats.losses}`,
    `win rate ${stats.winRatePct == null ? "—" : `${stats.winRatePct.toFixed(1)}%`}`,
    `realized ${signedMoney(stats.totalPnlUsd)}`,
  ]
  if (stats.avgWinPct != null) parts.push(`avg win ${pct(stats.avgWinPct)}`)
  if (stats.avgLossPct != null) parts.push(`avg loss ${pct(stats.avgLossPct)}`)
  if (stats.best) parts.push(`best ${stats.best.symbol} ${pct(stats.best.pnlPct)}`)
  if (stats.worst && stats.worst !== stats.best) parts.push(`worst ${stats.worst.symbol} ${pct(stats.worst.pnlPct)}`)
  const audit = auditTrades(trades)
  summary.textContent = parts.join(" · ")
  const unverified = trades.filter((trade) => trade.flipReal === false && !isSuspectPrint(trade))
  if (audit.flagged.length || unverified.length) {
    const clean = summarizeTrades(trades.filter((trade) => !isSuspectPrint(trade)).map((trade) => trade.flipReal === false ? { ...trade, pnlUsd: -trade.costUsd, pnlPct: -100 } : trade))
    const excluded = [audit.flagged.length ? "suspect prints excluded" : null, unverified.length ? "no-exit trades counted at −stake" : null].filter(Boolean).join(", ")
    summary.textContent += ` — Official record (${excluded}): ${clean.count} closed · ${clean.wins}–${clean.losses} · win rate ${clean.winRatePct == null ? "—" : `${clean.winRatePct.toFixed(1)}%`} · realized ${signedMoney(clean.totalPnlUsd)}`
  }
  const autoIds = new Set(state.seenListingIds || [])
  const shown = trades.slice(0, 24)
  for (const trade of shown) {
    const card = document.createElement("article")
    card.className = `score-card ${trade.pnlUsd > 0 ? "win" : trade.pnlUsd < 0 ? "loss" : ""}`
    const top = document.createElement("div")
    top.className = "score-top"
    const symbol = document.createElement("span")
    symbol.className = "symbol"
    symbol.textContent = trade.symbol
    const lane = document.createElement("span")
    lane.className = "badge"
    lane.textContent = tradeLane(trade, autoIds)
    top.append(symbol, lane)
    if (isSuspectPrint(trade)) {
      const suspect = document.createElement("span")
      suspect.className = "badge suspect"
      suspect.textContent = "SUSPECT PRINT"
      top.append(suspect)
    }
    if (trade.flipReal === false) {
      const noExit = document.createElement("span")
      noExit.className = "badge suspect"
      noExit.textContent = "NO EXIT"
      top.append(noExit)
    }
    const big = document.createElement("div")
    big.className = `score-pct ${tone(trade.pnlUsd)}`
    big.textContent = `${pct(trade.pnlPct)} · ${signedMoney(trade.pnlUsd)}`
    const prices = document.createElement("div")
    prices.className = "score-line"
    prices.textContent = `In $${px(trade.entryPrice)} → Out $${px(trade.exitPrice)}`
    const amounts = document.createElement("div")
    amounts.className = "score-line"
    amounts.textContent = `Bought ${money(trade.costUsd)} → Sold ${money(trade.proceedsUsd)}`
    const meta = document.createElement("p")
    meta.className = "meta"
    meta.textContent = `${REASONS[trade.reason] || trade.reason} · Bought ${when(trade.openedAt)} · Sold ${when(trade.closedAt)}`
    card.append(top, big, prices, amounts, meta)
    wrap.append(card)
  }
  const notes = []
  if (audit.flagged.length) {
    notes.push(`${audit.flagged.length} card${audit.flagged.length === 1 ? "" : "s"} flagged SUSPECT PRINT (beyond +500% / −99%) — a feed print, not a market move. Flagged trades stay visible but are excluded from the official record in the summary above.`)
  }
  if (unverified.length) {
    notes.push(`${unverified.length} card${unverified.length === 1 ? "" : "s"} flagged NO EXIT — the trade's own Jupiter quotes show it couldn't have happened in a live flip (no route in or out, or a real sell returns under 10¢ on the dollar). Flagged trades stay visible but are excluded from the official record in the summary above.`)
  }
  if (trades.length > shown.length) {
    notes.push(`Showing the latest ${shown.length} of ${trades.length} closed trades — the full ledger is in Closed trades below.`)
  }
  more.textContent = notes.join(" ")
}

function drawChart(state) {
  const svg = $("chart")
  const points = state.equityCurve || []
  const width = Math.max(320, Math.round(svg.clientWidth || 720))
  const height = 168
  const ns = "http://www.w3.org/2000/svg"
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`)
  svg.replaceChildren()
  const times = $("chart-times")
  if (points.length === 0) {
    times.textContent = ""
    return
  }
  const values = points.map((point) => point.equity)
  let min = Math.min(...values, state.baseline)
  let max = Math.max(...values, state.baseline)
  if (max - min < 1) {
    min -= 25
    max += 25
  } else {
    const pad = (max - min) * 0.18
    min -= pad
    max += pad
  }
  const left = 8
  const right = 8
  const top = 12
  const bottom = 16
  const innerW = width - left - right
  const innerH = height - top - bottom
  const x = (index) => left + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW)
  const y = (value) => top + (1 - (value - min) / (max - min)) * innerH
  const color = points[points.length - 1].equity >= points[0].equity - 0.009 ? "#d6f25c" : "#ff8d7d"

  const el = (name, attrs) => {
    const node = document.createElementNS(ns, name)
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
    return node
  }
  const defs = el("defs", {})
  const gradient = el("linearGradient", { id: "equity-fill", x1: "0", y1: "0", x2: "0", y2: "1" })
  gradient.append(el("stop", { offset: "0%", "stop-color": color, "stop-opacity": "0.38" }))
  gradient.append(el("stop", { offset: "100%", "stop-color": color, "stop-opacity": "0" }))
  defs.append(gradient)
  svg.append(defs)

  const coords = points.map((point, index) => [x(index), y(point.equity)])
  const line = coords.map((pair, index) => `${index ? "L" : "M"}${pair[0].toFixed(1)},${pair[1].toFixed(1)}`).join(" ")
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)},${(top + innerH).toFixed(1)} L${coords[0][0].toFixed(1)},${(top + innerH).toFixed(1)} Z`
  svg.append(el("path", { d: area, fill: "url(#equity-fill)" }))
  const baseY = y(state.baseline)
  svg.append(el("line", {
    x1: left, x2: width - right, y1: baseY, y2: baseY,
    stroke: "#93a396", "stroke-dasharray": "3 5", "stroke-width": "1",
  }))
  svg.append(el("path", { d: line, fill: "none", stroke: color, "stroke-width": "2.4", "stroke-linejoin": "round", "stroke-linecap": "round" }))
  const last = coords[coords.length - 1]
  svg.append(el("circle", { cx: last[0], cy: last[1], r: "3.5", fill: color }))
  times.textContent = `${when(points[0].t)}  →  ${when(points[points.length - 1].t)}`
  $("chart-meta").textContent = `Official equity ${money(points[points.length - 1].equity)} · started at ${money(points[0].equity)}`
}

function render(state) {
  lastState = state
  $("strategy").textContent = state.strategy || ""
  // Sim-adjusted headline figures (Matt's word 2026-12-20, "Make the
  // sim drop the cash tile when I sweep"): the Cash, Equity and Total
  // P&L tiles show the book AS IF the profit the USDC sim has swept
  // had already left it, so a sim sweep visibly moves money out of
  // the tiles. The paper engine and the runner's state are untouched
  // — the equity chart and the footer raw line keep the official
  // un-swept record.
  const startBalance = state.settings?.startingBalance || 100
  const fig = simAdjustedFigures({ cash: state.cash, equity: state.equity, startingBalance: startBalance }, paperUsdc.totalSwept)
  $("cash").textContent = money(fig.cash)
  $("equity").className = `stat ${tone(fig.totalPnl)}`
  $("equity").textContent = money(fig.equity)
  const pnl = $("pnl")
  pnl.className = `stat ${tone(fig.totalPnl)}`
  pnl.replaceChildren()
  const pnlArrow = document.createElement("span")
  pnlArrow.className = "pnl-arrow"
  pnlArrow.textContent = fig.totalPnl > 0 ? "▲" : fig.totalPnl < 0 ? "▼" : "•"
  const pnlPct = document.createElement("span")
  pnlPct.className = "pnl-pct"
  pnlPct.textContent = ` (${pct((fig.totalPnl / startBalance) * 100)})`
  pnl.append(pnlArrow, document.createTextNode(` ${signedMoney(fig.totalPnl)}`), pnlPct)
  // Swept profit leaves the split line too (Matt's word 2026-12-21):
  // the tiles above already drop sim-swept profit via
  // simAdjustedFigures, so the line shows realized NET of the sim's
  // total swept — otherwise swept money would be counted twice on
  // the same tile. The official un-swept realized still lives in the
  // /book view and the sim strip itself.
  const shownRealized = Math.round((state.realizedPnl - (fig.sweptShown || 0)) * 100) / 100
  $("pnl-split").textContent = `Realized ${signedMoney(shownRealized)} · open ${signedMoney(state.unrealizedPnl)}`
  // Manual Desk tiles (Matt's word 2026-12-23): realized, the
  // counted record, and the corpse toll, from the same view trades
  // the Scorecard judges — suspects stay out of the record, and a
  // NO EXIT corpse (flipReal false, not a suspect print) counts on
  // its own tile at the stake it deducted.
  const realizedTile = $("tile-realized")
  if (realizedTile) {
    realizedTile.className = `stat ${tone(shownRealized)}`
    realizedTile.textContent = signedMoney(shownRealized)
  }
  const allTrades = state.trades || []
  const isCorpseTrade = (trade) => trade.flipReal === false && !isSuspectPrint(trade)
  const corpseTrades = allTrades.filter(isCorpseTrade)
  const countedTrades = allTrades.filter((trade) => !isCorpseTrade(trade) && !isSuspectPrint(trade))
  const recordTile = $("tile-record")
  if (recordTile) {
    const wins = countedTrades.filter((trade) => trade.pnlUsd > 0.004).length
    const losses = countedTrades.filter((trade) => trade.pnlUsd < -0.004).length
    recordTile.textContent = `${wins}W – ${losses}L`
  }
  const corpsesTile = $("tile-corpses")
  if (corpsesTile) {
    const deducted = corpseTrades.reduce((sum, trade) => sum + (trade.costUsd || 0), 0)
    corpsesTile.className = `stat ${corpseTrades.length ? "down" : "flat"}`
    corpsesTile.textContent = corpseTrades.length ? `${corpseTrades.length} · ${signedMoney(-deducted)}` : "0"
  }
  const rideTop = state.rideLane || { count: 0, totalPnlUsd: 0, flatLineUsd: 0, bestPeakPct: null }
  const ridersPnl = $("riders-pnl")
  ridersPnl.className = `stat ${tone(rideTop.totalPnlUsd)}`
  ridersPnl.textContent = signedMoney(rideTop.totalPnlUsd)
  $("riders-meta").textContent = rideTop.count
    ? `${rideTop.count} rider${rideTop.count === 1 ? "" : "s"} · vs ${signedMoney(rideTop.flatLineUsd)} at the flat +8% line`
    : "No riders yet"
  const rawLine = $("raw-line")
  const q = state.quarantinedUsd || 0
  const heldOut = state.markSuspectExcludedUsd || 0
  const u = state.unroutableUsd || 0
  const uCount = state.unroutableCount || 0
  if (q || heldOut || uCount) {
    rawLine.hidden = false
    const parts = [
      `Including everything the paper book booked: cash ${money(state.cash + q + u)} · equity ${money(state.equity + q + heldOut + u)} · P&L ${signedMoney(state.totalPnl + q + heldOut + u)}`,
    ]
    if (q) {
      parts.push(`${signedMoney(q)} quarantined from ${state.suspectCount} flagged trade${state.suspectCount === 1 ? "" : "s"}`)
    }
    if (uCount) {
      parts.push(`${signedMoney(u)} deducted for ${uCount} no-exit trade${uCount === 1 ? "" : "s"} — stake gone, no real buyer at the exit quote`)
    }
    if (heldOut) {
      parts.push(`${signedMoney(heldOut)} of suspect open marks held out of equity on ${state.markSuspectCount} position${state.markSuspectCount === 1 ? "" : "s"} — valued at the last trusted mark instead`)
    }
    rawLine.textContent = `${parts.join(" — ")}. The headline numbers above are the official record.`
  } else {
    rawLine.hidden = true
    rawLine.textContent = ""
  }
  $("trading-day").textContent = state.tradingDay || "—"
  const picksOff = state.settings && state.settings.autoRun === false
  $("run-meta").textContent = picksOff
    ? `Listings only · next day ${when(state.nextDayStart)}`
    : state.ranToday
      ? `Ran ${when(state.lastRunAt)} · next ${when(state.nextDayStart)}`
      : `Not run yet · next ${when(state.nextDayStart)}`
  $("day-meta").textContent = picksOff
    ? "New listings buy themselves around the clock — no daily run."
    : state.ranToday ? "Today's buys are in the book." : "Waiting for today's run."
  const source = state.source || "Price feed"
  $("quote-meta").textContent = `${source}${state.stale ? " · cached" : ""} · ${ago(state.quotedAt)}`
  const warning = $("warning")
  warning.hidden = !state.warning
  warning.textContent = state.warning || ""
  const run = $("run")
  run.disabled = busy || state.ranToday
  run.textContent = state.ranToday ? "Today's picks are in" : "Run today's picks"
  fillSettings(state.settings)
  renderPaperUsdc(state)
  renderTicker(state)
  renderWatch(state)
  renderPicks(state)
  renderQuickSell(state)
  renderTrades(state)
  renderClosedCompact(state)
  renderScorecard(state)
  drawChart(state)
  paintNextBuy()
  renderListings()
}

let scheduledFor = ""
let nextBuyTimer = 0
function paintNextBuy() {
  const el = $("next-buy")
  if (!el) return
  if (!lastState?.nextDayStart) {
    el.textContent = "Next daily buy: —"
    return
  }
  const next = new Date(lastState.nextDayStart)
  el.textContent = account?.settings?.autoRun
    ? nextBuyLine(new Date(), next)
    : "Daily picks are off — new listings only."
  if (lastState.nextDayStart === scheduledFor) return
  scheduledFor = lastState.nextDayStart
  window.clearTimeout(nextBuyTimer)
  const delay = next.getTime() - Date.now()
  if (delay > 0 && delay < 48 * 60 * 60 * 1000) {
    nextBuyTimer = window.setTimeout(() => {
      enqueue(() => refreshBook({ announce: true }))
    }, delay + 500)
  }
}

function showAccount() {
  if (serverView) render(serverView)
}

// Paper-mode USDC sweep simulation (Matt's word 2026-12-19): a
// rehearsal of the live lane's "Take profit → USDC" button. The
// paper engine is never touched — but since 2026-12-20 (Matt's word,
// "Make the sim drop the cash tile when I sweep") the headline tiles
// show the book as if the swept profit had already left it (see
// simAdjustedFigures in render), so the rehearsal moves the same
// numbers the live sweep will. State lives on the runner (D1
// `papersim`, moved server-side 2026-12-20 at Matt's word so it
// follows him across devices; ported back onto the Dec 18 rollback
// 2026-12-22): applyBookPayload refreshes it from every /book
// payload's paperSim field, and the sweep/reset buttons POST
// sim-sweep / sim-reset intents. Sweepable is the book's official
// realized P&L (the /book view's realizedPnl, exit-verification
// adjusted) minus what the sim already swept; paperSweepableUsd
// clamps it at $0, and a book reset clears the server-side sim back
// to zero with the fresh book. Take-profit closes also auto-sweep
// on the runner (Matt's word 2026-12-22) — those land here with
// last.auto set, and the note below says so.
let paperUsdc = { totalSwept: 0, last: null, autoSweep: true }

// The sweepable total the amount input was last prefilled with;
// the input re-prefills whenever that total changes (a new trade
// banked more profit, or a sweep took some) — except while Matt is
// typing in it, so an edit is never clobbered mid-keystroke.
let paperUsdcPrefillFor = null

function renderPaperUsdc(view) {
  const strip = $("paper-usdc")
  if (!strip) return
  const realized = view && typeof view.realizedPnl === "number" ? view.realizedPnl : 0
  const sweepable = paperSweepableUsd(realized, paperUsdc.totalSwept)
  const amountInput = $("paper-usdc-amount")
  if (amountInput && paperUsdcPrefillFor !== sweepable && document.activeElement !== amountInput) {
    paperUsdcPrefillFor = sweepable
    amountInput.value = sweepable > 0 ? sweepable.toFixed(2) : ""
    amountInput.classList.remove("invalid")
  }
  $("paper-usdc-balance").textContent = money(paperUsdc.totalSwept)
  const btn = $("paper-usdc-sweep")
  if (btn) {
    btn.disabled = sweepable <= 0
    btn.textContent = sweepable > 0
      ? `Take profit → USDC (sim) (${money(sweepable)})`
      : "Take profit → USDC (sim)"
  }
  const unsweepBtn = $("paper-usdc-unsweep")
  if (unsweepBtn) {
    unsweepBtn.disabled = !(paperUsdc.totalSwept > 0)
    unsweepBtn.textContent = paperUsdc.totalSwept > 0
      ? `USDC → Cash (sim) (${money(paperUsdc.totalSwept)})`
      : "USDC → Cash (sim)"
  }
  const autoBtn = $("paper-usdc-autosweep")
  if (autoBtn) {
    autoBtn.setAttribute("aria-pressed", paperUsdc.autoSweep ? "true" : "false")
    autoBtn.textContent = paperUsdc.autoSweep ? "Auto-sweep: ON" : "Auto-sweep: OFF"
  }
  const note = $("paper-usdc-note")
  if (note) {
    note.textContent = paperUsdc.last
      ? paperUsdc.last.unsweep
        ? `Added back ${signedMoney(paperUsdc.last.amountUsd)} · ${when(paperUsdc.last.at)} (to cash) — rehearsal only: the paper engine is untouched — the Cash and Equity tiles show the book as if the swept profit had already left it.`
        : paperUsdc.last.auto
          ? `Auto-swept ${signedMoney(paperUsdc.last.amountUsd)} · ${when(paperUsdc.last.at)} (take profit) — rehearsal only: the paper engine is untouched — the Cash and Equity tiles show the book as if the swept profit had already left it.`
          : `Swept ${signedMoney(paperUsdc.last.amountUsd)} · ${when(paperUsdc.last.at)} — rehearsal only: the paper engine is untouched — the Cash and Equity tiles show the book as if the swept profit had already left it.`
      : "Rehearsal only: the paper engine is untouched — the Cash and Equity tiles show the book as if the swept profit had already left it."
  }
  const reset = $("paper-usdc-reset")
  if (reset) reset.hidden = !(paperUsdc.totalSwept > 0 || paperUsdc.last)
}

function sweepPaperProfit() {
  const realized = serverView && typeof serverView.realizedPnl === "number" ? serverView.realizedPnl : 0
  const sweepable = paperSweepableUsd(realized, paperUsdc.totalSwept)
  if (sweepable <= 0) return
  // Partial amounts (Matt's word 2026-12-19): sweep what the amount
  // input says, clamped to the sweepable total — never silently all
  // of it. An empty/invalid amount just flags the input.
  const amountInput = $("paper-usdc-amount")
  const amount = clampSweepAmountUsd(amountInput ? Number(amountInput.value) : Number.NaN, sweepable)
  if (amount <= 0) {
    if (amountInput) {
      amountInput.classList.add("invalid")
      amountInput.focus()
    }
    return
  }
  if (!window.confirm(`Sweep ${money(amount)} of realized profit from SOL to USDC? Paper sim — no real money moves.`)) return
  // The sim state is the runner's now: the sim-sweep intent updates
  // it server-side and the response's book payload carries the fresh
  // paperSim back into applyBookPayload.
  enqueue(async () => {
    try {
      const payload = await sendIntent({ type: "sim-sweep", amountUsd: amount })
      if (payload && payload.message) setMessage(payload.message)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The sim sweep didn't happen.", true)
    } finally {
      // The headline tiles carry the sim adjustment now, so a sweep
      // (or a reset) re-renders the whole account, not just the strip.
      showAccount()
    }
  })
}

// Add back USDC to cash (Matt's word 2026-12-22): the reverse of the
// sweep. Same amount input and clamping as the sweep, but against the
// sim balance (totalSwept) — never more than was swept. The runner's
// sim-unsweep intent drops totalSwept, so the Cash and Equity tiles
// rise by the same amount; the official record is untouched.
function unsweepPaperProfit() {
  const balance = paperUsdc.totalSwept
  if (!(balance > 0)) return
  const amountInput = $("paper-usdc-amount")
  const amount = clampSweepAmountUsd(amountInput ? Number(amountInput.value) : Number.NaN, balance)
  if (amount <= 0) {
    if (amountInput) {
      amountInput.classList.add("invalid")
      amountInput.focus()
    }
    return
  }
  if (!window.confirm(`Add back ${money(amount)} from USDC to cash? Paper sim — no real money moves.`)) return
  enqueue(async () => {
    try {
      const payload = await sendIntent({ type: "sim-unsweep", amountUsd: amount })
      if (payload && payload.message) setMessage(payload.message)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The sim add-back didn't happen.", true)
    } finally {
      showAccount()
    }
  })
}

// Auto-sweep toggle (Matt's word 2026-12-22: "How do I know if its
// on auto sweep or not we should have a toggle for it"). The flag
// lives on the runner's papersim doc, so the button reads the real
// state on every device. OFF stops new auto-sweeps (manual sweep
// still works); ON resumes for take-profits closing from that point
// on — the runner marks anything that closed while OFF as processed,
// so there is no catch-up sweep.
function togglePaperAutoSweep() {
  const enabled = !paperUsdc.autoSweep
  enqueue(async () => {
    try {
      const payload = await sendIntent({ type: "sim-autosweep", enabled })
      if (payload && payload.message) setMessage(payload.message)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The auto-sweep toggle didn't take.", true)
    } finally {
      showAccount()
    }
  })
}

function resetPaperUsdc() {
  enqueue(async () => {
    try {
      const payload = await sendIntent({ type: "sim-reset" })
      if (payload && payload.message) setMessage(payload.message)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The sim reset didn't happen.", true)
    } finally {
      showAccount()
    }
  })
}

function listingFilters(settings) {
  return {
    minLiquidityUsd: settings.newListingMinLiquidityUsd,
    minVolume24hUsd: settings.newListingMinVolume24hUsd,
    maxAgeDays: settings.newListingMaxAgeDays,
    freshCatch: settings.newListingFreshCatch,
    freshMaxAgeHours: settings.newListingFreshMaxAgeHours,
    freshMinLiquidityUsd: settings.newListingFreshMinLiquidityUsd,
  }
}



function listedAge(iso) {
  const ms = Date.now() - Date.parse(iso)
  if (!Number.isFinite(ms) || ms < 0) return "just listed"
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function compactUsd(value) {
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return money(value)
}

function renderListings() {
  const body = $("listing-body")
  const meta = $("listing-meta")
  if (!body || !meta || !account) return
  const autoNote = $("listing-auto-note")
  if (autoNote) {
    const settings = account.settings
    const amount = Number.isInteger(settings.newListingBuyUsd) ? String(settings.newListingBuyUsd) : settings.newListingBuyUsd.toFixed(2)
    const freshNote = settings.newListingFreshCatch
      ? ` Fresh catch on: coins listed within ${settings.newListingFreshMaxAgeHours}h with at least $${Number(settings.newListingFreshMinLiquidityUsd).toLocaleString("en-US")} liquidity need no volume floor.`
      : ""
    const autoBuyChains = Array.isArray(settings.newListingAutoBuyChains) ? settings.newListingAutoBuyChains : []
    const chainNote = autoBuyChains.length === 1 && autoBuyChains[0] === "solana"
      ? " Solana coins only — other chains are parked until the flip can trade them."
      : autoBuyChains.length > 0
        ? ` Auto-buy chains: ${autoBuyChains.join(", ")}.`
        : ""
    const cashReserve = Number(settings.newListingMinCashReserveUsd ?? 0)
    const reserveLabel = Number.isInteger(cashReserve) ? String(cashReserve) : cashReserve.toFixed(2)
    const reserveNote = cashReserve > 0
      ? ` Buys pause to keep at least $${reserveLabel} in cash.`
      : ""
    let statusNote = ""
    if (settings.newListingAutoBuy) {
      const target = settings.newListingHoldingsTarget
      const holdings = account.positions.length
      if (holdings >= target) {
        statusNote = ` All ${target} holdings are filled — when one sells, the next passing coin refills the slot right away.`
      } else if (account.cash < settings.newListingBuyUsd) {
        statusNote = ` ${holdings} of ${target} holdings filled — waiting on cash: ${money(account.cash)} free, and each buy needs $${amount}. A sell frees up room.`
      } else if (cashReserve > 0 && account.cash - settings.newListingBuyUsd < cashReserve) {
        statusNote = ` ${holdings} of ${target} holdings filled — buys are paused to protect the $${reserveLabel} cash reserve (${money(account.cash)} on hand). A sell frees up room.`
      } else {
        statusNote = ` ${holdings} of ${target} holdings — refilling with the next coins that pass the filters.`
      }
    }
    autoNote.textContent = settings.newListingAutoBuy
      ? `Auto-buy on: $${amount} per new coin, refilling to ${settings.newListingHoldingsTarget} holdings whenever a sell drops the book below ${settings.newListingHoldingsTarget} — no daily or hourly cap, around the clock.${chainNote}${reserveNote}${freshNote}${statusNote}`
      : "Auto-buy is off. Paper buy still works on each row."
  }
  const rows = filterListings(lastListings, listingFilters(account.settings), new Date())
  meta.textContent = rows.length
    ? `${listingNote} · ${rows.length} pass the filters`
    : `${listingNote} · none pass the filters`
  body.replaceChildren()
  if (!rows.length) {
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "No new listings clear the liquidity, volume, and age filters, or the fresh-catch lane."
    body.append(note)
    return
  }
  const held = new Set(account.positions.map((position) => position.coinId))
  for (const listing of rows) {
    const head = document.createElement("div")
    head.className = "stack-head"
    const coin = document.createElement("div")
    coin.className = "coin"
    const symbol = document.createElement("a")
    symbol.className = "symbol"
    symbol.textContent = listing.symbol
    symbol.href = listing.url
    symbol.target = "_blank"
    symbol.rel = "noreferrer"
    const name = document.createElement("span")
    name.className = "name"
    name.textContent = listing.name
    coin.append(symbol, name)
    if (passesFreshLane(listing, listingFilters(account.settings), new Date())) {
      const badge = document.createElement("span")
      badge.className = "badge"
      badge.textContent = "FRESH"
      coin.append(badge)
    }
    const button = document.createElement("button")
    button.type = "button"
    button.className = "ghost"
    button.dataset.buy = listing.id
    const owned = held.has(listing.id)
    button.disabled = owned || account.cash < 1
    button.textContent = owned ? "Held" : "Paper buy"
    head.append(coin, button)
    body.append(stackItem(head, [
      kvRow("Chain", `${listing.chain} · ${listing.exchange}`),
      kvRow("Listed", `${listedAge(listing.listedAt)} · ${when(listing.listedAt)}`),
      kvRow("Price", px(listing.price)),
      kvRow("24h", pct(listing.change24hPct), tone(listing.change24hPct)),
      kvRow("Liquidity", compactUsd(listing.liquidityUsd)),
      kvRow("Volume", compactUsd(listing.volume24hUsd)),
    ]))
  }
}

async function fetchListings() {
  try {
    const response = await fetch("/api/new", { headers: { accept: "application/json" } })
    let payload = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    if (!response.ok) throw new Error(payload && typeof payload.error === "string" ? payload.error : "Couldn't load new listings.")
    lastListings = Array.isArray(payload.listings) ? payload.listings : []
    const source = payload.source || "New listings"
    listingNote = `${source}${payload.stale ? " · cached" : ""} · ${ago(payload.fetchedAt)}`
    if (payload.warning) listingNote = `${payload.warning} ${listingNote}`
    return true
  } catch (error) {
    listingNote = error instanceof Error ? error.message : "Couldn't load new listings."
    return false
  }
}

let listingsInFlight = false
let listingsQueued = false

function setListingRefreshUi(loading) {
  const button = $("refresh-listings")
  if (button) {
    button.disabled = loading
    button.textContent = loading ? "Refreshing…" : "Refresh"
  }
  const all = $("refresh-all")
  if (all) {
    all.disabled = loading
    all.textContent = loading ? "Refreshing…" : "Refresh"
  }
}

function stampListingsUpdated() {
  const el = $("listing-updated")
  if (el) el.textContent = `Updated ${formatPacificClock(new Date())}`
}

function requestListingsRefresh(extra = {}) {
  if (listingsInFlight || listingsQueued) return
  listingsQueued = true
  enqueue(() => refreshBook({ announce: false, listings: true, ...extra }))
}

async function refreshBook(options = {}) {
  const announce = options.announce === true
  const refreshListings = options.listings !== false
  if (refreshListings) {
    if (listingsInFlight) {
      listingsQueued = false
      return
    }
    listingsQueued = false
    listingsInFlight = true
    setListingRefreshUi(true)
  }
  let listingsOk = false
  try {
    if (refreshListings) listingsOk = await fetchListings()
    await fetchBook()
    showAccount()
    void fetchPicks()
    if (refreshListings && listingsOk) stampListingsUpdated()
    if (announce) setMessage("")
  } catch (error) {
    const warning = error instanceof Error && error.message ? error.message : "Couldn't reach the DayDip book."
    setMessage(warning, true)
    showAccount()
  } finally {
    if (refreshListings) {
      listingsInFlight = false
      setListingRefreshUi(false)
    }
  }
}

function tickClock() {
  $("clock").textContent = formatPacificClock(new Date())
  paintNextBuy()
}

$("settings").addEventListener("input", () => {
  settingsDirty = true
})

$("settings").addEventListener("submit", (event) => {
  event.preventDefault()
  const form = event.currentTarget
  const clock = /^(\d{1,2}):(\d{2})$/.exec(form.dayStart.value.trim())
  const hour = clock ? Number(clock[1]) : NaN
  const minute = clock ? Number(clock[2]) : NaN
  if (!clock || hour > 23 || minute > 59) {
    setMessage("Day start must be HH:MM in Pacific time, like 00:00.", true)
    return
  }
  if (!account) {
    setMessage("The book is still loading — give it a second and try again.", true)
    return
  }
  const patch = {
    watchlistSize: Number(form.watchlistSize.value),
    pickCount: Number(form.pickCount.value),
    dollarsPerDay: Number(form.dollarsPerDay.value),
    takeProfitPct: Number(form.takeProfitPct.value),
    stopLossPct: Number(form.stopLossPct.value),
    dayStartHour: hour,
    dayStartMinute: minute,
    autoRun: form.autoRun.checked,
    endOfDaySell: form.endOfDaySell.checked,
    startingBalance: Number(form.startingBalance.value),
  }
  const updated = updateSettings(account.settings, patch)
  if (!updated.settings) {
    setMessage(updated.error || "Invalid settings.", true)
    return
  }
  enqueue(async () => {
    busy = true
    try {
      const payload = await sendIntent({ type: "settings", patch })
      settingsDirty = false
      setMessage(payload.message || "Settings saved.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Settings didn't save.", true)
    } finally {
      busy = false
      showAccount()
    }
  })
})

$("run").addEventListener("click", () => {
  enqueue(async () => {
    busy = true
    showAccount()
    try {
      const payload = await sendIntent({ type: "run-picks" })
      setMessage(payload.message || "Daily picks run.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The picks run didn't happen.", true)
    } finally {
      busy = false
      showAccount()
    }
  })
})

$("refresh").addEventListener("click", () => {
  enqueue(async () => {
    busy = true
    $("refresh").disabled = true
    try {
      await refreshBook({ announce: true })
    } finally {
      busy = false
      $("refresh").disabled = false
      showAccount()
    }
  })
})

$("paper-usdc-sweep").addEventListener("click", () => sweepPaperProfit())
$("paper-usdc-unsweep").addEventListener("click", () => unsweepPaperProfit())
$("paper-usdc-autosweep").addEventListener("click", () => togglePaperAutoSweep())
$("paper-usdc-reset").addEventListener("click", () => resetPaperUsdc())

$("reset").addEventListener("click", () => {
  if (!window.confirm("Reset the paper account? Open positions and trade history will be cleared.")) return
  enqueue(async () => {
    busy = true
    try {
      const payload = await sendIntent({ type: "reset" })
      settingsDirty = false
      setMessage(payload.message || "Paper account reset.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The reset didn't happen.", true)
    } finally {
      busy = false
      showAccount()
    }
  })
})

$("picks-body").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  button.disabled = true
  sendIntent({ type: "sell", positionId: button.dataset.sell })
    .then((payload) => setMessage(payload.message || "Sold."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
    .finally(() => showAccount())
})

$("quick-sell").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  button.disabled = true
  sendIntent({ type: "sell", positionId: button.dataset.sell })
    .then((payload) => setMessage(payload.message || "Sold."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
    .finally(() => showAccount())
})

$("np-grid").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-pick-buy]")
  if (!button || button.disabled) return
  const pick = (serverPicks?.picks || []).find((row) => row.coinId === button.dataset.pickBuy)
  if (!pick) return
  button.disabled = true
  sendIntent({
    type: "buy",
    listing: {
      id: pick.coinId,
      symbol: pick.symbol,
      name: pick.name,
      price: pick.price,
    },
  })
    .then((payload) => setMessage(payload.message || "Bought."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The buy didn't happen.", true))
    .finally(() => showAccount())
})

$("listing-body").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-buy]")
  if (!button || button.disabled) return
  const listing = lastListings.find((row) => row.id === button.dataset.buy)
  if (!listing) return
  button.disabled = true
  sendIntent({
    type: "buy",
    listing: {
      id: listing.id,
      symbol: listing.symbol,
      name: listing.name,
      price: listing.price,
      chain: listing.chain,
      exchange: listing.exchange,
    },
  })
    .then((payload) => setMessage(payload.message || "Bought."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The buy didn't happen.", true))
    .finally(() => showAccount())
})


window.addEventListener("resize", () => {
  if (lastState) drawChart(lastState)
})

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") requestListingsRefresh()
})

window.addEventListener("pageshow", (event) => {
  if (event.persisted) requestListingsRefresh()
})

tickClock()
setInterval(tickClock, 1000)
setMessage("Loading the server book…")
enqueue(() => refreshBook({ announce: true }))
setInterval(() => {
  if (document.visibilityState === "visible") enqueue(() => refreshBook({ announce: false, listings: false }))
}, 20_000)
setInterval(() => {
  if (document.visibilityState === "visible") requestListingsRefresh()
}, 60_000)

$("refresh-listings").addEventListener("click", () => requestListingsRefresh())
$("refresh-all").addEventListener("click", () => requestListingsRefresh({ announce: true }))

document.querySelectorAll("#picks-table .sort").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.sort
    if (holdingsSort.key === key) holdingsSort = { key, dir: holdingsSort.dir === 1 ? -1 : 1 }
    else holdingsSort = { key, dir: key === "coin" || key === "chain" ? 1 : -1 }
    try { localStorage.setItem("daydip-holdings-sort", JSON.stringify(holdingsSort)) } catch (e) {}
    if (lastState) renderPicks(lastState)
  })
})
$("holdings-newest").addEventListener("click", () => {
  holdingsSort = { key: "newest", dir: -1 }
  try { localStorage.setItem("daydip-holdings-sort", JSON.stringify(holdingsSort)) } catch (e) {}
  if (lastState) renderPicks(lastState)
})

// Today's cheap picks live behind a toggle — manual buys of regular coins
// are an occasional tool, not part of the main flow. Collapsed by default;
// the choice persists per browser.
const picksToggle = $("picks-toggle")
const picksPanel = $("picks-panel")
function paintPicksToggle() {
  const open = !picksPanel.hidden
  picksToggle.textContent = open ? "Hide picks" : "Manual buys — show picks"
  picksToggle.setAttribute("aria-expanded", open ? "true" : "false")
}
try {
  if (localStorage.getItem("daydip-picks-open") === "1") picksPanel.hidden = false
} catch (e) {}
paintPicksToggle()
picksToggle.addEventListener("click", () => {
  picksPanel.hidden = !picksPanel.hidden
  try { localStorage.setItem("daydip-picks-open", picksPanel.hidden ? "0" : "1") } catch (e) {}
  paintPicksToggle()
})

// Settings live behind a toggle the same way — collapsed by default;
// the choice persists per browser.
const settingsToggle = $("settings-toggle")
const settingsPanel = $("settings-panel")
if (settingsToggle && settingsPanel) {
  const paintSettingsToggle = () => {
    const open = !settingsPanel.hidden
    settingsToggle.textContent = open ? "Hide settings" : "Show settings"
    settingsToggle.setAttribute("aria-expanded", open ? "true" : "false")
  }
  try {
    if (localStorage.getItem("daydip-settings-open") === "1") settingsPanel.hidden = false
  } catch (e) {}
  paintSettingsToggle()
  settingsToggle.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden
    try { localStorage.setItem("daydip-settings-open", settingsPanel.hidden ? "0" : "1") } catch (e) {}
    paintSettingsToggle()
  })
}

// The strategy explainer block lives behind a toggle the same way —
// collapsed by default; the choice persists per browser.
const strategyToggle = $("strategy-toggle")
const strategyPanel = $("strategy-panel")
if (strategyToggle && strategyPanel) {
  const paintStrategyToggle = () => {
    const open = !strategyPanel.hidden
    strategyToggle.textContent = open ? "Hide strategy" : "Show strategy"
    strategyToggle.setAttribute("aria-expanded", open ? "true" : "false")
  }
  try {
    if (localStorage.getItem("daydip-strategy-open") === "1") strategyPanel.hidden = false
  } catch (e) {}
  paintStrategyToggle()
  strategyToggle.addEventListener("click", () => {
    strategyPanel.hidden = !strategyPanel.hidden
    try { localStorage.setItem("daydip-strategy-open", strategyPanel.hidden ? "0" : "1") } catch (e) {}
    paintStrategyToggle()
  })
}

// Every main section card (My holdings, New listings, Closed trades,
// Scorecard, Equity) collapses behind its Hide/Show button; sections
// start open and the choice persists per browser.
for (const btn of document.querySelectorAll("[data-collapse]")) {
  const key = btn.getAttribute("data-collapse")
  const panel = $(`collapse-${key}`)
  if (!key || !panel) continue
  const paint = () => {
    const open = !panel.hidden
    btn.textContent = open ? "Hide" : "Show"
    btn.setAttribute("aria-expanded", open ? "true" : "false")
  }
  try {
    if (localStorage.getItem(`daydip-collapse-${key}`) === "closed") panel.hidden = true
  } catch (e) {}
  paint()
  btn.addEventListener("click", () => {
    panel.hidden = !panel.hidden
    try { localStorage.setItem(`daydip-collapse-${key}`, panel.hidden ? "closed" : "open") } catch (e) {}
    paint()
  })
}

const themeToggle = $("theme-toggle")
function paintThemeButton() {
  themeToggle.textContent = document.documentElement.dataset.theme === "light" ? "🌙 Dark" : "☀️ Light"
}
themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light"
  if (next === "dark") delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = next
  try { localStorage.setItem("daydip-theme", next) } catch (e) {}
  paintThemeButton()
})
paintThemeButton()
