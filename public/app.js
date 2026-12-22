import { updateSettings } from "/lib/settings.js"
import { dailyLedger, eraSummary, formatPacificClock, formatPacificStamp, nextBuyLine } from "/lib/tradingDay.js"
import { filterListings, passesFreshLane } from "/lib/listings.js"
import { auditTrades, clampSweepAmountUsd, isSuspectPrint, paperSweepableUsd, rideLaneSummary, simAdjustedFigures, solEquivalent, splitRecord, summarizeTrades, tradeLane } from "/lib/scorecard.js"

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
  // The paper USDC sim state lives on the runner now (D1 `papersim`,
  // served as paperSim on every /book payload — Matt's word
  // 2026-12-20) so it follows him across devices.
  if (payload && payload.paperSim) {
    const sim = payload.paperSim
    const totalSwept = Number.isFinite(sim.totalSwept) && sim.totalSwept > 0 ? sim.totalSwept : 0
    const last = sim.last && Number.isFinite(sim.last.amountUsd) && typeof sim.last.at === "string"
      ? { amountUsd: sim.last.amountUsd, at: sim.last.at, ...(sim.last.auto === true ? { auto: true } : {}) }
      : null
    paperUsdc = { totalSwept, last }
  }
}

// Pipeline strip (2026-12-21, Matt's word): when holdings are empty
// the book looks idle even while the prescreen pipeline is working.
// The strip lives in My holdings and reports the watchlist size, how
// many remembered listings are still aging to the fresh floor, how
// many have matured into the re-check pool, and the entry screen's
// last-hour verdicts \u2014 all from the runner's public /watchlist and
// /screen docs. Best-effort: any fetch failure just hides the strip.
let pipelineData = { watchlist: null, screen: null }

