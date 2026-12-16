import { present } from "/lib/view.js"
import { updateSettings } from "/lib/settings.js"
import { formatPacificClock, formatPacificStamp, nextBuyLine } from "/lib/tradingDay.js"
import { coinsFromListings, filterListings, passesFreshLane } from "/lib/listings.js"
import { autoBuyNewListings, buyNewListing, noteListingMarks, sellPosition } from "/lib/paper.js"
import { auditTrades, isSuspectPrint, summarizeTrades, tradeLane } from "/lib/scorecard.js"
import { PaperOrderRouter } from "/lib/exchange/router.js"
import {
  STORAGE_KEY,
  accountFromStorage,
  applySnapshot,
  describeTick,
  noteFeedError,
  resetStoredAccount,
  snapshotFromPayload,
} from "/lib/clientAccount.js"

const $ = (id) => document.getElementById(id)

const REASONS = {
  take_profit: "Take profit",
  stop_loss: "Stop loss",
  end_of_day: "End of day",
  manual: "Sold",
}

let settingsDirty = false
let listingDirty = false
let lastState = null
let lastListings = []
let listingNote = "Waiting for newly listed pools."
let busy = false
const paperRouter = new PaperOrderRouter()
const newId = () => crypto.randomUUID()
let account = loadAccount()
let chain = Promise.resolve()

function loadAccount() {
  try {
    return accountFromStorage(localStorage.getItem(STORAGE_KEY))
  } catch {
    return accountFromStorage(null)
  }
}

function saveAccount(next) {
  account = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    setMessage("This browser blocked saving the paper account.", true)
  }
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
  paint("BTC", btc)
  paint("ETH", eth)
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

function isPick(position) {
  return position.source === "manual" || position.source === "new-listing-auto"
}

function holdingBadge(source) {
  if (source === "new-listing-auto") return "Auto · New"
  if (source === "manual") return "Mine"
  return "Auto"
}

const HOLDING_SORT_LABELS = { coin: "Coin", chain: "Chain", qty: "Qty", entry: "Entry", last: "Last", value: "Value", pnl: "P&L", stop: "Stop", target: "Target" }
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
    const tr = document.createElement("tr")
    const coin = document.createElement("td")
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
    const where = [position.chain, position.exchange].filter(Boolean).join(" · ") || "—"
    const last = document.createElement("td")
    last.className = "num"
    last.textContent = position.priceStale ? `${px(position.lastPrice)} · price stale` : px(position.lastPrice)
    const pnl = document.createElement("td")
    pnl.className = `num ${tone(position.unrealizedPnl)}`
    pnl.textContent = `${signedMoney(position.unrealizedPnl)} (${pct(position.unrealizedPct)})`
    const sell = document.createElement("td")
    const button = document.createElement("button")
    button.type = "button"
    button.className = "ghost"
    button.dataset.sell = position.id
    button.textContent = "Sell"
    sell.append(button)
    tr.append(
      coin,
      cell(where),
      cell(qty(position.qty), "num"),
      cell(px(position.entryPrice), "num"),
      last,
      cell(money(position.valueUsd), "num"),
      pnl,
      cell(px(position.stopLossPrice), "num"),
      cell(px(position.takeProfitPrice), "num"),
      sell,
    )
    body.append(tr)
  }
}