async function fetchPipeline() {
  const get = (path) =>
    fetch(`${RUNNER}${path}`, { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
  const [watchlist, screen] = await Promise.all([get("/watchlist"), get("/screen")])
  pipelineData = { watchlist, screen }
  renderPipeline()
}

function renderPipeline() {
  const el = $("pipeline-note")
  if (!el) return
  const wl = pipelineData.watchlist
  const settings = (lastState && lastState.settings) || {}
  if (!wl || !Array.isArray(wl.items) || settings.newListingFreshCatch !== true) {
    el.hidden = true
    return
  }
  const floorAge = Number(settings.newListingFreshMinAgeMinutes) || 30
  const buyFloor = Number(settings.newListingFreshMinLiquidityUsd) || 5000
  const watching = wl.items.length
  const aging = wl.items.filter((i) => (i.ageMinutes ?? 0) < floorAge).length
  const matured = watching - aging
  // Alive (2026-12-21, Matt's word): matured alone overstates pending
  // \u2014 most matured pools drain under the buy floor within the
  // hour. Alive = matured AND still at/above the buy floor at the
  // runner's latest re-check AND not already bought AND not refused
  // by the entry screen in the last hour.
  const sc = pipelineData.screen
  const hourAgo = Date.now() - 3_600_000
  const recent = sc && Array.isArray(sc.items) ? sc.items.filter((i) => Date.parse(i.at) >= hourAgo) : []
  const refusedIds = new Set(recent.filter((i) => i.verdict === "refuse").map((i) => i.coinId))
  const seenIds = new Set(
    [...((lastState && lastState.positions) || []), ...((lastState && lastState.trades) || [])].map((x) => x.coinId),
  )
  const alive = wl.items.filter(
    (i) =>
      (i.ageMinutes ?? 0) >= floorAge &&
      typeof i.lastLiquidityUsd === "number" &&
      i.lastLiquidityUsd >= buyFloor &&
      !seenIds.has(i.id) &&
      !refusedIds.has(i.id),
  ).length
  let text = `Pipeline: watching ${watching} young listing${watching === 1 ? "" : "s"} \u00b7 ${aging} still aging to the ${floorAge}-min floor \u00b7 ${matured} matured \u00b7 ${alive} alive at $${buyFloor.toLocaleString("en-US")}+`
  if (recent.length) {
    const refused = recent.filter((i) => i.verdict === "refuse").length
    const deferred = recent.filter((i) => i.verdict === "defer").length
    text += ` \u00b7 screen last hour: ${refused} refused \u00b7 ${deferred} deferred`
  }
  el.textContent = text
  el.hidden = false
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

function renderPicks(state) {
  const body = $("picks-body")
  if (!body) return
  noteNewBuys(state.positions || [])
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

// Trade pops (Matt's word 2026-12-18): when a buy lands or a trade
// closes, a small $ bubble floats up in the corner naming the coin.
// Suspect prints and NO EXIT trades never pop on the close side —
// they are not real closes in the official record. The first render
// seeds silently.
const seenClosedTradeIds = new Set()
let closedTradesSeeded = false
const seenPositionIds = new Set()
let positionsSeeded = false
function popBubble(cls, text) {
  const host = $("trade-pops")
  if (!host) return
  while (host.children.length >= 8) host.firstChild.remove()
  const el = document.createElement("div")
  el.className = `trade-pop ${cls}`
  const coin = document.createElement("span")
  coin.className = "trade-pop-coin"
  coin.textContent = "$"
  const label = document.createElement("span")
  label.textContent = text
  el.append(coin, label)
  host.append(el)
  setTimeout(() => el.remove(), 30000)
}
function noteClosedTrades(trades) {
  const fresh = []
  for (const trade of trades || []) {
    if (!trade.id || seenClosedTradeIds.has(trade.id)) continue
    seenClosedTradeIds.add(trade.id)
    if (closedTradesSeeded && !isSuspectPrint(trade) && trade.flipReal !== false) fresh.push(trade)
  }
  closedTradesSeeded = true
  fresh.slice(-8).forEach((trade, i) => setTimeout(
    () => popBubble(trade.pnlUsd > 0 ? "up" : trade.pnlUsd < 0 ? "down" : "", `${trade.symbol} closed ${signedMoney(trade.pnlUsd)}`),
    i * 250,
  ))
}
function noteNewBuys(positions) {
  const fresh = []
  for (const position of positions || []) {
    if (!position.id || seenPositionIds.has(position.id)) continue
    seenPositionIds.add(position.id)
    if (positionsSeeded) fresh.push(position)
  }
  positionsSeeded = true
  fresh.slice(-8).forEach((position, i) => setTimeout(
    () => popBubble("buy", `${position.symbol} bought ${money(position.costUsd)}`),
    i * 250,
  ))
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

function renderRideLane(state) {
  const el = $("ride-lane")
  if (!el) return
  // Scorecard record line only (2026-12-19, Matt's word): recompute the
  // ride lane from the trades so the official line is Solana-only —
  // off-Solana riders are unmeasured and ride in the UNMEASURED line
  // instead. The headline Riders P&L tile still reads the runner's
  // pooled view.rideLane, the book's true totals.
  const ride = rideLaneSummary(splitRecord(state.trades || []).official)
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
    const staleUnmeasured = $("score-unmeasured")
    if (staleUnmeasured) {
      staleUnmeasured.hidden = true
      staleUnmeasured.textContent = ""
    }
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
  // Official record = measured chains (2026-12-19, Matt's word;
  // widened 2026-12-20): the entry screen and exit verification cover
  // Solana (Jupiter) and the EVM chains (Paraswap) for trades closing
  // in the measurement era, so unmeasured closes — pre-era EVM trades
  // and unmeasured chains — split out below instead of blending in.
  const split = splitRecord(trades)
  const unverified = split.noExit
  if (audit.flagged.length || unverified.length || split.pending.length || split.unmeasured.length) {
    const clean = summarizeTrades(split.official)
    const excluded = [
      audit.flagged.length ? "suspect prints" : null,
      split.pending.length ? "trades still being checked" : null,
      split.unmeasured.length ? "unmeasured trades" : null,
    ].filter(Boolean).join(", ")
    summary.textContent += ` — Official record (${excluded} excluded): ${clean.count} closed · ${clean.wins}–${clean.losses} · win rate ${clean.winRatePct == null ? "—" : `${clean.winRatePct.toFixed(1)}%`} · realized ${signedMoney(clean.totalPnlUsd)}`
    if (unverified.length) {
      // Stuck-loss accounting (2026-12-20, Matt's word): no-exit
      // trades are IN the official record above, each counted at
      // its full stake — a real flip loses the whole buy-in.
      const stuck = unverified.reduce((sum, trade) => sum + trade.costUsd, 0)
      summary.textContent += ` · including ${unverified.length} no-exit trade${unverified.length === 1 ? "" : "s"} counted at full stake (${signedMoney(-stuck)})`
    }
  }
  let unmeasuredEl = $("score-unmeasured")
  if (!unmeasuredEl) {
    unmeasuredEl = document.createElement("p")
    unmeasuredEl.id = "score-unmeasured"
    unmeasuredEl.className = "meta"
    summary.after(unmeasuredEl)
  }
  if (split.unmeasured.length) {
    const u = summarizeTrades(split.unmeasured)
    const uRide = rideLaneSummary(split.unmeasured)
    let line = `UNMEASURED — ${split.unmeasuredChains.join("/")}: ${u.count} closed · ${signedMoney(u.totalPnlUsd)} · not in the official record (closed before EVM verification started, or on an unmeasured chain)`
    if (uRide.count) line += ` · including ${uRide.count} rider${uRide.count === 1 ? "" : "s"} ${signedMoney(uRide.totalPnlUsd)}`
    unmeasuredEl.textContent = line
    unmeasuredEl.hidden = false
  } else {
    unmeasuredEl.hidden = true
    unmeasuredEl.textContent = ""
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
    notes.push(`${unverified.length} card${unverified.length === 1 ? "" : "s"} flagged NO EXIT — the trade's own Jupiter quotes show it couldn't have happened in a live flip (no route in or out, or a real sell returns under 10¢ on the dollar). Flagged trades stay visible and count in the official record at full stake — the whole buy-in is lost, because there was no real buyer at the exit.`)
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
  const rawMin = Math.min(...values, state.baseline)
  const rawMax = Math.max(...values, state.baseline)
  let min = rawMin
  let max = rawMax
  if (max - min < 1) {
    min -= 25
    max += 25
  } else {
    const pad = (max - min) * 0.18
    min -= pad
    max += pad
  }
  const left = 52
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
  // Axis labels + faint gridlines at the period high / low, and the
  // starting-balance line when it sits clear of both (2026-12-19:
  // Matt asked for a more informative graph).
  const axisLabel = (value, yPos) => {
    const text = el("text", {
      x: left - 6, y: yPos + 3.5, fill: "#93a396", "font-size": "10.5", "text-anchor": "end",
    })
    text.textContent = money(value)
    svg.append(text)
  }
  for (const edge of [rawMax, rawMin]) {
    const gy = y(edge)
    svg.append(el("line", {
      x1: left, x2: width - right, y1: gy, y2: gy,
      stroke: "#93a396", "stroke-opacity": "0.22", "stroke-width": "1",
    }))
    axisLabel(edge, gy)
  }
  if (Math.abs(baseY - y(rawMax)) > 13 && Math.abs(baseY - y(rawMin)) > 13) {
    axisLabel(state.baseline, baseY)
  }
  svg.append(el("path", { d: line, fill: "none", stroke: color, "stroke-width": "2.4", "stroke-linejoin": "round", "stroke-linecap": "round" }))
  const last = coords[coords.length - 1]
  svg.append(el("circle", { cx: last[0], cy: last[1], r: "3.5", fill: color }))
  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  const midPoint = points[Math.floor((points.length - 1) / 2)]
  times.textContent = points.length > 2
    ? `${when(firstPoint.t)}  →  ${when(midPoint.t)}  →  ${when(lastPoint.t)}`
    : `${when(firstPoint.t)}  →  ${when(lastPoint.t)}`
  const change = lastPoint.equity - firstPoint.equity
  const changePct = firstPoint.equity ? (change / firstPoint.equity) * 100 : 0
  $("chart-meta").textContent = `Official equity ${money(lastPoint.equity)} · started at ${money(firstPoint.equity)} · ${signedMoney(change)} (${pct(changePct)}) all-time · High ${money(rawMax)} · Low ${money(rawMin)}`
}

// Daily record section (Matt's word 2026-12-20: "make a tab that
// records each days data like P/L ... by dates"). One row per Pacific
// day from the official equity curve + the day's official closes —
// suspects and still-being-checked trades are left out of the counts
// and realized figures; NO EXIT trades are IN, counted at full stake
// (−costUsd, −100%) per stuck-loss accounting (2026-12-20), matching
// the Scorecard and the headline.
function renderDaily(state) {
  const body = $("daily-body")
  if (!body) return
  const official = (state.trades || [])
    .filter((trade) => !isSuspectPrint(trade) && !trade.verifyPending)
    .map((trade) => (trade.flipReal === false ? { ...trade, pnlUsd: -trade.costUsd, pnlPct: -100 } : trade))
  const rows = dailyLedger(state.equityCurve || [], official, new Date())
  body.replaceChildren()
  if (!rows.length) {
    const p = document.createElement("p")
    p.className = "meta"
    p.textContent = "No days recorded yet."
    body.append(p)
    return
  }
  for (const row of rows) {
    const wrap = document.createElement("div")
    wrap.className = "daily-row"
    const head = document.createElement("div")
    head.className = "daily-head"
    const date = document.createElement("span")
    date.className = "daily-date"
    date.textContent = `${row.dateLabel} · Day ${row.eraDay}`
    const pnl = document.createElement("span")
    pnl.className = `daily-pnl ${tone(row.dayPnl)}`
    pnl.textContent = signedMoney(row.dayPnl)
    head.append(date, pnl)
    const meta = document.createElement("p")
    meta.className = "daily-meta"
    const bits = [
      row.periodLabel,
      `End equity ${money(row.endEquity)}`,
      `${row.closed} closed · ${row.wins}W–${row.losses}L`,
      `realized ${signedMoney(row.realizedPnl)}`,
    ]
    if (row.riders) bits.push(`${row.riders} rider${row.riders === 1 ? "" : "s"} ${signedMoney(row.riderPnl)}`)
    meta.textContent = bits.join(" · ")
    wrap.append(head, meta)
    body.append(wrap)
  }
}

function render(state) {
  lastState = state
  $("strategy").textContent = state.strategy || ""
  // Sim-adjusted headline figures (Matt's word 2026-12-20, "Make the
  // sim drop the cash tile when I sweep"): in paper mode the Cash,
  // Equity and Total P&L tiles show the book AS IF the profit the
  // USDC sim has swept had already left it, so a sim sweep visibly
  // moves money out of the tiles. The paper engine and the runner's
  // state are untouched — the equity chart and the footer raw line
  // below keep the official un-swept record. In Live Test mode the
  // sim is hidden and no adjustment applies.
  const startBalance = state.settings?.startingBalance || 100
  const fig = resolveMode(state.mode) === "live"
    ? { cash: state.cash, equity: state.equity, totalPnl: state.totalPnl }
    : simAdjustedFigures({ cash: state.cash, equity: state.equity, startingBalance: startBalance }, paperUsdc.totalSwept)
  $("cash").textContent = money(fig.cash)
  $("equity").textContent = money(fig.equity)
  // SOL readings under Cash and Equity (Matt's word 2026-12-20:
  // "attach my amount in cash and equity to the SOL price as well so
  // get a fair assessment"). The dollar tiles drift with SOL's price
  // because a live bankroll sits in SOL; the same figures in SOL
  // strip that drift out. Computed from the DISPLAYED figures (the
  // sim-adjusted ones in paper mode) so the line always agrees with
  // the tile above it, priced off the watchlist SOL quote the ticker
  // strip uses. No usable SOL price → the line stays blank.
  const solCoin = (state.watchlist || []).find((coin) => coin.symbol === "SOL")
  const solPrice = solCoin ? solCoin.price : Number.NaN
  const paintSol = (id, usd) => {
    const el = $(id)
    if (!el) return
    const sol = solEquivalent(usd, solPrice)
    el.textContent = sol === null ? "" : `≈ ${sol >= 1 ? sol.toFixed(2) : sol.toFixed(4)} SOL @ $${px(solPrice)}`
  }
  paintSol("cash-sol", fig.cash)
  paintSol("equity-sol", fig.equity)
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
  // Potential total (Matt's word 2026-12-20): realized + open summed
  // on the split line — what the book would stand at if every open
  // position closed at its current mark.
  // Swept profit leaves this line too (Matt's word 2026-12-21,
  // "you need to remove the $2.00 right? since I took it"): the
  // tiles above already drop sim-swept profit via simAdjustedFigures,
  // but the split line kept showing the full official realized, so
  // swept money was counted twice on the same tile. In paper mode
  // the line now shows realized NET of the sim's total swept (and
  // the Potential total follows it); the official un-swept record
  // still lives in the footer raw line and the sim strip itself.
  // Live Test mode: no sim, no adjustment.
  // Realized highlighted green/red by sign (Matt's word 2026-12-21):
  // only the realized amount takes the tone color; the rest of the
  // split line stays muted.
  const splitEl = $("pnl-split")
  splitEl.textContent = ""
  const simSweptShown = resolveMode(state.mode) === "live" ? 0 : (fig.sweptShown || 0)
  const shownRealized = Math.round((state.realizedPnl - simSweptShown) * 100) / 100
  const realizedSpan = document.createElement("span")
  realizedSpan.className = tone(shownRealized)
  realizedSpan.style.fontWeight = "600"
  realizedSpan.textContent = signedMoney(shownRealized)
  splitEl.append(
    "Realized ",
    realizedSpan,
    ` · open ${signedMoney(state.unrealizedPnl)} · Potential total ${signedMoney(shownRealized + state.unrealizedPnl)}`,
  )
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
  const uLoss = state.unroutableLossUsd || 0
  const p = state.pendingVerifyUsd || 0
  const pCount = state.pendingVerifyCount || 0
  if (q || heldOut || uCount || pCount) {
    rawLine.hidden = false
    // Raw reconstruction: the headline subtracts the failed trades'
    // paper P&L (u) AND their full stakes (uLoss), plus pending (p),
    // so the "booked" figures add all of it back.
    const parts = [
      `Including everything the paper book booked: cash ${money(state.cash + q + u + uLoss + p)} · equity ${money(state.equity + q + heldOut + u + uLoss + p)} · P&L ${signedMoney(state.totalPnl + q + heldOut + u + uLoss + p)}`,
    ]
    if (q) {
      parts.push(`${signedMoney(q)} quarantined from ${state.suspectCount} flagged trade${state.suspectCount === 1 ? "" : "s"}`)
    }
    if (uCount) {
      parts.push(`${uCount} no-exit trade${uCount === 1 ? "" : "s"} counted as full-stake losses (${signedMoney(-uLoss)}; paper had booked ${signedMoney(u)}) — no real buyer at the exit quote`)
    }
    if (heldOut) {
      parts.push(`${signedMoney(heldOut)} of suspect open marks held out of equity on ${state.markSuspectCount} position${state.markSuspectCount === 1 ? "" : "s"} — valued at the last trusted mark instead`)
    }
    let line = parts.join(" — ")
    if (pCount) {
      // Banked realized (2026-12-19): money whose exit check has not
      // landed yet is not in the headline numbers — it sits here,
      // visible, until the check resolves it in or out.
      line += ` · ${signedMoney(p)} in ${pCount} trade${pCount === 1 ? "" : "s"} still being checked`
    }
    rawLine.textContent = `${line}. The headline numbers above are the official record.`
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
  try {
    const era = eraSummary(state.equityCurve || [], fig.equity, new Date(), fig.totalPnl)
    $("era-meta").textContent = era.todayPnl === null
      ? `Today — · Since ${era.eraStartLabel} · Day ${era.eraDay}`
      : era.todayEchoesTotal
        ? `Since ${era.eraStartLabel} · Day ${era.eraDay}`
        : `Today ${signedMoney(era.todayPnl)} · Since ${era.eraStartLabel} · Day ${era.eraDay}`
  } catch {
    const todayLabel = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" }).format(new Date())
    $("era-meta").textContent = `Today — · Since ${todayLabel} · Day 1`
  }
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
  paintMode(state)
  renderPaperUsdc(state)
  renderTicker(state)
  renderWatch(state)
  renderPicks(state)
  renderTrades(state)
  renderScorecard(state)
  drawChart(state)
  renderDaily(state)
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
// rehearsal of the live lane's "Take profit → USDC" button, shown
// only in paper mode so Matt can walk the flow before the live lane
// is ever armed. The paper engine is never touched — but since
// 2026-12-20 (Matt's word, "Make the sim drop the cash tile when I
// sweep") the headline tiles show the book as if the swept profit
// had already left it (see simAdjustedFigures in render), so the
// rehearsal moves the same numbers the live sweep will. In live, a
// real sweep converts SOL to USDC inside the same wallet, so total
// value doesn't change there either. State lives on the runner (D1
// `papersim`, moved server-side 2026-12-20 at Matt's word so it
// follows him across devices): applyBookPayload refreshes it from
// every /book payload's paperSim field, and the sweep/reset buttons
// POST sim-sweep / sim-reset intents. Sweepable is the book's
// official realized P&L (the /book view's realizedPnl,
// exit-verification adjusted) minus what the sim already swept;
// paperSweepableUsd clamps it at $0, and a book reset clears the
// server-side sim back to zero with the fresh book.
let paperUsdc = { totalSwept: 0, last: null }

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
  const note = $("paper-usdc-note")
  if (note) {
    note.textContent = paperUsdc.last
      ? paperUsdc.last.auto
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

// Paper / Live Test mode toggle (Matt's word 2026-12-19). The runner's
// settings intent whitelists fields and silently drops `mode` today,
// so the toggle persists per-browser in localStorage ("daydip-mode")
// and that is the site's source of truth until the runner live module
// lands; the settings intent is still sent on every switch so it
// starts working the moment the runner learns the field. The default
// comes from the /book view's mode field when present, else "paper".
// The toggle alone never arms live trading — the runner only executes
// live trades when it is armed with a wallet key.
let siteMode = "paper"
let liveBookInFlight = false
let liveBookFetchedAt = 0
let liveSweepNote = ""

function storedMode() {
  try {
    return localStorage.getItem("daydip-mode")
  } catch {
    return null
  }
}

function saveMode(mode) {
  try {
    localStorage.setItem("daydip-mode", mode)
  } catch {
    // the choice just won't persist in this browser
  }
}

function resolveMode(viewMode) {
  const stored = storedMode()
  if (stored === "live" || stored === "paper") return stored
  return viewMode === "live" ? "live" : "paper"
}

function paintMode(view) {
  siteMode = resolveMode(view && view.mode)
  const live = siteMode === "live"
  const paperBtn = $("mode-paper")
  const liveBtn = $("mode-live")
  if (paperBtn && liveBtn) {
    paperBtn.classList.toggle("active", !live)
    paperBtn.setAttribute("aria-pressed", live ? "false" : "true")
    liveBtn.classList.toggle("active", live)
    liveBtn.setAttribute("aria-pressed", live ? "true" : "false")
  }
  const banner = $("live-banner")
  if (banner) banner.hidden = !live
  const card = $("live-test-card")
  if (card) card.hidden = !live
  // The USDC sweep rehearsal is the paper-mode mirror of the live
  // sweep button: visible only in paper mode.
  const sim = $("paper-usdc")
  if (sim) sim.hidden = live
  if (live) maybeFetchLiveBook()
}

function setMode(next) {
  if (next === siteMode) return
  const prev = siteMode
  siteMode = next
  saveMode(next)
  paintMode(serverView)
  enqueue(async () => {
    try {
      await sendIntent({ type: "settings", patch: { mode: next } })
      setMessage(next === "live"
        ? "Live test mode on — real SOL trades at $2 test size. The paper book keeps running as the control."
        : "Paper mode — no real money.")
    } catch (error) {
      siteMode = prev
      saveMode(prev)
      paintMode(serverView)
      setMessage(error instanceof Error ? error.message : "The mode switch didn't happen.", true)
    } finally {
      showAccount()
    }
  })
}

function maybeFetchLiveBook() {
  if (liveBookInFlight) return
  if (Date.now() - liveBookFetchedAt < 15_000) return
  fetchLiveBook()
}

async function fetchLiveBook() {
  if (liveBookInFlight) return
  liveBookInFlight = true
  try {
    const response = await fetch(`${RUNNER}/livebook`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("live book unavailable")
    renderLiveBook(await response.json())
  } catch {
    renderLiveBook(null)
  } finally {
    liveBookInFlight = false
    liveBookFetchedAt = Date.now()
  }
}

// Take profit → USDC: confirm the amount, POST the sweep intent
// with the stored book key, then re-fetch /livebook and show the
// outcome (swept amount + short tx note, or the refusal/failure
// message) in the section via liveSweepNote. The amount comes from
// the amount input beside the button (Matt's word 2026-12-19):
// a partial amount leaves the rest of the profit in the wallet to
// trade with; the runner clamps it to the sweepable total, and an
// invalid amount just flags the input instead of sweeping.
async function sweepLiveProfit(button, amountInput, sweepable) {
  if (button.disabled) return
  let amountUsd
  if (sweepable > 0) {
    const amount = clampSweepAmountUsd(amountInput ? Number(amountInput.value) : Number.NaN, sweepable)
    if (amount <= 0) {
      if (amountInput) {
        amountInput.classList.add("invalid")
        amountInput.focus()
      }
      return
    }
    if (!window.confirm(`Sweep ${money(amount)} of realized profit from SOL to USDC?`)) return
    amountUsd = amount
  }
  button.disabled = true
  try {
    const payload = await sendIntent(amountUsd ? { type: "sweep-usdc", amountUsd } : { type: "sweep-usdc" })
    const parts = [payload && payload.message ? payload.message : "The sweep didn't happen."]
    if (payload && payload.sweep && payload.sweep.txSig) {
      parts.push(`Tx ${String(payload.sweep.txSig).slice(0, 8)}… · ${money(Number(payload.sweep.usdcAmount) || 0)} USDC received.`)
    }
    liveSweepNote = parts.join(" ")
  } catch (error) {
    liveSweepNote = error instanceof Error ? error.message : "The sweep didn't happen."
  } finally {
    liveBookFetchedAt = 0
    await fetchLiveBook()
  }
}

// The live book counts as armed only when the runner returns a real
// book shape; a 404, an error, or an empty/not-armed payload all land
// on the same "not armed" line and never break the rest of the page.
function liveBookArmed(payload) {
  if (!payload || typeof payload !== "object") return false
  if (payload.armed === false) return false
  return payload.armed === true
    || Array.isArray(payload.positions)
    || Array.isArray(payload.trades)
    || typeof payload.cashSol === "number"
    || typeof payload.cashUsd === "number"
    || typeof payload.cash === "number"
}

function renderLiveBook(payload) {
  const body = $("live-body")
  if (!body) return
  const summary = $("live-summary")
  body.replaceChildren()
  if (!liveBookArmed(payload)) {
    if (summary) summary.textContent = "Real SOL trades at $2 test size on Solana only. The paper book above keeps running as the control."
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "Live test not armed yet — wallet key not connected."
    body.append(note)
    return
  }
  const positions = Array.isArray(payload.positions) ? payload.positions : []
  const trades = Array.isArray(payload.trades) ? payload.trades : []
  const realized = typeof payload.realizedPnl === "number"
    ? payload.realizedPnl
    : trades.reduce((sum, trade) => sum + (Number(trade.pnlUsd) || 0), 0)
  if (summary) {
    const cashBits = []
    if (typeof payload.cashSol === "number") cashBits.push(`${qty(payload.cashSol)} SOL`)
    if (typeof payload.cashUsd === "number") cashBits.push(money(payload.cashUsd))
    else if (typeof payload.cash === "number") cashBits.push(money(payload.cash))
    const sweptBit = typeof payload.totalSweptUsd === "number" && payload.totalSweptUsd > 0
      ? ` · Swept to USDC: ${money(payload.totalSweptUsd)} total`
      : ""
    summary.textContent = `${cashBits.length ? `Live cash ${cashBits.join(" · ")} · ` : ""}${positions.length} open · ${trades.length} closed · real P&L ${signedMoney(realized)}${sweptBit}`
  }
  // Take profit sweep: converts realized live profit from SOL to
  // USDC on demand (runner intent "sweep-usdc"). Rendered only in
  // this armed branch — disarmed payloads keep the plain note above
  // and never offer a working button.
  const sweepable = typeof payload.sweepableUsd === "number" ? payload.sweepableUsd : 0
  const sweepRow = document.createElement("div")
  sweepRow.className = "sweep-row"
  const sweepAmountLabel = document.createElement("label")
  sweepAmountLabel.className = "sweep-amount-label"
  sweepAmountLabel.textContent = "Amount $ "
  const sweepAmountInput = document.createElement("input")
  sweepAmountInput.type = "number"
  sweepAmountInput.min = "0"
  sweepAmountInput.step = "0.01"
  sweepAmountInput.inputMode = "decimal"
  sweepAmountInput.className = "sweep-amount-input"
  sweepAmountInput.setAttribute("aria-label", "Sweep amount in USD")
  sweepAmountInput.value = sweepable > 0 ? sweepable.toFixed(2) : ""
  sweepAmountInput.addEventListener("input", () => sweepAmountInput.classList.remove("invalid"))
  sweepAmountLabel.append(sweepAmountInput)
  const sweepBtn = document.createElement("button")
  sweepBtn.type = "button"
  sweepBtn.textContent = sweepable > 0 ? `Take profit → USDC (${money(sweepable)})` : "Take profit → USDC"
  sweepBtn.addEventListener("click", () => sweepLiveProfit(sweepBtn, sweepAmountInput, sweepable))
  sweepRow.append(sweepAmountLabel, sweepBtn)
  body.append(sweepRow)
  if (liveSweepNote) {
    const note = document.createElement("p")
    note.className = "meta"
    note.textContent = liveSweepNote
    body.append(note)
  }
  if (!positions.length && !trades.length) {
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "Live test is armed — no live trades yet."
    body.append(note)
    return
  }
  for (const position of positions) {
    const head = document.createElement("div")
    head.className = "stack-head"
    const coin = document.createElement("div")
    coin.className = "coin"
    const symbol = document.createElement("span")
    symbol.className = "symbol"
    symbol.textContent = position.symbol || position.coinId || "—"
    coin.append(symbol)
    if (position.name && position.name !== position.symbol) {
      const name = document.createElement("span")
      name.className = "name"
      name.textContent = position.name
      coin.append(name)
    }
    const badge = document.createElement("span")
    badge.className = "badge"
    badge.textContent = "LIVE"
    coin.append(badge)
    head.append(coin)
    const rows = []
    if (position.openedAt) rows.push(kvRow("Bought", when(position.openedAt)))
    if (typeof position.qty === "number") rows.push(kvRow("Qty", qty(position.qty)))
    if (typeof position.costUsd === "number") rows.push(kvRow("In", money(position.costUsd)))
    if (typeof position.entryPrice === "number") rows.push(kvRow("Entry", px(position.entryPrice)))
    if (typeof position.lastPrice === "number") rows.push(kvRow("Last", px(position.lastPrice)))
    if (typeof position.valueUsd === "number") rows.push(kvRow("Value", money(position.valueUsd)))
    const openPnl = typeof position.unrealizedPnl === "number" ? position.unrealizedPnl
      : typeof position.pnlUsd === "number" ? position.pnlUsd : null
    if (openPnl !== null) {
      rows.push(kvRow("P&L", typeof position.unrealizedPct === "number"
        ? `${signedMoney(openPnl)} (${pct(position.unrealizedPct)})`
        : signedMoney(openPnl), tone(openPnl)))
    }
    body.append(stackItem(head, rows))
  }
  for (const trade of trades) {
    const head = document.createElement("div")
    head.className = "stack-head"
    const coin = document.createElement("div")
    coin.className = "coin"
    const symbol = document.createElement("span")
    symbol.className = "symbol"
    symbol.textContent = trade.symbol || trade.coinId || "—"
    coin.append(symbol)
    if (trade.name && trade.name !== trade.symbol) {
      const name = document.createElement("span")
      name.className = "name"
      name.textContent = trade.name
      coin.append(name)
    }
    const badge = document.createElement("span")
    badge.className = "badge"
    badge.textContent = "CLOSED"
    coin.append(badge)
    head.append(coin)
    const rows = []
    if (trade.closedAt) rows.push(kvRow("Closed", when(trade.closedAt)))
    if (typeof trade.costUsd === "number") rows.push(kvRow("In", money(trade.costUsd)))
    if (typeof trade.proceedsUsd === "number") rows.push(kvRow("Out", money(trade.proceedsUsd)))
    if (typeof trade.entryPrice === "number") rows.push(kvRow("Entry", px(trade.entryPrice)))
    if (typeof trade.exitPrice === "number") rows.push(kvRow("Exit", px(trade.exitPrice)))
    if (typeof trade.pnlUsd === "number") {
      rows.push(kvRow("P&L", typeof trade.pnlPct === "number"
        ? `${signedMoney(trade.pnlUsd)} (${pct(trade.pnlPct)})`
        : signedMoney(trade.pnlUsd), tone(trade.pnlUsd)))
    }
    body.append(stackItem(head, rows))
  }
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
    void fetchPipeline()
    showAccount()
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

// Paper / Live Test toggle wiring — the segmented control in the
// header. paintMode re-runs on every /book render, so the toggle,
// banner, and Live test section always follow the resolved mode.
const modePaperBtn = $("mode-paper")
const modeLiveBtn = $("mode-live")
if (modePaperBtn && modeLiveBtn) {
  modePaperBtn.addEventListener("click", () => setMode("paper"))
  modeLiveBtn.addEventListener("click", () => setMode("live"))
  paintMode(serverView)
}

// Paper USDC sim wiring — the sweep and reset-sim buttons on the
// rehearsal strip under the headline stats.
const paperSweepBtn = $("paper-usdc-sweep")
if (paperSweepBtn) paperSweepBtn.addEventListener("click", sweepPaperProfit)
const paperUsdcAmountInput = $("paper-usdc-amount")
if (paperUsdcAmountInput) {
  paperUsdcAmountInput.addEventListener("input", () => paperUsdcAmountInput.classList.remove("invalid"))
}
const paperUsdcResetBtn = $("paper-usdc-reset")
if (paperUsdcResetBtn) paperUsdcResetBtn.addEventListener("click", resetPaperUsdc)
renderPaperUsdc(serverView)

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