function renderTrades(state) {
  const body = $("trade-body")
  body.replaceChildren()
  const rows = state.trades || []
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

function renderScorecard(state) {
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
  if (audit.flagged.length) {
    const clean = audit.clean
    summary.textContent += ` — Official record (suspect prints excluded): ${clean.count} closed · ${clean.wins}–${clean.losses} · win rate ${clean.winRatePct == null ? "—" : `${clean.winRatePct.toFixed(1)}%`} · realized ${signedMoney(clean.totalPnlUsd)}`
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
    const big = document.createElement("div")
    big.className = `score-pct ${tone(trade.pnlUsd)}`
    big.textContent = pct(trade.pnlPct)
    const prices = document.createElement("div")
    prices.className = "score-line"
    prices.textContent = `In $${px(trade.entryPrice)} → Out $${px(trade.exitPrice)}`
    const amounts = document.createElement("div")
    amounts.className = "score-line"
    amounts.textContent = `Bought ${money(trade.costUsd)} → Sold ${money(trade.proceedsUsd)} · ${signedMoney(trade.pnlUsd)}`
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
  $("chart-meta").textContent = `Paper equity ${money(points[points.length - 1].equity)} · started at ${money(points[0].equity)}`
}

function render(state) {
  lastState = state
  $("strategy").textContent = state.strategy || ""
  $("cash").textContent = money(state.cash)
  $("equity").textContent = money(state.equity)
  const pnl = $("pnl")
  pnl.className = `stat ${tone(state.totalPnl)}`
  pnl.replaceChildren()
  const pnlArrow = document.createElement("span")
  pnlArrow.className = "pnl-arrow"
  pnlArrow.textContent = state.totalPnl > 0 ? "▲" : state.totalPnl < 0 ? "▼" : "•"
  const pnlPct = document.createElement("span")
  pnlPct.className = "pnl-pct"
  const startBalance = state.settings?.startingBalance || 100
  pnlPct.textContent = ` (${pct((state.totalPnl / startBalance) * 100)})`
  pnl.append(pnlArrow, document.createTextNode(` ${signedMoney(state.totalPnl)}`), pnlPct)
  $("pnl-split").textContent = `Realized ${signedMoney(state.realizedPnl)} · open ${signedMoney(state.unrealizedPnl)}`
  const rawLine = $("raw-line")
  if (state.quarantinedUsd) {
    const q = state.quarantinedUsd
    rawLine.hidden = false
    rawLine.textContent = `Including suspect prints: cash ${money(state.cash + q)} · equity ${money(state.equity + q)} · P&L ${signedMoney(state.totalPnl + q)} — ${signedMoney(q)} quarantined from ${state.suspectCount} flagged trade${state.suspectCount === 1 ? "" : "s"}. The headline numbers above are the official record.`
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
    ? "New listings buy themselves while this page is open — no daily run."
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
  renderTicker(state)
  renderWatch(state)
  renderPicks(state)
  renderTrades(state)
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
      enqueue(() => tick({ announce: true }))
    }, delay + 500)
  }
}

function showAccount() {
  render(present(account))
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

function asBuys(listings) {
  return listings.map((listing) => ({
    coinId: listing.id,
    symbol: listing.symbol,
    name: listing.name,
    price: listing.price,
    chain: listing.chain,
    exchange: listing.exchange,
  }))
}

async function fetchHeldQuotes(ids) {
  if (!ids.length) return []
  try {
    const response = await fetch(`/api/quotes?ids=${encodeURIComponent(ids.join(","))}`, { headers: { accept: "application/json" } })
    const payload = await response.json()
    if (!response.ok || !Array.isArray(payload.quotes)) return []
    return payload.quotes.filter((quote) => quote && typeof quote.id === "string" && typeof quote.price === "number" && quote.price > 0)
  } catch {
    return []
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

function fillListingSettings(settings) {
  if (listingDirty) return
  $("listing-liquidity").value = settings.newListingMinLiquidityUsd
  $("listing-volume").value = settings.newListingMinVolume24hUsd
  $("listing-age").value = settings.newListingMaxAgeDays
  $("listing-buy").value = settings.newListingBuyUsd
  $("listing-auto").checked = settings.newListingAutoBuy
  $("listing-count").value = settings.newListingAutoCount
  if ($("listing-per-hour")) $("listing-per-hour").value = settings.newListingMaxPerHour
  if ($("listing-fresh")) $("listing-fresh").checked = settings.newListingFreshCatch
  if ($("listing-fresh-age")) $("listing-fresh-age").value = settings.newListingFreshMaxAgeHours
  if ($("listing-fresh-liquidity")) $("listing-fresh-liquidity").value = settings.newListingFreshMinLiquidityUsd
}

function renderListings() {
  const body = $("listing-body")
  const meta = $("listing-meta")
  if (!body || !meta || !account) return
  fillListingSettings(account.settings)
  const autoNote = $("listing-auto-note")
  if (autoNote) {
    const settings = account.settings
    const amount = Number.isInteger(settings.newListingBuyUsd) ? String(settings.newListingBuyUsd) : settings.newListingBuyUsd.toFixed(2)
    const freshNote = settings.newListingFreshCatch
      ? ` Fresh catch on: coins listed within ${settings.newListingFreshMaxAgeHours}h with at least $${Number(settings.newListingFreshMinLiquidityUsd).toLocaleString("en-US")} liquidity need no volume floor.`
      : ""
    let statusNote = ""
    if (settings.newListingAutoBuy) {
      const ptFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" })
      const todayKey = ptFormat.format(new Date())
      const autoBuys = [...account.positions, ...account.trades].filter((entry) => entry.source === "new-listing-auto")
      const boughtToday = autoBuys.filter((entry) => ptFormat.format(new Date(entry.openedAt)) === todayKey)
      const hourAgo = Date.now() - 3_600_000
      const boughtLastHour = autoBuys.filter((entry) => new Date(entry.openedAt).getTime() > hourAgo)
      if (boughtToday.length >= settings.newListingAutoCount) {
        statusNote = ` All ${settings.newListingAutoCount} of today's auto-buys are in — it starts again tomorrow.`
      } else if (boughtLastHour.length >= settings.newListingMaxPerHour) {
        statusNote = ` Pacing: ${boughtLastHour.length} buys in the last hour (max ${settings.newListingMaxPerHour} per hour) — the next slot opens as the oldest of those passes the one-hour mark.`
      } else if (account.cash < settings.newListingBuyUsd) {
        statusNote = ` Waiting on cash: ${money(account.cash)} free, and each buy needs $${amount}. A sell frees up room.`
      } else {
        statusNote = ` ${boughtToday.length} of ${settings.newListingAutoCount} buys used today — watching for the next coin that passes the filters.`
      }
    }
    autoNote.textContent = settings.newListingAutoBuy
      ? `Auto-buy on: $${amount} per new coin, up to ${settings.newListingAutoCount} a day, max ${settings.newListingMaxPerHour} per hour, while this page is open.${freshNote}${statusNote}`
      : "Auto-buy is off. Paper buy still works on each row while this page is open."
  }
  const rows = filterListings(lastListings, listingFilters(account.settings), new Date())
  meta.textContent = rows.length
    ? `${listingNote} · ${rows.length} pass the filters`
    : `${listingNote} · none pass the filters`
  body.replaceChildren()
  if (!rows.length) {
    const tr = document.createElement("tr")
    tr.append(cell("No new listings clear the liquidity, volume, and age filters, or the fresh-catch lane.", "empty"))
    tr.firstChild.colSpan = 8
    body.append(tr)
    return
  }
  const held = new Set(account.positions.map((position) => position.coinId))
  for (const listing of rows) {
    const tr = document.createElement("tr")
    const coin = document.createElement("td")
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
    const where = document.createElement("td")
    where.textContent = `${listing.chain} · ${listing.exchange}`
    const whenListed = document.createElement("td")
    whenListed.textContent = `${listedAge(listing.listedAt)} · ${when(listing.listedAt)}`
    const buy = document.createElement("td")
    const button = document.createElement("button")
    button.type = "button"
    button.className = "ghost"
    button.dataset.buy = listing.id
    const owned = held.has(listing.id)
    button.disabled = owned || account.cash < 1
    button.textContent = owned ? "Held" : "Paper buy"
    buy.append(button)
    tr.append(
      coin,
      where,
      whenListed,
      cell(px(listing.price), "num"),
      cell(pct(listing.change24hPct), `num ${tone(listing.change24hPct)}`),
      cell(compactUsd(listing.liquidityUsd), "num"),
      cell(compactUsd(listing.volume24hUsd), "num"),
      buy,
    )
    body.append(tr)
  }
}

let listingReadCounts = new Map()
let confirmedListingIds = new Set()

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
    // Entry guard: a coin is confirmed once it has shown a real
    // (nonzero) price on 2 feed reads. Confirmation is sticky for the
    // session — the listings window churns, and a coin that blips out
    // for one read must not lose its confirmation and start over.
    const currentIds = new Set(lastListings.filter((listing) => listing.price > 0).map((listing) => listing.id))
    for (const id of currentIds) {
      const reads = (listingReadCounts.get(id) ?? 0) + 1
      listingReadCounts.set(id, reads)
      if (reads >= 2) confirmedListingIds.add(id)
    }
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
  enqueue(() => tick({ announce: false, listings: true, ...extra }))
}

async function tick(options = {}) {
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
  const before = account
  let listingsOk = false
  try {
    if (refreshListings) listingsOk = await fetchListings()
    const response = await fetch("/api/market", { headers: { accept: "application/json" } })
    let payload = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    if (!response.ok) {
      const message = payload && typeof payload.error === "string" ? payload.error : "Couldn't reach the price feed."
      throw new Error(message)
    }
    const snapshot = snapshotFromPayload(payload)
    const heldIds = before.positions.filter(isPick).map((position) => position.coinId)
    const listedIds = new Set(lastListings.map((listing) => listing.id))
    const quotes = await fetchHeldQuotes(heldIds.filter((id) => !listedIds.has(id)))
    const extras = [
      ...coinsFromListings(lastListings),
      ...quotes.map((quote) => ({
        coinId: quote.id,
        symbol: quote.id,
        name: quote.id,
        price: quote.price,
        marketCap: 0,
        change24hPct: 0,
        avg7d: quote.price,
        historyPoints: 1,
      })),
    ]
    if (extras.length) snapshot.coins = [...snapshot.coins, ...extras]
    const freshIds = new Set([
      ...lastListings.filter((listing) => listing.price > 0).map((listing) => listing.id),
      ...quotes.map((quote) => quote.id),
    ])
    let outcome = applySnapshot(before, snapshot, new Date(), {
      forceRun: options.forceRun === true,
    })
    outcome = { ...outcome, state: noteListingMarks(outcome.state, freshIds) }
    let auto = { bought: [] }
    if (refreshListings) {
      const filters = listingFilters(outcome.state.settings)
      const filtered = filterListings(lastListings, filters, new Date())
      // Fresh-lane fast-track: a just-listed coin passing the fresh lane
      // already shows a real price and real liquidity, so it may be
      // bought on first sighting instead of waiting out the guard.
      const eligibleIds = new Set(confirmedListingIds)
      for (const listing of filtered) {
        if (listing.price > 0 && passesFreshLane(listing, filters, new Date())) eligibleIds.add(listing.id)
      }
      auto = autoBuyNewListings(outcome.state, asBuys(filtered), new Date(), newId, paperRouter, eligibleIds)
      outcome = { state: auto.state, run: outcome.run }
    }
    saveAccount(outcome.state)
    const autoText = auto.bought.length
      ? `Paper bought ${auto.bought.length} new listing${auto.bought.length === 1 ? "" : "s"}: ${auto.bought.join(", ")}.`
      : ""
    const text = describeTick(before, outcome, { announceRun: announce })
    if (autoText && text) setMessage(`${autoText} ${text}`, outcome.run?.ok === false)
    else if (autoText) setMessage(autoText)
    else if (text) setMessage(text, outcome.run?.ok === false)
    else if (announce && outcome.state.lastWarning) setMessage(outcome.state.lastWarning, true)
    else if (announce) setMessage("")
    else if (!outcome.state.lastWarning && $("message").classList.contains("bad")) setMessage("")
    showAccount()
    if (refreshListings && listingsOk) stampListingsUpdated()
  } catch (error) {
    const warning = error instanceof Error && error.message ? error.message : "Couldn't reach the price feed."
    saveAccount(noteFeedError(before, warning))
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
  const updated = updateSettings(account.settings, {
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
  })
  if (!updated.settings) {
    setMessage(updated.error || "Invalid settings.", true)
    return
  }
  enqueue(async () => {
    busy = true
    settingsDirty = false
    saveAccount({ ...account, settings: updated.settings })
    setMessage("Settings saved.")
    showAccount()
    try {
      await tick({ announce: true })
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
      await tick({ forceRun: true, announce: true })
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
      await tick({ announce: true })
    } finally {
      busy = false
      $("refresh").disabled = false
      showAccount()
    }
  })
})

$("reset").addEventListener("click", () => {
  if (!window.confirm("Reset the paper account? Open positions and trade history will be cleared.")) return
  enqueue(async () => {
    busy = true
    settingsDirty = false
    listingDirty = false
    saveAccount(resetStoredAccount(account, new Date()))
    setMessage("Paper account reset.")
    showAccount()
    try {
      await tick({ announce: true })
    } finally {
      busy = false
      showAccount()
    }
  })
})

function commitListingSettings() {
  const updated = updateSettings(account.settings, {
    newListingMinLiquidityUsd: Number($("listing-liquidity").value),
    newListingMinVolume24hUsd: Number($("listing-volume").value),
    newListingMaxAgeDays: Number($("listing-age").value),
    newListingBuyUsd: Number($("listing-buy").value),
    newListingAutoBuy: $("listing-auto").checked,
    newListingAutoCount: Number($("listing-count").value),
    newListingMaxPerHour: $("listing-per-hour") ? Number($("listing-per-hour").value) : account.settings.newListingMaxPerHour,
    newListingFreshCatch: $("listing-fresh") ? $("listing-fresh").checked : account.settings.newListingFreshCatch,
    newListingFreshMaxAgeHours: $("listing-fresh-age") ? Number($("listing-fresh-age").value) : account.settings.newListingFreshMaxAgeHours,
    newListingFreshMinLiquidityUsd: $("listing-fresh-liquidity") ? Number($("listing-fresh-liquidity").value) : account.settings.newListingFreshMinLiquidityUsd,
  })
  if (!updated.settings) {
    setMessage(updated.error || "Invalid new-listing settings.", true)
    return
  }
  listingDirty = false
  saveAccount({ ...account, settings: updated.settings })
  showAccount()
}

for (const id of ["listing-liquidity", "listing-volume", "listing-age", "listing-buy", "listing-count", "listing-per-hour", "listing-fresh-age", "listing-fresh-liquidity"]) {
  const el = $(id)
  if (!el) continue
  el.addEventListener("input", () => {
    listingDirty = true
  })
  el.addEventListener("change", () => commitListingSettings())
}
$("listing-auto").addEventListener("change", () => commitListingSettings())
if ($("listing-fresh")) $("listing-fresh").addEventListener("change", () => commitListingSettings())

$("picks-body").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  const result = sellPosition(account, button.dataset.sell, new Date(), newId, paperRouter)
  if (result.sold) saveAccount(result.state)
  setMessage(result.message, !result.sold)
  showAccount()
})

$("listing-body").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-buy]")
  if (!button || button.disabled) return
  const listing = lastListings.find((row) => row.id === button.dataset.buy)
  if (!listing) return
  const result = buyNewListing(account, {
    coinId: listing.id,
    symbol: listing.symbol,
    name: listing.name,
    price: listing.price,
    chain: listing.chain,
    exchange: listing.exchange,
    source: "manual",
  }, account.settings.newListingBuyUsd, new Date(), newId, paperRouter)
  if (result.bought) saveAccount(result.state)
  setMessage(result.message, !result.bought)
  showAccount()
})

window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY) return
  account = accountFromStorage(event.newValue)
  settingsDirty = false
  listingDirty = false
  showAccount()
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
if (account.lastQuoteAt || account.positions.length || account.trades.length) showAccount()
requestListingsRefresh({ announce: true })
setInterval(() => {
  if (document.visibilityState === "visible") enqueue(() => tick({ announce: false, listings: false }))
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
