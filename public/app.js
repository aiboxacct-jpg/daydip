import { formatPacificClock, formatPacificStamp, nextBuyLine } from "/lib/tradingDay.js"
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

let lastState = null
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
  applyLadderSteps(payload)
  // Per-day breakdown rows (Matt's word 2026-12-24), served as
  // `daily` on every /book payload and rendered into the Daily tab.
  if (payload && Array.isArray(payload.daily)) {
    dailyDays = payload.daily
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

function setMessage(text, bad = false) {
  const el = $("message")
  el.textContent = text || ""
  el.classList.toggle("bad", bad && Boolean(text))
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

// Closed-trade pop (Matt's word 2026-12-18): when a new official
// closed trade lands, a small $ bubble floats up in the corner.
// Suspect prints and NO EXIT trades never pop — they are not real
// closes in the official record. The first render seeds silently.
// Flat probe churn (Matt's word 2026-12-24): a $0.10 probe that
// exits flat books $0.00 — no bubble pop and no Closed trades row
// (see renderClosedCompact). Display only; the trade still counts
// in the record exactly as before.
const isFlatProbeClose = (trade) =>
  (trade.costUsd || 0) < 1 && (trade.pnlUsd || 0) === 0 && trade.flipReal !== false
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
    if (closedTradesSeeded && !isSuspectPrint(trade) && trade.flipReal !== false && !isFlatProbeClose(trade)) fresh.push(trade)
  }
  closedTradesSeeded = true
  fresh.slice(-4).forEach((trade, i) => setTimeout(() => popClosedTrade(trade), i * 250))
}

// Closed trades, compact (Manual Desk, Matt's word 2026-12-23): the
// latest closes as one-line rows directly under the Next picks, so
// the desk's first screen ends with what just happened. A NO EXIT
// corpse reads "CORPSE — no exit" in red at the stake it deducted.
function renderClosedCompact(state) {
  const wrap = $("cc-rows")
  if (!wrap) return
  wrap.replaceChildren()
  // Live view (Matt's word 2026-12-29: "this is still on paper
  // trades — make it ours"): the section lists the live book's
  // closes while the book is in live mode.
  if (state.mode === "live") {
    renderLiveClosedCompact(wrap)
    return
  }
  const all = state.trades || []
  // Flat probe churn hidden (Matt's word 2026-12-24, display only):
  // a $0.10 probe whose price never moves exits flat and books
  // $0.00, and the ladder re-probes the same coin a minute later —
  // 72% of closes were those rows, burying the trades that matter.
  // They are filtered out of this list and counted in a note under
  // it. Probe CORPSES stay visible: flipReal === false renders as
  // CORPSE at −stake, which is real money. The record, the trades
  // data, and trading itself are untouched.
  const hidden = all.filter(isFlatProbeClose).length
  const rows = all.filter((trade) => !isFlatProbeClose(trade)).slice(0, 8)
  if (!rows.length && !hidden) {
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
  if (hidden) {
    const note = document.createElement("p")
    note.className = "empty-note cc-hidden-note"
    note.textContent = `${hidden} flat $0.00 probe closes hidden`
    wrap.append(note)
  }
}

// The Closed trades section's live face: the live book's latest
// closes in the same compact rows. A dead position (booked
// out at −100% with no sell transaction) reads "DEAD — no
// exit" like the paper CORPSE rows; a rider close says so;
// everything else is a plain live close.
function renderLiveClosedCompact(wrap) {
  const trades = activeBook()?.trades ?? []
  if (!trades.length) {
    const note = document.createElement("p")
    note.className = "empty-note cc-empty"
    note.textContent = viewMode === "test" ? "No simulated closes yet." : "No live closes yet."
    wrap.append(note)
    return
  }
  // Matt's word 2026-12-29: hide the $0.00 closes (5¢ probes
  // rounding to zero) — they carry no information in the list.
  // The footer line still counts everything.
  const visible = trades.filter((t) => Math.abs(t.pnlUsd) >= 0.005)
  const hidden = trades.length - visible.length
  if (!visible.length) {
    const note = document.createElement("p")
    note.className = "empty-note cc-empty"
    note.textContent = "No live closes over $0.00 yet."
    wrap.append(note)
  }
  for (const trade of [...visible].reverse().slice(0, 8)) {
    const row = document.createElement("div")
    row.className = "cc-row"
    const left = document.createElement("span")
    const sym = document.createElement("span")
    sym.className = "cc-sym"
    sym.textContent = trade.symbol
    left.append(sym, document.createTextNode(" "))
    const retired = trade.pnlPct === -100 && !trade.sellTx
    if (retired) {
      const tag = document.createElement("span")
      tag.className = "cc-corpse"
      tag.textContent = "DEAD — no exit"
      left.append(tag)
    } else {
      const reason = document.createElement("span")
      reason.className = "cc-reason"
      reason.textContent = trade.ride ? "rider close" : "live close"
      left.append(reason)
    }
    const pnl = document.createElement("span")
    pnl.className = `cc-pnl ${tone(trade.pnlUsd)}`
    pnl.textContent = signedMoney(trade.pnlUsd)
    row.append(left, pnl)
    wrap.append(row)
  }
  if (hidden) {
    const note = document.createElement("p")
    note.className = "empty-note cc-hidden-note"
    note.textContent = `${hidden} flat $0.00 closes hidden`
    wrap.append(note)
  }
}

// The footer line's live face: the live book's full count.
function renderLiveRawLine() {
  const rawLine = $("raw-line")
  if (!rawLine) return
  const payload = activeBook()
  if (!payload) {
    rawLine.hidden = true
    rawLine.textContent = ""
    return
  }
  const sum = payload.summary || {}
  const isSim = viewMode === "test"
  const bits = [
    `${isSim ? "Live Test (simulation)" : "Live book"}, everything counted: ${sum.closedCount ?? 0} closed · ${sum.wins ?? 0}W–${sum.losses ?? 0}L · net ${signedMoney(sum.netPnlUsd ?? 0)}`,
    `swept ${money(payload.totalSweptUsd ?? 0)} ${isSim ? "to the sim pot" : "to USDC"}`,
  ]
  if (payload.solBalance && typeof payload.solBalance.usd === "number") {
    bits.push(isSim ? `sim cash ${money(payload.solBalance.usd)}` : `wallet ${money(payload.solBalance.usd)}${payload.solBalanceStale ? " (last good read)" : ""}`)
  }
  rawLine.hidden = false
  rawLine.textContent = `${bits.join(" · ")}.`
}

// Next picks (Manual Desk, Matt's word 2026-12-23): the runner's
// route-tested suggestions (GET /picks — Solana upswings quoted in
// and back out on Jupiter at $10 before they are ever shown).
// There is NO Buy button (Matt's word 2026-12-23 8:14 AM PT: the
// probe ladder runs automatic): entries happen through the ladder
// — manually by naming a coin to Everest, or on their own when the
// ladder is in AUTO mode. A tile whose coin is currently held is
// highlighted with a HOLDING tag and a Sell button (the same
// book-key sell intent the open-position strips send); other pass
// tiles show their ladder step as plain info. Traps render greyed
// and dashed with their reason, plus a × that dismisses the tile
// until the next screen (view-only).
let serverPicks = null
// Ladder steps served by the runner on /book and /picks (single
// source: LADDER_STEPS_USD in the runner — Matt's word 2026-12-27:
// one place holds the step numbers and every label derives from
// it). The literal fallback only covers first paint before a
// payload lands; no label hardcodes a step amount anymore.
let ladderStepsUsd = [0.01, 5]
function ladderTopStepUsd() {
  return ladderStepsUsd[ladderStepsUsd.length - 1]
}
function stepLabelUsd(n) {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`
}

// Pick narratives are written once for all three views; the top
// step inside them arrives as a {TOP_STEP} token, filled here
// with the ACTIVE lane's own top step — paper: the ladder's top
// step; live: the live size setting; sim: the control lane's
// own top step. (Matt's catch 2026-12-30: a live MM card read
// "the usual $1 only" when the live top step is $0.50.)
function whyForView(why) {
  if (!why) return ""
  if (!why.includes("{TOP_STEP}")) return why
  let top = null
  if (viewMode === "test") top = typeof simBookLatest?.topStepUsd === "number" ? simBookLatest.topStepUsd : 5
  else if (viewMode === "live") top = typeof lastState?.settings?.liveTestBuyUsd === "number" && lastState.settings.liveTestBuyUsd > 0 ? lastState.settings.liveTestBuyUsd : null
  else top = ladderTopStepUsd()
  return why.replaceAll("{TOP_STEP}", top !== null ? stepLabelUsd(top) : "top step")
}
function applyLadderSteps(payload) {
  if (payload && Array.isArray(payload.ladderStepsUsd) && payload.ladderStepsUsd.length > 0) {
    ladderStepsUsd = payload.ladderStepsUsd
  }
}
let picksFailed = false
let openSymbolSet = new Set()
let feedListings = null

// Trap-tile dismissals (Matt's word 2026-12-23): view-only and
// client-side. Dismissed coinIds live in localStorage TOGETHER
// WITH the picks computedAt they were dismissed under — when a
// new screen arrives (a different computedAt) the set no longer
// applies, so a trap that still qualifies shows again on the
// fresh screen. No intent, no runner contact, no effect on
// trading or the ladder.
const NP_DISMISS_KEY = "daydip-dismissed-traps"
function npDismissedTraps(computedAt) {
  try {
    const raw = localStorage.getItem(NP_DISMISS_KEY)
    if (!raw) return new Set()
    const stored = JSON.parse(raw)
    if (!stored || stored.computedAt !== computedAt || !Array.isArray(stored.coinIds)) return new Set()
    return new Set(stored.coinIds)
  } catch {
    return new Set()
  }
}
function npDismissTrap(coinId, computedAt) {
  const set = npDismissedTraps(computedAt)
  set.add(coinId)
  try {
    localStorage.setItem(NP_DISMISS_KEY, JSON.stringify({ computedAt, coinIds: [...set] }))
  } catch {}
}

function npPct(value) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return `${sign}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
}

// Chain label from a coinId prefix (multi-chain picks, Matt's word
// 2026-12-23): the tile and ticker name the chain so an Ethereum or
// Robinhood pick never reads as a Solana one.
const CHAIN_LABELS = { solana: "Solana", eth: "Ethereum", base: "Base", bsc: "BNB Chain", robinhood: "Robinhood" }
function chainLabel(coinId) {
  const prefix = String(coinId || "").split(":")[0]
  return CHAIN_LABELS[prefix] || prefix
}

// Token age from the runner's ageMinutes (listedAt → screen time):
// "Age 5m" under an hour, "Age 3.2h" under 48h, "Age 2.1d" past
// that, "Age —" when the runner didn't send one.
function npAge(ageMinutes) {
  if (typeof ageMinutes !== "number" || !Number.isFinite(ageMinutes)) return "Age —"
  if (ageMinutes < 60) return `Age ${Math.round(ageMinutes)}m`
  if (ageMinutes < 60 * 48) return `Age ${(ageMinutes / 60).toFixed(1)}h`
  return `Age ${(ageMinutes / (60 * 24)).toFixed(1)}d`
}

// Open positions as one-line strips (the quick-sell section): symbol,
// riding / probe tags, dollars in, live value + % and a Sell button
// (the data-sell intent the section's click listener already sends).
// A riding position's strip blinks (the .riding class + riderblink
// keyframes in styles.css) with a solid RIDER chip naming the peak so
// far — the same signal the chat trade cards give a rider sell
// (Matt's word 2026-12-23).
// Riders first, then biggest open P&L. NOTE: this render was called
// from render() since the desk rebuild but never defined — the
// ReferenceError silently killed the strips (and everything render()
// does after the call) until 2026-12-23, when the probe-ladder build
// needed the strips to mark probe positions.
function renderQuickSell(state) {
  const section = $("quick-sell")
  if (!section) return
  const positions = [...(state.positions || [])].sort(
    (a, b) => (b.riding ? 1 : 0) - (a.riding ? 1 : 0) || (b.unrealizedPnl || 0) - (a.unrealizedPnl || 0),
  )
  openSymbolSet = new Set(positions.map((p) => p.symbol))
  renderIncoming()
  // Live view (Matt's word 2026-12-29): the paper book's open
  // positions have no reason to sit on the live tab — hide the
  // whole section while the book is in live mode. (The held-symbol
  // set above still updates, so the incoming ticker keeps marking
  // held coins.)
  if (state.mode === "live") {
    section.replaceChildren()
    section.hidden = true
    return
  }
  section.replaceChildren()
  section.hidden = positions.length === 0
  if (!positions.length) return
  const label = document.createElement("h2")
  label.className = "desk-label"
  label.textContent = "Open positions"
  section.append(label)
  for (const position of positions) {
    const strip = document.createElement("div")
    strip.className = position.riding ? "os-strip riding" : "os-strip"
    const left = document.createElement("div")
    const sym = document.createElement("span")
    sym.className = "os-sym"
    sym.textContent = position.symbol
    left.append(sym)
    if (position.riding) {
      const chip = document.createElement("span")
      chip.className = "os-rider-chip"
      const peakPct =
        typeof position.peakPrice === "number" && typeof position.entryPrice === "number" && position.entryPrice > 0
          ? (position.peakPrice / position.entryPrice - 1) * 100
          : null
      chip.textContent = peakPct === null ? "RIDER" : `RIDER · peak ${pct(peakPct)}`
      left.append(chip)
    }
    if (typeof position.ladderStepUsd === "number" && position.ladderStepUsd < ladderTopStepUsd()) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` probe $${position.ladderStepUsd}`
      left.append(tag)
    }
    if (typeof position.coinId === "string" && !position.coinId.startsWith("solana:")) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` · ${chainLabel(position.coinId)}`
      left.append(tag)
    }
    const inEl = document.createElement("span")
    inEl.className = "os-in"
    inEl.textContent = ` · ${money(position.costUsd)} in`
    left.append(inEl)
    const right = document.createElement("div")
    right.className = "os-right"
    const val = document.createElement("span")
    val.className = `os-val ${tone(position.unrealizedPnl)}`
    val.textContent = signedMoney(position.unrealizedPnl)
    const pctEl = document.createElement("span")
    pctEl.className = `os-pct ${tone(position.unrealizedPnl)}`
    pctEl.textContent = ` ${pct(position.unrealizedPct)}`
    const sell = document.createElement("button")
    sell.type = "button"
    sell.className = "os-sell"
    sell.dataset.sell = position.id
    sell.textContent = "Sell"
    right.append(val, pctEl, document.createTextNode(" "), sell)
    strip.append(left, right)
    section.append(strip)
  }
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
      note.textContent = "No route-confirmed picks right now — next screen in ~5 min."
      grid.append(note)
    }
    return
  }
  screened.textContent = serverPicks.computedAt
    ? `Screened ${formatPacificClock(new Date(serverPicks.computedAt))}`
    : "Screened just now"
  // Currently held coins, by coinId — a held pick's tile is
  // highlighted and carries the Sell button (Matt's word
  // 2026-12-23: "the tile highlight which ones we have bought
  // currently with a sell button just in case"). The held set is
  // the CURRENT VIEW's lane (Matt's word 2026-12-29, on the
  // "probe $5" screenshot): in live mode these are the live
  // book's positions with their actual dollars in (a $0.05 live
  // probe, a $2 step-up) — not the paper book's $5 step.
  const heldByCoinId = lastState?.mode === "live" && activeBook()
    ? new Map((activeBook().positions || []).map((p) => [p.coinId, { coinId: p.coinId, ladderStepUsd: p.costUsd, live: true }]))
    : new Map((lastState?.positions || []).map((p) => [p.coinId, p]))
  // Live tile numbers (Matt's word 2026-12-23): Liq, Vol and the
  // 24h change on a tile come from the latest feed listing when
  // one is on hand, so they move between screens. RT and gap stay
  // frozen — they are the screen's route-test verdict, and a
  // verdict must not drift away from the numbers it was computed
  // from.
  const liveByCoinId = new Map((feedListings || []).map((l) => [String(l.id), l]))
  // Dismissed traps for THIS screen only (the set is keyed to
  // this computedAt — a new screen brings them back if they
  // still qualify).
  const dismissedTraps = npDismissedTraps(serverPicks.computedAt || null)
  // Dismissible tiles: traps (pass === false) and BANNED tiles
  // (Matt's word 2026-12-23, on the LUNG screenshot) — a held
  // tile is never dismissible, it carries the Sell button.
  const visiblePicks = picks.filter((pick) =>
    !pick.pass || (pick.ladderBanned && !heldByCoinId.has(pick.coinId))
      ? !dismissedTraps.has(pick.coinId)
      : true,
  )
  grid.replaceChildren()
  if (!visiblePicks.length) {
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "No route-confirmed picks right now — next screen in ~5 min."
    grid.append(note)
    return
  }
  for (const pick of visiblePicks) {
    const tile = document.createElement("div")
    tile.className = pick.pass ? "np-tile" : "np-tile trap"
    const top = document.createElement("div")
    top.className = "np-top"
    const sym = document.createElement("span")
    sym.className = "np-sym"
    sym.textContent = pick.symbol
    const live = liveByCoinId.get(pick.coinId)
    const chg = document.createElement("span")
    chg.className = "np-chg"
    chg.textContent = npPct((live && typeof live.change24hPct === "number" ? live.change24hPct : pick.change24hPct) || 0)
    const chain = document.createElement("span")
    chain.className = "np-chain"
    chain.textContent = chainLabel(pick.coinId)
    top.append(sym, chain, chg)
    tile.append(top)
    if (pick.pass) {
      const meta = document.createElement("div")
      meta.className = "np-meta"
      const rt = typeof pick.roundTripPct === "number" ? `${pick.roundTripPct.toFixed(2)}%` : "—"
      const gap = typeof pick.buyGapPct === "number" ? pct(pick.buyGapPct) : "—"
      const liq = live && typeof live.liquidityUsd === "number" ? live.liquidityUsd : pick.liquidityUsd
      const vol = live && typeof live.volume24hUsd === "number" ? live.volume24hUsd : pick.volume24hUsd
      meta.textContent = `Liq ${compactUsd(liq || 0)} · Vol ${compactUsd(vol || 0)} · RT ${rt} · gap ${gap} · ${npAge(pick.ageMinutes)}`
      const why = document.createElement("div")
      why.className = "np-why"
      why.textContent = whyForView(pick.why)
      tile.append(meta, why)
      const held = heldByCoinId.get(pick.coinId)
      if (held) {
        // Held right now: highlight the tile, tag it with its
        // ladder step, and give it a Sell button wired to the same
        // book-key sell intent as the open-position strips.
        tile.classList.add("holding")
        const tag = document.createElement("div")
        tag.className = "np-holding"
        const step = typeof held.ladderStepUsd === "number" ? held.ladderStepUsd : null
        // Probe means "below this lane's top step" — the live
        // lane's top is the live test size ($2), the paper lane's
        // is the ladder's top step ($5). (The old label hardcoded
        // the threshold at 10, which called the paper $5 step a
        // "probe" — the mix-up Matt flagged 2026-12-29.)
        const topStep = held.live
          ? (typeof lastState?.settings?.liveTestBuyUsd === "number" && lastState.settings.liveTestBuyUsd > 0 ? lastState.settings.liveTestBuyUsd : 2)
          : ladderTopStepUsd()
        tag.textContent = step !== null && step < topStep ? `HOLDING · probe ${stepLabelUsd(step)}` : step !== null ? `HOLDING · ${stepLabelUsd(step)}` : "HOLDING"
        const sell = document.createElement("button")
        sell.type = "button"
        sell.className = "np-sell"
        if (held.live) sell.dataset.liveSell = held.coinId
        else sell.dataset.sell = held.id
        sell.textContent = "Sell"
        tile.append(tag, sell)
      } else if (pick.ladderBanned) {
        // Probe ladder: a coin that corpsed is banned for the rest
        // of the book — no entry, at any size, in either mode.
        // Same dismiss × as the trap tiles (Matt's word
        // 2026-12-23): view-only, keyed to this screen.
        tile.classList.add("banned")
        const banned = document.createElement("div")
        banned.className = "np-banned"
        banned.textContent = "BANNED — corpsed"
        tile.append(banned)
        const dismiss = document.createElement("button")
        dismiss.type = "button"
        dismiss.className = "np-dismiss"
        dismiss.dataset.dismissTrap = pick.coinId
        dismiss.textContent = "×"
        dismiss.title = "Dismiss until the next screen"
        dismiss.setAttribute("aria-label", `Dismiss ${pick.symbol} until the next screen`)
        tile.append(dismiss)
      } else {
        // Not held: the ladder step is information, not a button —
        // entries are named to Everest (manual mode) or happen on
        // their own (auto mode).
        const stepInfo = document.createElement("div")
        stepInfo.className = "np-step"
        const step = typeof pick.ladderStepUsd === "number" ? pick.ladderStepUsd : ladderStepsUsd[0]
        stepInfo.textContent = step < ladderTopStepUsd() ? `Next buy ${stepLabelUsd(step)} · probe` : `Step ${stepLabelUsd(step)} unlocked`
        tile.append(stepInfo)
      }
    } else {
      const trap = document.createElement("div")
      trap.className = "np-trap"
      trap.textContent = `TRAP — ${pick.trapReason || "failed the route test"} · ${npAge(pick.ageMinutes)}. ${whyForView(pick.why)}`
      tile.append(trap)
      // Traps only: a small × dismisses the tile from this
      // screen's view (persisted against this computedAt — the
      // next screen clears it). View-only; nothing is sent
      // anywhere.
      const dismiss = document.createElement("button")
      dismiss.type = "button"
      dismiss.className = "np-dismiss"
      dismiss.dataset.dismissTrap = pick.coinId
      dismiss.textContent = "×"
      dismiss.title = "Dismiss until the next screen"
      dismiss.setAttribute("aria-label", `Dismiss ${pick.symbol} until the next screen`)
      tile.append(dismiss)
    }
    grid.append(tile)
  }
}

async function fetchPicks() {
  try {
    const response = await fetch(`${RUNNER}/picks`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("picks unavailable")
    serverPicks = await response.json()
    applyLadderSteps(serverPicks)
    picksFailed = false
  } catch {
    picksFailed = true
  }
  renderNextPicks()
  renderIncoming()
}

// Ladder watch (Matt's word 2026-12-23): every coin with ladder
// progress from the runner's /ladder — where the token is right now,
// and, for held coins, the live P&L plus a Sell button on the chip
// itself (the same book-key sell intent as the position strips).
let ladderEntries = []
async function fetchLadder() {
  try {
    const response = await fetch(`${RUNNER}/ladder`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("ladder unavailable")
    const data = await response.json()
    ladderEntries = Array.isArray(data.entries) ? data.entries : []
  } catch {
    ladderEntries = []
  }
  renderLadderWatch()
}

function renderLadderWatch() {
  const el = $("np-ladder")
  if (!el) return
  // Live views (Matt's word 2026-12-29, extended 2026-12-30):
  // the watch strip shows the ACTIVE book's positions (the live
  // lane's, or the sim control lane's in the Live Test view) in
  // the full ladder-watch format — not the paper ladder's coins.
  // The picks grid and the rest of the Next Picks section hide
  // in live mode (see the .live-mode CSS); this strip is the
  // section's live face.
  if (lastState?.mode === "live") {
    renderLiveWatch(el)
    return
  }
  const byCoin = new Map((lastState?.positions ?? []).map((pos) => [pos.coinId, pos]))
  const entries = (ladderEntries || []).filter((e) => e && e.symbol)
  if (!entries.length) {
    el.hidden = true
    el.innerHTML = ""
    return
  }
  el.hidden = false
  el.innerHTML = ""
  const label = document.createElement("span")
  label.className = "np-ladder-label"
  label.textContent = "Ladder watch"
  el.append(label)
  for (const entry of entries) {
    const chip = document.createElement("span")
    chip.className = "np-ladder-chip" + (entry.banned ? " banned" : "")
    const sym = document.createElement("span")
    sym.className = "lw-sym"
    sym.textContent = entry.symbol
    chip.append(sym)
    const pos = byCoin.get(entry.coinId)
    const status = document.createElement("span")
    if (pos) {
      const pct = pos.costUsd ? (pos.unrealizedPnl / pos.costUsd) * 100 : 0
      const next = entry.nextStepUsd > entry.heldStepUsd ? ` · next $${entry.nextStepUsd}` : " · top step"
      status.textContent = `· in $${entry.heldStepUsd} · ${pct >= 0 ? "+" : "-"}${Math.abs(pct).toFixed(1)}%${next}`
    } else {
      status.textContent = `· in $${entry.heldStepUsd}`
    }
    chip.append(status)
    if (pos) {
      const sell = document.createElement("button")
      sell.type = "button"
      sell.className = "lw-sell"
      sell.dataset.sell = pos.id
      sell.textContent = "Sell"
      chip.append(sell)
    }
    el.append(chip)
  }
}

// The ladder watch's live face (Matt's word 2026-12-30: "can we
// add a ladder watch?" — the live views get the paper strip's
// full format): one chip per position in the paper chips' format
// (symbol · in $ · mark % · next step / top step), from the
// active book's serve-time marks. The ladder steps are THIS
// lane's own: live probes are $0.05 with the top step at the
// live size setting; the sim book carries its own top step from
// the race payload. Live chips carry a Sell pill wired to the
// same live-sell intent as the position strips; sim chips don't
// (fake money — nothing to sell). No stuck labels here either
// (same Matt word as the strips below): a retrying position's
// chip shows its mark like any other.
function renderLiveWatch(el) {
  const book = activeBook()
  const positions = book?.positions ?? []
  if (!positions.length) {
    el.hidden = true
    el.innerHTML = ""
    return
  }
  el.hidden = false
  el.innerHTML = ""
  const label = document.createElement("span")
  label.className = "np-ladder-label"
  label.textContent = "Ladder watch"
  el.append(label)
  const probeUsd = 0.05
  const topStepUsd = book?.sim
    ? (typeof book.topStepUsd === "number" && book.topStepUsd > 0 ? book.topStepUsd : null)
    : (typeof lastState?.settings?.liveTestBuyUsd === "number" && lastState.settings.liveTestBuyUsd > 0 ? lastState.settings.liveTestBuyUsd : null)
  for (const position of positions) {
    const chip = document.createElement("span")
    chip.className = "np-ladder-chip live-watch-chip"
    const sym = document.createElement("span")
    sym.className = "lw-sym"
    sym.textContent = position.symbol
    chip.append(sym)
    const status = document.createElement("span")
    let text = `· in $${position.costUsd}`
    if (typeof position.unrealizedPnlPct === "number") {
      const p = position.unrealizedPnlPct
      text += ` · ${p >= 0 ? "+" : "-"}${Math.abs(p).toFixed(1)}%`
    }
    if (topStepUsd !== null) {
      text += position.costUsd <= probeUsd + 0.001 ? ` · next $${topStepUsd}` : " · top step"
    }
    status.textContent = text
    chip.append(status)
    if (!book?.sim) {
      const sell = document.createElement("button")
      sell.type = "button"
      sell.className = "lw-sell"
      sell.dataset.liveSell = position.coinId
      sell.textContent = "Sell"
      chip.append(sell)
    }
    el.append(chip)
  }
}

// Incoming ticker (Matt's word 2026-12-23): feed listings that clear
// the picks' basic gates (measured chains, ≤2h old, ≥$5K liquidity, ≥+5%) but
// are not in the current picks yet and not currently held — the names
// the next screen will route-test. Pure display: the feed is fetched
// same-origin from /api/new; nothing here buys or screens.
async function fetchIncoming() {
  try {
    const response = await fetch("/api/new", { headers: { accept: "application/json" } })
    if (!response.ok) return
    const data = await response.json()
    feedListings = Array.isArray(data.listings) ? data.listings : null
  } catch {
    feedListings = null
  }
  renderIncoming()
  renderNextPicks()
}

function renderIncoming() {
  const el = $("np-incoming")
  if (!el) return
  if (!feedListings) {
    el.hidden = true
    return
  }
  const pickSymbols = new Set((serverPicks && Array.isArray(serverPicks.picks) ? serverPicks.picks : []).map((p) => p.symbol))
  const now = Date.now()
  const seen = new Set()
  const incoming = []
  const measuredChains = new Set(["solana", "ethereum", "base", "bnb chain", "robinhood"])
  for (const listing of feedListings) {
    if (!measuredChains.has(String(listing.chain || "").toLowerCase())) continue
    if ((listing.liquidityUsd || 0) < 2000) continue
    if ((listing.change24hPct || 0) < 5) continue
    const listedAt = Date.parse(listing.listedAt || "")
    if (!Number.isFinite(listedAt) || (now - listedAt) / 60000 > 120) continue
    if (pickSymbols.has(listing.symbol) || openSymbolSet.has(listing.symbol) || seen.has(listing.symbol)) continue
    seen.add(listing.symbol)
    incoming.push(listing)
  }
  incoming.sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0))
  if (!incoming.length) {
    el.hidden = true
    el.replaceChildren()
    return
  }
  el.hidden = false
  el.replaceChildren()
  const label = document.createElement("span")
  label.className = "np-incoming-label"
  label.textContent = "Token incoming…"
  el.append(label)
  for (const listing of incoming.slice(0, 10)) {
    const chip = document.createElement("span")
    chip.className = "np-incoming-chip"
    const chainName = String(listing.chain || "")
    chip.textContent = chainName.toLowerCase() === "solana"
      ? `${listing.symbol} ${pct(listing.change24hPct)}`
      : `${listing.symbol} · ${chainName} ${pct(listing.change24hPct)}`
    el.append(chip)
  }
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
    notes.push(`Showing the latest ${shown.length} of ${trades.length} closed trades.`)
  }
  more.textContent = notes.join(" ")
}

function render(state) {
  // View overlay (see the tabs-are-views note at viewMode): the
  // painters key on a binary mode, so the chosen view is laid
  // over the view object — Live Test paints exactly like Live
  // but fed by the simulation (see activeBook), Paper paints
  // like paper. The server's own mode is untouched.
  if (viewMode === null) viewMode = state?.mode === "live" ? "live" : "paper"
  if (state) state = { ...state, mode: viewMode === "paper" ? "paper" : "live" }
  lastState = state
  renderDaily()
  // Sim-adjusted headline figures (Matt's word 2026-12-20, "Make the
  // sim drop the cash tile when I sweep"): the Cash, Equity and Total
  // P&L tiles show the book AS IF the profit the USDC sim has swept
  // had already left it, so a sim sweep visibly moves money out of
  // the tiles. The paper engine and the runner's state are untouched
  // — the footer raw line keeps the official un-swept record.
  const startBalance = state.settings?.startingBalance || 100
  // Live Test mode (restored 2026-12-24): the sim strip is hidden in
  // live mode, so the tiles show the official un-swept figures — the
  // same figures the footer raw line keeps. In live mode the sweep
  // that matters is the live lane's own (see renderLiveBook).
  const fig = state.mode === "live"
    ? { cash: state.cash, equity: state.equity, totalPnl: typeof state.totalPnl === "number" ? state.totalPnl : state.equity - startBalance, sweptShown: 0 }
    : simAdjustedFigures({ cash: state.cash, equity: state.equity, startingBalance: startBalance }, paperUsdc.totalSwept)
  $("cash").textContent = money(fig.cash)
  $("equity").className = `stat ${tone(fig.totalPnl)}`
  $("equity").textContent = money(fig.equity)
  // Realized net of the sim sweep, floored at zero in paper mode
  // (Matt's word 2026-12-26, same rule as the Potential tile): since
  // the per-sale sweep change, a close that flips to a corpse after
  // its profit already swept leaves realized below totalSwept, and
  // the raw difference reads as a loss that is really profit already
  // sitting in the pot. Swept counts as settled at zero, never
  // negative. Live mode has no sim sweep (sweptShown is 0), so the
  // official figures pass through untouched.
  const rawShownRealized = Math.round((state.realizedPnl - (fig.sweptShown || 0)) * 100) / 100
  const shownRealized = state.mode === "live" ? rawShownRealized : Math.max(0, rawShownRealized)
  const shownTotalPnl = state.mode === "live"
    ? fig.totalPnl
    : Math.round((shownRealized + state.unrealizedPnl) * 100) / 100
  const pnl = $("pnl")
  pnl.className = `stat ${tone(shownTotalPnl)}`
  pnl.replaceChildren()
  const pnlArrow = document.createElement("span")
  pnlArrow.className = "pnl-arrow"
  pnlArrow.textContent = shownTotalPnl > 0 ? "▲" : shownTotalPnl < 0 ? "▼" : "•"
  const pnlPct = document.createElement("span")
  pnlPct.className = "pnl-pct"
  pnlPct.textContent = ` (${pct((shownTotalPnl / startBalance) * 100)})`
  pnl.append(pnlArrow, document.createTextNode(` ${signedMoney(shownTotalPnl)}`), pnlPct)
  // Swept profit leaves the split line too (Matt's word 2026-12-21):
  // the tiles above already drop sim-swept profit via
  // simAdjustedFigures, so the line shows realized NET of the sim's
  // total swept — otherwise swept money would be counted twice on
  // the same tile. The official un-swept realized still lives in the
  // /book view and the sim strip itself.
  $("pnl-split").textContent = `Realized ${signedMoney(shownRealized)} · open ${signedMoney(state.unrealizedPnl)}`
  // Headline tiles follow the mode (Matt's word 2026-12-29: "live
  // area should be for the live area and the simulation should be
  // for the simulation"): in live mode the Cash / Equity / Total
  // P&L tiles show the live lane's own numbers and the paper-only
  // tiles hide; in paper mode everything above stands as rendered.
  const statsSection = document.querySelector(".stats")
  if (statsSection) statsSection.classList.toggle("live-mode", state.mode === "live")
  if (state.mode === "live") {
    if (viewMode === "test") applySimHeadlineTiles()
    else applyLiveHeadlineTiles()
  }
  // Next Picks section follows the mode too (Matt's word
  // 2026-12-29): in live mode its paper parts (header, probe-mode
  // line, incoming ticker, picks grid, footer note) hide — only
  // the watch strip stays, showing the live positions.
  const npSection = $("next-picks")
  if (npSection) npSection.classList.toggle("live-mode", state.mode === "live")
  // Manual Desk tiles (Matt's word 2026-12-23): realized, the
  // counted record, and the corpse toll, from the same view trades
  // the Scorecard judges — suspects stay out of the record, and a
  // NO EXIT corpse (flipReal false, not a suspect print) counts on
  // its own tile at the stake it deducted.
  // Potential tile (Matt's word 2026-12-23): exactly the two numbers
  // in the split line above added together — realized (net of the
  // sim sweep, same as the line) plus open unrealized — so the tile
  // always matches the split line. Deliberately NOT derived from
  // equity, which carries the starting balance and the raw line's
  // adjustments.
  const potentialTile = $("tile-potential")
  if (potentialTile) {
    // shownRealized is already floored at zero on its swept side
    // (see its definition above), so this tile inherits the rule.
    const potential = shownRealized + state.unrealizedPnl
    potentialTile.className = `stat ${tone(potential)}`
    potentialTile.textContent = signedMoney(potential)
  }
  const allTrades = state.trades || []
  const isCorpseTrade = (trade) => trade.flipReal === false && !isSuspectPrint(trade)
  const corpseTrades = allTrades.filter(isCorpseTrade)
  const countedTrades = allTrades.filter((trade) => !isCorpseTrade(trade) && !isSuspectPrint(trade))
  // Total Profit (Matt's word 2026-12-26: no wins/losses on this
  // tile - just the whole book's profit). Read straight from the
  // view's official cumulative realized, the same permanent counter
  // the runner keeps: counted wins and losses minus every corpse's
  // deducted stake, over the book's entire life. NEVER re-summed
  // from state.trades - that list is capped at 500 closes, so a
  // tile computed from it silently shrinks to a rolling window
  // (Matt caught exactly that on 2026-12-26: the tile showed
  // +$11.58 for the last ~5.5 hours while the book stood at +$653).
  const totalProfitTile = $("tile-total-profit")
  if (totalProfitTile) {
    const totalProfit = Math.round((state.realizedPnl || 0) * 100) / 100
    totalProfitTile.className = `stat ${tone(totalProfit)}`
    totalProfitTile.textContent = signedMoney(totalProfit)
  }
  // Day start + running duration under Total Profit (Matt's
  // word 2026-12-23): when this book started (its reset time,
  // state.createdAt) in Pacific time, and how long it has been
  // running, recomputed on every render so the duration stays
  // current while the page sits open.
  const dayStartTile = $("tile-day-start")
  if (dayStartTile) {
    const startedMs = Date.parse(state.createdAt || "")
    if (Number.isFinite(startedMs)) {
      const startLabel = new Date(startedMs).toLocaleTimeString("en-US", {
        timeZone: "America/Los_Angeles",
        hour: "numeric",
        minute: "2-digit",
      })
      const elapsedMin = Math.max(0, Math.floor((Date.now() - startedMs) / 60_000))
      const duration =
        elapsedMin >= 60
          ? `${Math.floor(elapsedMin / 60)}h ${elapsedMin % 60}m`
          : `${elapsedMin}m`
      dayStartTile.textContent = `Started ${startLabel} PT · ${duration} in`
    } else {
      dayStartTile.textContent = ""
    }
  }
  const corpsesTile = $("tile-corpses")
  if (corpsesTile) {
    const deducted = corpseTrades.reduce((sum, trade) => sum + (trade.costUsd || 0), 0)
    corpsesTile.className = `stat ${corpseTrades.length ? "down" : "flat"}`
    corpsesTile.textContent = corpseTrades.length ? `${corpseTrades.length} · ${signedMoney(-deducted)}` : "0"
  }
  const rideTop = state.rideLane || { count: 0, totalPnlUsd: 0, flatLineUsd: 0, bestPeakPct: null }
  // Live view: applyLiveHeadlineTiles owns this tile (the live
  // lane's rider numbers) — the paper figures must not overwrite
  // it there (Matt's word 2026-12-29: riders tile back in the
  // live area).
  if (state.mode !== "live") {
    const ridersPnl = $("riders-pnl")
    ridersPnl.className = `stat ${tone(rideTop.totalPnlUsd)}`
    ridersPnl.textContent = signedMoney(rideTop.totalPnlUsd)
    // Riders meta (Matt's word 2026-12-26): spell out the per-rider
    // flat math on the actual size basis - the bare total ("+$10.00")
    // read as a $10 trade size when it was 25 riders x $0.40 on $5.
    // Both figures derive from flatLineUsd so the label stays honest
    // if sizes ever mix (they become the average rider's numbers).
    $("riders-meta").textContent = rideTop.count
      ? `${rideTop.count} rider${rideTop.count === 1 ? "" : "s"} \u00b7 flat line ${signedMoney(Math.round((rideTop.flatLineUsd / rideTop.count) * 100) / 100)} each on ${money(Math.round((rideTop.flatLineUsd / (0.08 * rideTop.count)) * 100) / 100)} \u00b7 ${signedMoney(rideTop.flatLineUsd)} total`
      : "No riders yet"
  }
  const rawLine = $("raw-line")
  // Live view: the footer line is the live book's count (rendered
  // by renderLiveRawLine); the paper quarantine figures below are
  // zeroed out so the paper line never fires in live mode.
  if (state.mode === "live") renderLiveRawLine()
  const q = state.mode === "live" ? 0 : state.quarantinedUsd || 0
  const heldOut = state.mode === "live" ? 0 : state.markSuspectExcludedUsd || 0
  const u = state.mode === "live" ? 0 : state.unroutableUsd || 0
  const uCount = state.mode === "live" ? 0 : state.unroutableCount || 0
  if (state.mode !== "live" && (q || heldOut || uCount)) {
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
  } else if (state.mode !== "live") {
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
  const warning = $("warning")
  warning.hidden = !state.warning
  warning.textContent = state.warning || ""
  renderPaperUsdc(state)
  paintMode(state)
  renderTicker(state)
  renderQuickSell(state)
  // Probe ladder mode, plainly in the picks header (Matt's word
  // 2026-12-23): AUTO when the runner enters picks on its own,
  // MANUAL when entries are named to Everest one at a time.
  const npMode = $("np-mode")
  if (npMode) npMode.textContent = state.settings?.probeAuto ? "Probe ladder: AUTO" : "Probe ladder: MANUAL"
  const npModeToggle = $("np-mode-toggle")
  if (npModeToggle) npModeToggle.textContent = state.settings?.probeAuto ? "Switch to manual" : "Switch to auto"
  // Re-render the picks so HOLDING highlights track the book.
  renderNextPicks()
  noteClosedTrades(state.trades || [])
  renderClosedCompact(state)
  renderScorecard(state)
  paintNextBuy()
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

// Daily-tab rows from the latest /book payload (see applyBookPayload).
let dailyDays = []

// The sweepable total the amount input was last prefilled with;
// the input re-prefills whenever that total changes (a new trade
// banked more profit, or a sweep took some) — except while Matt is
// typing in it, so an edit is never clobbered mid-keystroke.
let paperUsdcPrefillFor = null

// Daily tab (Matt's word 2026-12-24): one row per Pacific calendar
// day from the runner's `daily` rows — the day's record, its realized
// net of that day's corpse deductions, and the USDC swept that day —
// plus a totals row over the recorded days.
function renderDaily() {
  const wrap = $("daily-rows")
  if (!wrap) return
  wrap.replaceChildren()
  // Live mode (Matt's word 2026-12-29): the Daily tab carries the
  // LIVE lane's own per-day record, grouped from the /livebook
  // payload — the paper book's daily rows belong to paper mode.
  // Until the first livebook fetch lands (liveBookLatest still
  // null) the paper rows show; renderLiveBook re-runs this render
  // the moment the payload arrives, so the tab switches over.
  if (viewMode === "test") {
    if (simRaceLatest) renderSimDaily(wrap)
    else {
      const p = document.createElement("p")
      p.className = "meta"
      p.textContent = "The simulation's daily record loads with its first read."
      wrap.appendChild(p)
    }
    return
  }
  if (lastState && lastState.mode === "live" && liveBookLatest) {
    renderLiveDaily(wrap)
    return
  }
  if (!dailyDays.length) {
    const p = document.createElement("p")
    p.className = "meta"
    p.textContent = "No days recorded yet."
    wrap.appendChild(p)
    return
  }
  const fmtDay = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })
  let tw = 0, tl = 0, treal = 0, tswept = 0, tcorpses = 0
  const addRow = (label, d, isTotal, sweptOnly) => {
    const row = document.createElement("div")
    row.className = isTotal ? "daily-row daily-total" : "daily-row"
    const dateEl = document.createElement("div")
    dateEl.className = "daily-date"
    dateEl.textContent = label
    const main = document.createElement("div")
    main.className = "daily-main"
    const meta = document.createElement("div")
    meta.className = "daily-meta meta"
    if (sweptOnly) {
      main.textContent = `💵 USDC swept ${money(d.sweptUsd || 0)}`
      meta.textContent = "Daily recording started Dec 25 — only the swept total survives for these days."
    } else {
      // Matt's word 2026-12-26: the USDC swept amount is the money
      // number on a day row — it sits in the green main-line slot.
      // Shape history 2026-12-27: swept + net tried in the morning
      // ("you can keep the + net"), then Matt removed the net the
      // same day ("Get rid of the net on the daily"). Matt's word
      // 2026-12-28: add the net back in — rows are swept + net, no
      // wins–losses. Meta: corpses + closes. The totals row carries
      // its net the same way; the baseline row stays swept-only.
      const swept = document.createElement("span")
      swept.className = `daily-real ${tone(d.sweptUsd || 0)}`
      swept.textContent = money(d.sweptUsd || 0)
      const net = document.createElement("span")
      net.className = `daily-real ${tone(d.realizedUsd || 0)}`
      net.textContent = signedMoney(d.realizedUsd || 0)
      main.append(swept, document.createTextNode(" · net "), net)
      const corpseBit = d.corpses
        ? `☠️ ${d.corpses} corpse${d.corpses === 1 ? "" : "s"} (${signedMoney(-(d.corpseDeductedUsd || 0))})`
        : "☠️ 0 corpses"
      meta.textContent = `${corpseBit} · ${d.closes || 0} closes`
    }
    row.append(dateEl, main, meta)
    wrap.appendChild(row)
  }
  for (const d of dailyDays) {
    tw += d.wins || 0
    tl += d.losses || 0
    treal += d.realizedUsd || 0
    tswept += d.sweptUsd || 0
    tcorpses += d.corpses || 0
    const [y, m, dd] = String(d.date).split("-").map(Number)
    addRow(fmtDay.format(new Date(Date.UTC(y, (m || 1) - 1, dd || 1))), d, false)
  }
  // Baseline row (Matt's word 2026-12-26): profit swept on Dec 23–24,
  // before daily recording started, never got a per-day row, so the
  // tab's swept total fell short of the book's real totalSwept. Show
  // the difference as one labeled swept-only row and fold it into the
  // totals row so the tab reconciles with the sweep strip to the cent.
  // Since 2026-12-27 the day rows serve GROSS swept (never goes
  // down), so the baseline reconciles against the lifetime gross
  // (totalSweptGross) instead of the pot.
  const grossTotal = (paperUsdc.totalSweptGross ?? paperUsdc.totalSwept) || 0
  const baselineSwept = Math.round((grossTotal - tswept) * 100) / 100
  if (baselineSwept > 0.004) {
    addRow("Dec 23–24 · before daily recording", { sweptUsd: baselineSwept }, false, true)
    tswept = Math.round((tswept + baselineSwept) * 100) / 100
  }
  addRow(`Total · ${dailyDays.length} recorded day${dailyDays.length === 1 ? "" : "s"}`, {
    wins: tw,
    losses: tl,
    closes: dailyDays.reduce((s, d) => s + (d.closes || 0), 0),
    realizedUsd: Math.round(treal * 100) / 100,
    sweptUsd: Math.round(tswept * 100) / 100,
    corpses: tcorpses,
    corpseDeductedUsd: Math.round(dailyDays.reduce((s, d) => s + (d.corpseDeductedUsd || 0), 0) * 100) / 100,
  }, true)
}

// Live Daily tab (Matt's word 2026-12-29): the live lane's per-day
// record, grouped from the /livebook payload — trades by the
// Pacific date they closed, sweeps by the Pacific date they
// landed. A day's swept figure sums usdValueUsd over status "ok"
// sweeps only — the same field and filter the lane's own
// totalSweptUsd uses, so the tab reconciles with the live summary.
// Paper mode never reaches this function; its rows come from the
// /book daily rows in renderDaily above.
// Daily tab in the Live Test view: the control lane's own
// per-day rows (closes, W–L, net, swept per Pacific day),
// rendered in the live daily rows' shape.
function renderSimDaily(wrap) {
  const lane = simRaceLatest?.lanes?.[0]
  const days = Array.isArray(lane?.daily) ? lane.daily : []
  if (!days.length) {
    const p = document.createElement("p")
    p.className = "meta"
    p.textContent = "No simulated trades yet — the Live Test daily record starts with its first close."
    wrap.appendChild(p)
    return
  }
  const dayLabelFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric" })
  const addRow = (label, b, isTotal) => {
    const row = document.createElement("div")
    row.className = isTotal ? "daily-row daily-total" : "daily-row"
    const dateEl = document.createElement("div")
    dateEl.className = "daily-date"
    dateEl.textContent = label
    const main = document.createElement("div")
    main.className = "daily-main"
    const net = document.createElement("span")
    net.className = `daily-real ${tone(b.netUsd)}`
    net.textContent = signedMoney(Math.round(b.netUsd * 100) / 100)
    const swept = document.createElement("span")
    swept.className = `daily-real ${tone(b.sweptUsd)}`
    swept.textContent = money(Math.round(b.sweptUsd * 100) / 100)
    main.append(net, document.createTextNode(" · swept "), swept)
    const meta = document.createElement("div")
    meta.className = "daily-meta meta"
    meta.textContent = `${b.wins}W – ${b.losses}L · ${b.closes} close${b.closes === 1 ? "" : "s"}`
    row.append(dateEl, main, meta)
    wrap.appendChild(row)
  }
  let tCloses = 0, tWins = 0, tLosses = 0, tNet = 0, tSwept = 0
  for (const d of [...days].reverse()) {
    tCloses += d.closes; tWins += d.wins; tLosses += d.losses; tNet += d.netPnlUsd; tSwept += d.sweptUsd
    addRow(dayLabelFmt.format(new Date(`${d.date}T12:00:00Z`)), { closes: d.closes, wins: d.wins, losses: d.losses, netUsd: d.netPnlUsd, sweptUsd: d.sweptUsd }, false)
  }
  addRow(`Total · ${days.length} sim day${days.length === 1 ? "" : "s"}`, { closes: tCloses, wins: tWins, losses: tLosses, netUsd: tNet, sweptUsd: tSwept }, true)
}

function renderLiveDaily(wrap) {
  const payload = liveBookLatest || {}
  const trades = Array.isArray(payload.trades) ? payload.trades : []
  const sweeps = Array.isArray(payload.sweeps) ? payload.sweeps : []
  const dayPartsFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
  const dayLabelFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric" })
  const byDay = new Map()
  const bucketFor = (at) => {
    const pv = {}
    for (const part of dayPartsFmt.formatToParts(at)) pv[part.type] = part.value
    const key = `${pv.year}-${pv.month}-${pv.day}`
    if (!byDay.has(key)) byDay.set(key, { labelAt: at, closes: 0, wins: 0, losses: 0, netUsd: 0, sweptUsd: 0 })
    return byDay.get(key)
  }
  for (const t of trades) {
    if (!t || !t.closedAt) continue
    const at = new Date(t.closedAt)
    if (Number.isNaN(at.getTime())) continue
    const b = bucketFor(at)
    const pnl = Number(t.pnlUsd) || 0
    b.closes += 1
    if (pnl > 0) b.wins += 1
    else if (pnl < 0) b.losses += 1
    b.netUsd += pnl
  }
  for (const s of sweeps) {
    if (!s || s.status !== "ok" || !s.at) continue
    const at = new Date(s.at)
    if (Number.isNaN(at.getTime())) continue
    bucketFor(at).sweptUsd += Number(s.usdValueUsd) || 0
  }
  if (!byDay.size) {
    const p = document.createElement("p")
    p.className = "meta"
    p.textContent = "No live trades yet — the live lane's daily record starts with its first close."
    wrap.appendChild(p)
    return
  }
  const addRow = (label, b, isTotal) => {
    const row = document.createElement("div")
    row.className = isTotal ? "daily-row daily-total" : "daily-row"
    const dateEl = document.createElement("div")
    dateEl.className = "daily-date"
    dateEl.textContent = label
    const main = document.createElement("div")
    main.className = "daily-main"
    const net = document.createElement("span")
    net.className = `daily-real ${tone(b.netUsd)}`
    net.textContent = signedMoney(Math.round(b.netUsd * 100) / 100)
    const swept = document.createElement("span")
    swept.className = `daily-real ${tone(b.sweptUsd)}`
    swept.textContent = money(Math.round(b.sweptUsd * 100) / 100)
    main.append(net, document.createTextNode(" · swept "), swept)
    const meta = document.createElement("div")
    meta.className = "daily-meta meta"
    meta.textContent = `${b.wins}W – ${b.losses}L · ${b.closes} close${b.closes === 1 ? "" : "s"}`
    row.append(dateEl, main, meta)
    wrap.appendChild(row)
  }
  let tCloses = 0, tWins = 0, tLosses = 0, tNet = 0, tSwept = 0
  const keys = [...byDay.keys()].sort().reverse()
  for (const key of keys) {
    const b = byDay.get(key)
    tCloses += b.closes
    tWins += b.wins
    tLosses += b.losses
    tNet += b.netUsd
    tSwept += b.sweptUsd
    addRow(dayLabelFmt.format(b.labelAt), b, false)
  }
  addRow(`Total · ${keys.length} live day${keys.length === 1 ? "" : "s"}`, {
    closes: tCloses, wins: tWins, losses: tLosses, netUsd: tNet, sweptUsd: tSwept,
  }, true)
}

function renderPaperUsdc(view) {
  const strip = $("paper-usdc")
  if (!strip) return
  // Live view (Matt's word 2026-12-29): this panel is the PAPER
  // sweep simulation — its swept balance and its "Auto-swept …
  // (take profit)" activity notes are paper sells surfacing on
  // the live tab. Hide the whole section while the book is in
  // live mode; the live sweep row lives in the Live test card.
  // Paper mode renders it exactly as before.
  if (resolveMode(view) === "live") {
    strip.hidden = true
    return
  }
  strip.hidden = false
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

function compactUsd(value) {
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return money(value)
}

async function refreshBook(options = {}) {
  const announce = options.announce === true
  try {
    await fetchBook()
    showAccount()
    void fetchPicks()
    void fetchIncoming()
    void fetchLadder()
    if (announce) setMessage("")
  } catch (error) {
    const warning = error instanceof Error && error.message ? error.message : "Couldn't reach the DayDip book."
    setMessage(warning, true)
    showAccount()
  }
}

function requestBookRefresh() {
  enqueue(() => refreshBook({ announce: false }))
}

function tickClock() {
  $("clock").textContent = formatPacificClock(new Date())
  paintNextBuy()
}

// Tabs are VIEWS (Matt's word 2026-12-29 evening: "'Live Test'
// shouldn't be real money but simulate what the 'live' tab would
// be like" — and "tabs are views only, everything keeps
// running"). Three views:
//   paper — the paper book, as originally.
//   test  — Live Test: the live-rules simulation on fake money
//           (real quotes; cash, equity, sweeps like live) — the
//           Live tab rehearsed, no real money behind it.
//   live  — the real lane: the wallet, real positions, real P&L.
// The view is a display preference kept in browser storage like
// the theme. It NEVER reaches the runner: the server mode and
// the arm flag stay the real-money gates (the runner executes
// live trades only when its mode is live AND a wallet key
// parses AND the arm flag is set — none of that is settable
// from this page), and every system — paper book, sim lanes,
// live lane — keeps running whatever tab is up. Switching tabs
// needs no book key and starts or stops nothing.
let viewMode = null
try {
  const v = window.localStorage.getItem("daydip-view")
  if (v === "paper" || v === "test" || v === "live") viewMode = v
} catch { /* storage unavailable */ }
let simRaceLatest = null
let simBookLatest = null

// The book the live-shaped painters read in this view: the
// simulation's control lane dressed as a live book while the
// Live Test tab is up; the real live book otherwise.
function activeBook() {
  return viewMode === "test" ? simBookLatest : liveBookLatest
}
let liveBookInFlight = false
let liveBookFetchedAt = 0
let simRaceInFlight = false
let simRaceFetchedAt = 0
let liveSweepNote = ""
let simPanelInFlight = false
let simPanelFetchedAt = 0
let simPanelLatest = null
let simSweepNote = ""
let liveBookLatest = null
let liveWalletUsdLast = null

function resolveMode(view) {
  return view && view.mode === "live" ? "live" : "paper"
}

function paintMode(view) {
  const paperBtn = $("mode-paper")
  const liveBtn = $("mode-live")
  const fullBtn = $("mode-livefull")
  if (paperBtn && liveBtn) {
    paperBtn.classList.toggle("active", viewMode === "paper")
    paperBtn.setAttribute("aria-pressed", viewMode === "paper" ? "true" : "false")
    liveBtn.classList.toggle("active", viewMode === "test")
    liveBtn.setAttribute("aria-pressed", viewMode === "test" ? "true" : "false")
  }
  if (fullBtn) {
    fullBtn.classList.toggle("active", viewMode === "live")
    fullBtn.setAttribute("aria-pressed", viewMode === "live" ? "true" : "false")
  }
  const banner = $("live-banner")
  if (banner) {
    banner.hidden = viewMode === "paper"
    // The banner's size text derives from the live test size
    // setting like every other size label (push221).
    if (viewMode === "test") banner.textContent = "LIVE TEST — A SIMULATION OF THE LIVE SYSTEM. FAKE MONEY, REAL QUOTES, THE LIVE LANE'S OWN RULES."
    else if (viewMode === "live") banner.textContent = "LIVE MODE — real SOL trades at " + liveSizeText() + " test size. Full size is a separate switch, not this view."
  }
  const card = $("live-test-card")
  if (card) card.hidden = viewMode !== "live"
  const cardTitle = $("live-card-title")
  if (cardTitle) cardTitle.textContent = "Live"
  const simCard = $("sim-card")
  // The 5-lane race section stays hidden in every view at
  // Matt's word 2026-12-31 ("get rid of the 5 lane race for
  // now — mirror the Live tab"): the Live Test tab shows the
  // control lane dressed as the live book, nothing more. The
  // lanes keep running server-side and renderSimRace still
  // paints this section, so restoring the race listing is
  // putting `viewMode !== "test"` back on the line below.
  if (simCard) simCard.hidden = true
  // The Live Test sweep panel (Matt's word 2026-12-31) shows
  // only in the Live Test view, in the live card's slot on the
  // page; its painter is fed by GET /livesim.
  const simPanelCard = $("sim-panel-card")
  if (simPanelCard) simPanelCard.hidden = viewMode !== "test"
  if (viewMode === "test") maybeFetchSimRace()
  if (viewMode === "test") maybeFetchSimPanel()
  // The USDC sweep rehearsal is the paper book's own panel:
  // visible only in the paper view.
  const sim = $("paper-usdc")
  if (sim) sim.hidden = viewMode !== "paper"
  if (viewMode === "live") maybeFetchLiveBook()
  // The rules card rides the /book render cycle too, so the
  // live top step it names tracks the settings payload.
  renderRules()
  // The sim open strip rides the same cycle (push241): its
  // card's visibility is settled above, and the strip itself
  // repaints from simBookLatest whenever a render lands.
  renderSimOpenStrip()
}

function liveSizeText() {
  const v = lastState?.settings?.liveTestBuyUsd
  return typeof v === "number" && v > 0 ? "$" + (Number.isInteger(v) ? String(v) : v.toFixed(2)) : "$3"
}

// Rules card (Matt's word 2026-12-31: "add a rules tab for
// each tab like what we have going on"). One card whose body
// lists the ACTIVE lane's current rules in plain language,
// grouped Money & size / Entries / Exits & riders / Safety
// rails / Sweep. It repaints inside setView itself (the
// push232 lesson: a surface fed by the active view repaints
// on the switch, not only on its own fetch cycle) and again
// whenever a payload it reads from lands.
//
// Values that live in payloads are read live, never baked:
// the live top step comes from /book settings via
// liveSizeText(), the sim seed and top step from the
// /livesimrace payload, and the auto-sweep states from
// /livebook and /livesim. Everything else is a worker or
// engine constant verified against source at build time —
// each builder names its source constants so a future rule
// change knows exactly what to update here.
function renderRules() {
  const body = $("rules-body")
  if (!body) return
  const title = $("rules-title")
  const groups = viewMode === "test" ? rulesSimGroups() : viewMode === "live" ? rulesLiveGroups() : rulesPaperGroups()
  if (title) {
    title.textContent = viewMode === "test"
      ? "📋 Rules — Live Test (control lane)"
      : viewMode === "live"
        ? "📋 Rules — Live (real money)"
        : "📋 Rules — Paper (Book #5)"
  }
  body.replaceChildren()
  for (const [head, lines] of groups) {
    const div = document.createElement("div")
    div.className = "rules-group"
    const h = document.createElement("h3")
    h.textContent = head
    div.append(h)
    for (const line of lines) {
      const p = document.createElement("p")
      p.textContent = line
      div.append(p)
    }
    body.append(div)
  }
}

// Paper rules. Sources (daydip-full/src): paper.ts
// LADDER_STEPS_USD [0.01, 1], PROBE_TAKE_PROFIT_PCT 4,
// PROBE_STOP_LOSS_PCT 4, applyRiskExits (probe confirms on 1
// tick, top steps on 2, exits book at the line),
// RIDE_TRAIL_FACTOR 0.95, RIDE_FLOOR_FACTOR 1.04,
// RIDE_HARD_BANK_FACTOR 2, RIDE_TIME_CAP_MS 2h,
// MAX_HOLD_MS 4h; defaults.ts takeProfitPct 8, stopLossPct 2,
// tradeFeeUsd 0.05. The $30 bank is Book #5's stored starting
// balance (reset 2026-12-30) and the $3 sweep cash floor is
// the sweep peg's stored setting — both verified at build.
function rulesPaperGroups() {
  return [
    ["Money & size", [
      "Bank: $30 (Book #5). Ladder: 1¢ probe → $1 top step.",
      "Trading fee: 5¢ on each top-step trade.",
    ]],
    ["Entries", [
      "Probes buy on their own from the screened picks. A probe that closes at breakeven or better unlocks the $1 top step for that coin.",
    ]],
    ["Exits & riders", [
      "Probe: out at +4% or −4%, decided on a single tick.",
      "Top step: take profit at +8%, stop at −2%. The price has to hold past the line for 2 ticks, and the exit books at the line itself.",
      "Riders: a top step that confirms +8% while still rising rides instead of selling. It sells when the price falls to 95% of its peak (the line never sits below +4% over entry), banks everything at +100%, and the ride ends after 2 hours.",
      "Anything still open after 4 hours sells at market.",
    ]],
    ["Safety rails", [
      "No re-buys: a coin that has closed is not bought again.",
      "A coin that dies with no exit (a corpse) is banned from the ladder unless it is forgiven.",
    ]],
    ["Sweep", [
      "Profit sweeps into the pot, and the pot settles to the book's total profit — always leaving at least $3 of cash in the book. The Daily figure is the gross amount swept.",
    ]],
  ]
}

// The rider/exit lines shared by the Live Test control lane
// and the real Live lane — both run LIVE_EXIT_RULES_DEFAULT
// in worker.ts: LIVE_TP_PCT 8, stopPct 6 on
// LIVE_STOP_CONFIRM_PASSES 2, LIVE_PROBE_TP_PCT 4,
// LIVE_STOP_LOSS_PCT 10, LIVE_PROBE_MAX_HOLD_MS 5 min,
// LIVE_MAX_HOLD_MS 4h, LIVE_RIDER_HARD_BANK_PCT 100,
// LIVE_RIDER_BANK_HALF_PEAK_PCT 50, LIVE_RIDER_TRAIL_KEEP
// 0.95, LIVE_RIDER_MIN_KEEP 1.04 (+4% floor),
// LIVE_RIDER_MAX_MS 2h.
function rulesSharedExitLines() {
  return [
    "Probe: out at +4% or −10%, and gone after 5 minutes either way.",
    "Top step: take profit at +8%, stop at −6%. The stop has to cross on two passes in a row — one flicker doesn't stop it.",
    "Riders: a top step that crosses +8% while rising to a new peak rides instead of selling. It sells when the price falls to 95% of its peak (the line never sits below +4% over entry). At a +50% peak, half is banked and the rest keeps riding. Everything banks at +100%, and a ride ends after 2 hours.",
    "Anything still open after 4 hours sells at market.",
  ]
}

// Live Test (control lane) rules. Sources (worker.ts):
// LIVE_PROBE_USD 0.05, LIVE_SIM_MAX_POSITIONS 10,
// LIVE_TOPSTEP_DAILY_BREAKER_USD −3, the sim toll mirror
// (LIVE_SIM_TX_FEE_LAMPORTS + LIVE_SIM_MINT_RENT_LAMPORTS,
// charged to lane cash). The seed and the top step are read
// from the /livesimrace payload (the simconfig top step);
// the auto-sweep state is the control lane's flag on
// /livesim (absent = ON).
function rulesSimGroups() {
  const lane = simRaceLatest?.lanes?.find((l) => l.id === "control") || simRaceLatest?.lanes?.[0] || null
  const seed = typeof lane?.seedEquityUsd === "number" ? lane.seedEquityUsd : 100
  const top = typeof simBookLatest?.topStepUsd === "number" ? simBookLatest.topStepUsd : (typeof lane?.topStepUsd === "number" ? lane.topStepUsd : 5)
  const autoSweepOn = simPanelLatest ? simPanelLatest.autoSweep !== false : null
  return [
    ["Money & size", [
      `Fake money — a simulation. Bank: ${"$" + (Number.isInteger(seed) ? String(seed) : seed.toFixed(2))} seed for this race. Ladder: 5¢ probe → ${"$" + (Number.isInteger(top) ? String(top) : top.toFixed(2))} top step. Up to 10 positions at once.`,
    ]],
    ["Entries", [
      "Same picks and screens as the real lane: a probe that closes flat or better unlocks the top step for that coin.",
    ]],
    ["Exits & riders", rulesSharedExitLines()],
    ["Safety rails", [
      "Top-step breaker: if today's top-step closes reach −$3, top steps pause until tomorrow. Probes keep going.",
      "Tolls mirror the real lane: every buy and sell is charged the real per-swap fee, and the first buy of a coin is charged the real one-time coin-account deposit — both come out of the lane's cash, so the friction here matches Live.",
    ]],
    ["Sweep", [
      `Profit can be swept to the sim pot with the Take profit button on this tab. Auto-sweep: ${autoSweepOn === null ? "…" : autoSweepOn ? "ON" : "OFF"}.`,
      "Four more lanes (tight trail, high take-profit, peak-25, paper rules) run the same race as challengers in the background — this tab follows the control lane, whose rules are the ones above.",
    ]],
  ]
}

// Live (real money) rules. Sources (worker.ts):
// LIVE_PROBE_USD 0.05, LIVE_MAX_POSITIONS 10,
// LIVE_ROUND_TRIP_MAX_PCT 12 (25 until 2026-12-31), LIVE_TOPSTEP_DAILY_BREAKER_USD
// −3, LIVE_DAILY_LOSS_FLOOR_USD −10, TOLL_GATE_ENABLED false
// (removed 2026-12-30), the pre-flight funds gate
// (LIVE_BUY_RENT_LAMPORTS 767,350 + LIVE_BUY_FEE_BUFFER_LAMPORTS),
// make-room eviction and the paper-rider chase in liveBuy /
// liveTick, the balance reconcile in liveSell, and the
// nightly rent reclaim (cron daydip-rent-reclaim-nightly,
// 3 AM PT, ~$0.50 gate). The top step is the liveTestBuyUsd
// setting, read live via liveSizeText(); the auto-sweep
// state is /livebook's flag (absent = ON).
function rulesLiveGroups() {
  const autoSweepOn = liveBookLatest ? liveBookLatest.autoSweep !== false : null
  return [
    ["Money & size", [
      `Real SOL in the wallet. Ladder: 5¢ probe → ${liveSizeText()} top step (the live size setting). Up to 10 positions at once. The wallet is the limit — no cash reserve is held back.`,
    ]],
    ["Entries", [
      "A buy only fires when the round trip (the buy and sell quotes together) costs 12% or less.",
      "Before any swap, a funds check makes sure the wallet covers the buy plus a brand-new coin's account deposit plus a fee cushion. If it can't, the buy is skipped instead of bouncing.",
      "If the book is full and a top step has earned its slot, the weakest open position is sold to make room.",
      "When a paper rider takes off, Live gets one shot at chasing it at top-step size.",
    ]],
    ["Exits & riders", rulesSharedExitLines()],
    ["Safety rails", [
      "Top-step breaker: if today's top-step closes reach −$3, top steps pause until tomorrow. Probes keep going.",
      "Daily loss floor: at −$10 on the day, new buys stop until tomorrow.",
      "The old toll gate is OFF (removed 2026-12-30) — a coin that lost can be bought again.",
      "Sells check the real wallet balance first, so a sell that already landed never leaves a ghost position behind.",
    ]],
    ["Sweep", [
      `Profit sweeps to real USDC in the wallet. Auto-sweep: ${autoSweepOn === null ? "…" : autoSweepOn ? "ON" : "OFF"}.`,
      "Every night at 3 AM PT a reclaim collects the SOL deposits locked in dead coin accounts — only when at least ~50¢ is locked up.",
    ]],
  ]
}

// Switch tabs. A pure view change: repaint from the payloads
// already on hand, fetch the newly shown system's data, and
// remember the choice like the theme. No intent, no key,
// nothing on the runner changes.
function setView(next) {
  if (next === viewMode) return
  viewMode = next
  try { window.localStorage.setItem("daydip-view", next) } catch { /* ignore */ }
  if (serverView) render(serverView)
  // The ladder watch strip must follow the tab immediately —
  // it renders from the ACTIVE book, and leaving the previous
  // view's chips (with the live lane's Sell pills) standing in
  // the Live Test view would put real-money buttons on a
  // simulation surface. (Caught 2026-12-30 on the push231
  // surface check: the strip only repainted on the ladder
  // fetch cycle.)
  renderLadderWatch()
  // The rules card follows the tab the same way — it lists
  // the ACTIVE lane's rules, so it repaints here from the
  // payloads already on hand, before any fresh fetch lands.
  renderRules()
  // The sim open strip follows the tab the same way: it is
  // fed by simBookLatest, so switching to the Live Test tab
  // shows the control lane's open positions immediately from
  // the payload on hand (push241).
  renderSimOpenStrip()
  if (next === "live") maybeFetchLiveBook()
  if (next === "test") maybeFetchSimRace()
  if (next === "test") maybeFetchSimPanel()
  setMessage(next === "paper"
    ? "Paper view — the paper book. Everything else keeps running in the background."
    : next === "test"
      ? "Live Test view — a simulation of the live system on fake money. The real lane keeps trading under the Live tab."
      : "Live view — real money, trading at " + liveSizeText() + " test size.")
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

function maybeFetchSimRace() {
  if (simRaceInFlight) return
  if (Date.now() - simRaceFetchedAt < 15_000) return
  fetchSimRace()
}

async function fetchSimRace() {
  if (simRaceInFlight) return
  simRaceInFlight = true
  try {
    const response = await fetch(`${RUNNER}/livesimrace`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("sim race unavailable")
    const payload = await response.json()
    simRaceLatest = payload
    simBookLatest = simAsLiveBook(payload)
    renderRules()
    renderSimRace(payload)
    if (viewMode === "test") {
      applySimHeadlineTiles()
      renderSimOpenStrip()
      renderDaily()
      if (lastState) renderClosedCompact(lastState)
      renderNextPicks()
      renderLiveRawLine()
      renderLadderWatch()
    }
  } catch {
    renderSimRace(null)
  } finally {
    simRaceInFlight = false
    simRaceFetchedAt = Date.now()
  }
}

// The simulation area (Matt's word 2026-12-29 evening: "mirror
// the cash and equity right now in the live area in the
// simulation area"): the live lane's rules practiced on fake
// money. Each lane's cash was seeded from the live book's
// equity, entries deduct and exits add back exactly like the
// real wallet, and the four lanes differ only in exit rules —
// the race is the fine-tuning bench for the live setup. Open
// positions render in the same strip format as the live book
// (no Sell pill: a sim position is practice, and a manual sim
// sell would contaminate the race).
function renderSimRace(payload) {
  const body = $("sim-body")
  if (!body) return
  const summary = $("sim-summary")
  body.replaceChildren()
  const lanes = payload && Array.isArray(payload.lanes) ? payload.lanes : null
  if (!lanes) {
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "Simulation unavailable."
    body.append(note)
    return
  }
  const seed = lanes[0] && typeof lanes[0].seedEquityUsd === "number" ? lanes[0].seedEquityUsd : null
  const simStep = lanes[0] && typeof lanes[0].topStepUsd === "number" ? lanes[0].topStepUsd : null
  if (summary) {
    summary.textContent = seed !== null
      ? `Capital ${money(seed)} per lane — cash and equity move exactly like the live book, on fake money. ${lanes.length} lanes, same feed, different exit rules.${simStep !== null ? ` Sim entries: ${money(simStep)} top step, probes $0.05.` : ""}`
      : "The live lane's rules on fake money, seeded from the live book's cash and equity."
  }
  for (const lane of lanes) {
    const head = document.createElement("div")
    head.className = "sim-lane-head"
    const name = document.createElement("span")
    name.className = "sim-lane-name"
    name.textContent = lane.label || lane.id || "Lane"
    const meta = document.createElement("span")
    meta.className = "sim-lane-meta"
    const top = lane.topStep || {}
    meta.textContent = typeof lane.cashUsd === "number"
      ? `Cash ${money(lane.cashUsd)} · Equity ${money(lane.equityUsd)} · Net ${signedMoney(lane.netPnlUsd)} · ${lane.closedCount} closed · top avg ${signedMoney(top.avgPerCloseUsd || 0)}/close${typeof lane.totalSweptUsd === "number" && lane.totalSweptUsd > 0 ? ` · Swept ${money(lane.totalSweptUsd)}` : ""}`
      : "Seeding from the live book…"
    head.append(name, meta)
    body.append(head)
    const positions = Array.isArray(lane.positions) ? lane.positions : []
    if (!positions.length) {
      const note = document.createElement("p")
      note.className = "empty-note"
      note.textContent = "No open positions."
      body.append(note)
      continue
    }
    const rows = document.createElement("div")
    rows.className = "live-rows"
    const markOf = (p) => (typeof p.lastPnlPct === "number" ? p.lastPnlPct : -1e9)
    const sorted = [...positions].sort((x, y) => (y.ride ? 1 : 0) - (x.ride ? 1 : 0) || markOf(y) - markOf(x))
    for (const position of sorted) {
      const strip = document.createElement("div")
      strip.className = position.ride ? "os-strip riding" : "os-strip"
      const left = document.createElement("div")
      const sym = document.createElement("span")
      sym.className = "os-sym"
      sym.textContent = position.symbol || "—"
      left.append(sym)
      if (position.ride) {
        const chip = document.createElement("span")
        chip.className = "os-rider-chip"
        chip.textContent = typeof position.peakPnlPct === "number" ? `RIDER · peak ${pct(position.peakPnlPct)}` : "RIDER"
        left.append(chip)
      }
      if (typeof position.costUsd === "number" && Math.abs(position.costUsd - 0.05) < 0.001) {
        const tag = document.createElement("span")
        tag.className = "os-tag"
        tag.textContent = ` probe ${money(position.costUsd)}`
        left.append(tag)
      }
      const inEl = document.createElement("span")
      inEl.className = "os-in"
      inEl.textContent = ` · ${money(position.costUsd)} in`
      left.append(inEl)
      const right = document.createElement("div")
      right.className = "os-right"
      if (typeof position.lastPnlPct === "number") {
        const val = document.createElement("span")
        val.className = `os-val ${tone(position.lastPnlPct)}`
        val.textContent = signedMoney((position.costUsd * position.lastPnlPct) / 100)
        const pctEl = document.createElement("span")
        pctEl.className = `os-pct ${tone(position.lastPnlPct)}`
        pctEl.textContent = ` ${pct(position.lastPnlPct)}`
        right.append(val, pctEl, document.createTextNode(" "))
      }
      strip.append(left, right)
      rows.append(strip)
    }
    body.append(rows)
    // Recent closes for this lane (push227, Matt's word
    // 2026-12-29): the individual trades behind the lane
    // totals — newest first, up to six.
    const closes = Array.isArray(lane.trades) ? lane.trades : []
    if (closes.length) {
      const wrap = document.createElement("div")
      wrap.className = "sim-closes"
      const label = document.createElement("div")
      label.className = "sim-closes-label"
      label.textContent = "Recent closes"
      wrap.append(label)
      for (const tr of [...closes].reverse().slice(0, 6)) {
        const row = document.createElement("div")
        row.className = "sim-close-row"
        const left = document.createElement("span")
        left.textContent = `${tr.symbol} · in ${money(tr.costUsd)} · out ${money(tr.proceedsUsd)}${tr.ride ? " · rider" : ""} · ${when(tr.closedAt)}`
        const right = document.createElement("span")
        right.className = tone(tr.pnlUsd)
        right.textContent = `${signedMoney(tr.pnlUsd)} (${pct(tr.pnlPct)})`
        row.append(left, right)
        wrap.append(row)
      }
      body.append(wrap)
    }
    // Daily rows for this lane (push224): the live Daily tab's
    // shape — closes, W–L, net, swept per Pacific day, newest
    // first, last four days.
    const daily = Array.isArray(lane.daily) ? lane.daily : []
    if (daily.length) {
      const wrap = document.createElement("div")
      wrap.className = "sim-daily"
      for (const day of [...daily].reverse().slice(0, 4)) {
        const row = document.createElement("div")
        row.className = "sim-daily-row"
        row.textContent = `${day.date} · ${day.closes} closed · ${day.wins}W–${day.losses}L · net ${signedMoney(day.netPnlUsd)} · swept ${money(day.sweptUsd)}`
        wrap.append(row)
      }
      body.append(wrap)
    }
  }
}

// The control lane's open positions as os-strip rows in the
// Live Test view (push241, Matt's report 2026-12-31: "what
// happened to this in the 'live test' tab? its missing").
// The strip used to exist only inside renderSimRace above,
// and the whole race section has been hidden in every view
// since push238 — so hiding the race took the test view's
// open-positions strip with it as collateral. This painter
// restores the strip on its own, inside the sim panel card
// (the test view's book card, where the Live tab keeps its
// strip under its sweep row). The rows mirror
// renderLiveBook's strip exactly — same classes, RIDER ·
// peak chip, probe tag, chain tag, "· $ in" — except the
// mark derives from the race position's lastPnlPct (value =
// costUsd × lastPnlPct / 100), the derivation renderSimRace
// uses, and there is NO Sell pill: a sim position is
// practice. Data is simBookLatest only (the control lane
// dressed by simAsLiveBook) — never the live book, so no
// real-money position can appear here, and this strip never
// renders in the live view (its card is hidden there). An
// empty lane paints nothing at all, like the live strip.
function renderSimOpenStrip() {
  const body = $("sim-open-body")
  if (!body) return
  body.replaceChildren()
  const positions = simBookLatest && Array.isArray(simBookLatest.positions) ? simBookLatest.positions : []
  if (!positions.length) return
  const rows = document.createElement("div")
  rows.className = "live-rows"
  const markOf = (p) => (typeof p.lastPnlPct === "number" ? p.lastPnlPct : -1e9)
  const sorted = [...positions].sort(
    (x, y) => (y.ride ? 1 : 0) - (x.ride ? 1 : 0) || markOf(y) - markOf(x),
  )
  for (const position of sorted) {
    const strip = document.createElement("div")
    strip.className = position.ride ? "os-strip riding" : "os-strip"
    const left = document.createElement("div")
    const sym = document.createElement("span")
    sym.className = "os-sym"
    sym.textContent = position.symbol || position.coinId || "—"
    left.append(sym)
    if (position.ride) {
      const chip = document.createElement("span")
      chip.className = "os-rider-chip"
      chip.textContent = typeof position.peakPnlPct === "number"
        ? `RIDER · peak ${pct(position.peakPnlPct)}`
        : "RIDER"
      left.append(chip)
    }
    if (typeof position.costUsd === "number" && Math.abs(position.costUsd - 0.05) < 0.001) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` probe ${money(position.costUsd)}`
      left.append(tag)
    }
    if (typeof position.coinId === "string" && !position.coinId.startsWith("solana:")) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` · ${chainLabel(position.coinId)}`
      left.append(tag)
    }
    const inEl = document.createElement("span")
    inEl.className = "os-in"
    inEl.textContent = ` · ${money(position.costUsd)} in`
    left.append(inEl)
    const right = document.createElement("div")
    right.className = "os-right"
    if (typeof position.lastPnlPct === "number") {
      const val = document.createElement("span")
      val.className = `os-val ${tone(position.lastPnlPct)}`
      val.textContent = signedMoney((position.costUsd * position.lastPnlPct) / 100)
      const pctEl = document.createElement("span")
      pctEl.className = `os-pct ${tone(position.lastPnlPct)}`
      pctEl.textContent = ` ${pct(position.lastPnlPct)}`
      right.append(val, pctEl, document.createTextNode(" "))
    }
    strip.append(left, right)
    rows.append(strip)
  }
  body.append(rows)
}

// Take profit → USDC (the live lane's own sweep): confirm the
// amount, POST the sweep-usdc intent with the stored book key, then
// re-fetch /livebook and show the outcome in the section via
// liveSweepNote. A partial amount leaves the rest of the profit in
// the wallet to trade with; the runner clamps it to the sweepable
// total, and an invalid amount just flags the input. While the lane
// is disarmed the runner refuses with "Live test not armed" and
// nothing moves — and this button only renders in the armed branch
// of renderLiveBook anyway.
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

// USDC → Cash (the live lane's add-back): the mirror of
// sweepLiveProfit with the direction reversed — confirm the
// amount (the shared Amount input, clamped to the wallet's
// USDC balance; an empty/invalid amount flags the input, never
// a silent full conversion), POST the live-usdc-to-cash intent
// with the stored book key, then re-fetch /livebook and show
// the outcome in the section via liveSweepNote. The runner
// clamps to the wallet's actual USDC balance and refuses while
// disarmed or at a $0 balance; this button only renders in the
// armed branch of renderLiveBook anyway.
async function unsweepLiveProfit(button, amountInput, usdcBal) {
  if (button.disabled) return
  let amountUsd
  if (usdcBal > 0) {
    const amount = clampSweepAmountUsd(amountInput ? Number(amountInput.value) : Number.NaN, usdcBal)
    if (amount <= 0) {
      if (amountInput) {
        amountInput.classList.add("invalid")
        amountInput.focus()
      }
      return
    }
    if (!window.confirm(`Convert ${money(amount)} of USDC back to SOL in the live wallet?`)) return
    amountUsd = amount
  }
  button.disabled = true
  try {
    const payload = await sendIntent(amountUsd ? { type: "live-usdc-to-cash", amountUsd } : { type: "live-usdc-to-cash" })
    const parts = [payload && payload.message ? payload.message : "The conversion didn't happen."]
    if (payload && payload.sweep && payload.sweep.txSig) {
      parts.push(`Tx ${String(payload.sweep.txSig).slice(0, 8)}… · ≈ ${Number(payload.sweep.solAmount || 0).toFixed(4)} SOL received.`)
    }
    liveSweepNote = parts.join(" ")
  } catch (error) {
    liveSweepNote = error instanceof Error ? error.message : "The conversion didn't happen."
  } finally {
    liveBookFetchedAt = 0
    await fetchLiveBook()
  }
}

// Auto-sweep toggle for the live lane (Matt's word 2026-12-30):
// POST the live-autosweep intent with the stored book key, then
// re-fetch /livebook and show the outcome via liveSweepNote, the
// same note line the manual sweep uses. OFF stops the runner's
// automatic sweeps only — the manual Take profit button keeps
// working either way.
async function toggleLiveAutoSweep(button, enabled) {
  if (button.disabled) return
  button.disabled = true
  try {
    const payload = await sendIntent({ type: "live-autosweep", enabled })
    liveSweepNote = payload && payload.message ? payload.message : "The auto-sweep toggle didn't take."
  } catch (error) {
    liveSweepNote = error instanceof Error ? error.message : "The auto-sweep toggle didn't take."
  } finally {
    liveBookFetchedAt = 0
    await fetchLiveBook()
  }
}

// ── Live Test sweep panel (Matt's word 2026-12-31: "do the
// 'live test' tab with this" — his screenshot of the Live tab's
// wallet/sweep panel): the same panel on the Live Test tab for
// the control sim lane, fed by GET /livesim. The format mirrors
// the live panel line for line — sim cash where the wallet/SOL
// figures sit, "sim P&L" where "real P&L" sits, "Swept to sim
// pot" where "Swept to USDC" sits — and the buttons are real:
// the sweep fires the livesim-sweep intent and the toggle the
// livesim-autosweep intent against the control lane's own doc,
// with the runner's answer landing in the note line exactly as
// the live panel does it. Fake money throughout: no wallet, no
// USDC, nothing real moves.
function maybeFetchSimPanel() {
  if (simPanelInFlight) return
  if (Date.now() - simPanelFetchedAt < 15_000) return
  fetchSimPanel()
}

async function fetchSimPanel() {
  if (simPanelInFlight) return
  simPanelInFlight = true
  try {
    const response = await fetch(`${RUNNER}/livesim`, { headers: { accept: "application/json" } })
    if (!response.ok) throw new Error("sim panel unavailable")
    renderSimPanel(await response.json())
  } catch {
    renderSimPanel(null)
  } finally {
    simPanelInFlight = false
    simPanelFetchedAt = Date.now()
  }
}

function renderSimPanel(payload) {
  const body = $("sim-panel-body")
  if (!body) return
  const summary = $("sim-panel-summary")
  body.replaceChildren()
  if (!payload || payload.sim !== true || !payload.summary) {
    simPanelLatest = null
    if (summary) summary.textContent = "The Live Test sweep panel reads the control lane from the runner — it is not answering right now."
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "Simulation panel unavailable — no sweep buttons are offered while the lane can't be read."
    body.append(note)
    return
  }
  simPanelLatest = payload
  renderRules()
  const sum = payload.summary
  if (summary) {
    const bits = []
    if (typeof sum.cashUsd === "number") bits.push(`Sim cash ${money(sum.cashUsd)}`)
    bits.push(`${sum.openCount || 0} open · ${sum.closedCount || 0} closed · sim P&L ${signedMoney(sum.netPnlUsd || 0)}`)
    if (typeof sum.totalSweptUsd === "number" && sum.totalSweptUsd > 0) {
      bits.push(`Swept to sim pot: ${money(sum.totalSweptUsd)} total`)
    }
    summary.textContent = bits.join(" · ")
  }
  // The sweep row mirrors renderLiveBook's: amount input
  // prefilled with the sweepable total, the Take profit button
  // carrying that total, and the Auto-sweep toggle reading the
  // runner's flag on every render, so it reads true on every
  // device.
  const sweepable = typeof sum.sweepableUsd === "number" ? sum.sweepableUsd : 0
  const sweepRow = document.createElement("div")
  sweepRow.className = "live-sweep-row"
  const sweepAmountLabel = document.createElement("label")
  sweepAmountLabel.className = "sweep-amount-label"
  sweepAmountLabel.textContent = "Amount $ "
  const sweepAmountInput = document.createElement("input")
  sweepAmountInput.type = "number"
  sweepAmountInput.min = "0"
  sweepAmountInput.step = "0.01"
  sweepAmountInput.inputMode = "decimal"
  sweepAmountInput.className = "sweep-amount-input"
  sweepAmountInput.setAttribute("aria-label", "Sim sweep amount in USD")
  sweepAmountInput.value = sweepable > 0 ? sweepable.toFixed(2) : ""
  sweepAmountInput.addEventListener("input", () => sweepAmountInput.classList.remove("invalid"))
  sweepAmountLabel.append(sweepAmountInput)
  const sweepBtn = document.createElement("button")
  sweepBtn.type = "button"
  sweepBtn.textContent = sweepable > 0 ? `Take profit → Sim pot (${money(sweepable)})` : "Take profit → Sim pot"
  sweepBtn.addEventListener("click", () => sweepSimProfit(sweepBtn, sweepAmountInput, sweepable))
  sweepRow.append(sweepAmountLabel, sweepBtn)
  // USDC → Cash (sim) (Matt's word 2026-12-31: restore the paper
  // panel's add-back button here): the reverse of the sim sweep,
  // firing livesim-unsweep against the control lane's pot. The
  // label carries the pot (the lane's totalSweptUsd, read live
  // from this payload) and the button is disabled at $0, exactly
  // as the paper panel's unsweep button behaves.
  const pot = typeof sum.totalSweptUsd === "number" ? sum.totalSweptUsd : 0
  const unsweepBtn = document.createElement("button")
  unsweepBtn.type = "button"
  unsweepBtn.disabled = !(pot > 0)
  unsweepBtn.textContent = pot > 0 ? `USDC → Cash (sim) (${money(pot)})` : "USDC → Cash (sim)"
  unsweepBtn.addEventListener("click", () => unsweepSimProfit(unsweepBtn, sweepAmountInput, pot))
  sweepRow.append(unsweepBtn)
  const autoSweepBtn = document.createElement("button")
  autoSweepBtn.type = "button"
  const autoSweepOn = payload.autoSweep !== false
  autoSweepBtn.textContent = autoSweepOn ? "Auto-sweep: ON" : "Auto-sweep: OFF"
  autoSweepBtn.addEventListener("click", () => toggleSimAutoSweep(autoSweepBtn, !autoSweepOn))
  sweepRow.append(autoSweepBtn)
  body.append(sweepRow)
  if (simSweepNote) {
    const note = document.createElement("p")
    note.className = "meta"
    note.textContent = simSweepNote
    body.append(note)
  }
}

// Take profit → Sim pot (the control lane's manual sweep):
// confirm the amount, POST the livesim-sweep intent with the
// stored book key, then re-read /livesim — and the race payload
// too, since its swept total feeds the headline tiles and the
// book footer — showing the outcome via simSweepNote. A partial
// amount leaves the rest of the profit in sim cash to trade
// with; the runner clamps it to the sweepable total, and an
// invalid amount just flags the input. With nothing sweepable
// the intent still fires and the runner's own no-op message is
// what the note shows — the button never pretends.
async function sweepSimProfit(button, amountInput, sweepable) {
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
    if (!window.confirm(`Sweep ${money(amount)} of realized profit to the sim pot? Live Test — fake money, nothing real moves.`)) return
    amountUsd = amount
  }
  button.disabled = true
  try {
    const payload = await sendIntent(amountUsd ? { type: "livesim-sweep", amountUsd } : { type: "livesim-sweep" })
    simSweepNote = payload && payload.message ? payload.message : "The sim sweep didn't happen."
  } catch (error) {
    simSweepNote = error instanceof Error ? error.message : "The sim sweep didn't happen."
  } finally {
    simPanelFetchedAt = 0
    await fetchSimPanel()
    simRaceFetchedAt = 0
    await fetchSimRace()
  }
}

// USDC → Cash (sim) (the control lane's add-back): the mirror
// of unsweepPaperProfit on the paper panel and the reverse of
// sweepSimProfit — confirm the amount (the shared Amount input,
// clamped to the pot; an empty/invalid amount flags the input,
// never a silent full add-back), POST the livesim-unsweep
// intent with the stored book key, then re-read /livesim — and
// the race payload too, since its swept total feeds the
// headline tiles — showing the outcome via simSweepNote. The
// runner clamps to the pot and answers its own no-op message
// when the pot is empty.
async function unsweepSimProfit(button, amountInput, pot) {
  if (button.disabled) return
  let amountUsd
  if (pot > 0) {
    const amount = clampSweepAmountUsd(amountInput ? Number(amountInput.value) : Number.NaN, pot)
    if (amount <= 0) {
      if (amountInput) {
        amountInput.classList.add("invalid")
        amountInput.focus()
      }
      return
    }
    if (!window.confirm(`Add back ${money(amount)} from the sim pot to sim cash? Live Test — fake money, nothing real moves.`)) return
    amountUsd = amount
  }
  button.disabled = true
  try {
    const payload = await sendIntent(amountUsd ? { type: "livesim-unsweep", amountUsd } : { type: "livesim-unsweep" })
    simSweepNote = payload && payload.message ? payload.message : "The sim add-back didn't happen."
  } catch (error) {
    simSweepNote = error instanceof Error ? error.message : "The sim add-back didn't happen."
  } finally {
    simPanelFetchedAt = 0
    await fetchSimPanel()
    simRaceFetchedAt = 0
    await fetchSimRace()
  }
}

// Auto-sweep toggle for the control sim lane: POST the
// livesim-autosweep intent, then re-read /livesim and show the
// outcome via simSweepNote, the same note line the manual sweep
// uses. OFF stops the lane tick's automatic sim sweeps only —
// the manual Take profit button keeps working either way.
async function toggleSimAutoSweep(button, enabled) {
  if (button.disabled) return
  button.disabled = true
  try {
    const payload = await sendIntent({ type: "livesim-autosweep", enabled })
    simSweepNote = payload && payload.message ? payload.message : "The auto-sweep toggle didn't take."
  } catch (error) {
    simSweepNote = error instanceof Error ? error.message : "The auto-sweep toggle didn't take."
  } finally {
    simPanelFetchedAt = 0
    await fetchSimPanel()
  }
}

// The live book counts as armed only when the runner says so
// (armed === true: mode live + wallet key + arm flag on the runner).
// Anything else — a 404, an error, a disarmed payload — lands on the
// same "not armed" line and never breaks the rest of the page.
// Live headline tiles (Matt's word 2026-12-29): when the book is
// in live mode, the Cash / Equity / Total P&L tiles carry the LIVE
// lane's numbers — wallet cash (SOL value + the wallet's actual
// USDC balance), equity = cash + open live positions at mark,
// Total P&L = the lane's realized net. Since 2026-12-31 (the
// headline-tile fix) every tile is on the same basis: the
// Riders tile headlines ALL closed rider trades (wins and
// losses, the same realized basis as Total P&L), the Total
// tile's split shows riders + other closes = the total, and
// Equity is toned against the era-start wallet baseline, not
// against the P&L — the tolls the wallet pays on top of trade
// P&L ride in the live book card's summary line. Fed by the
// latest /livebook payload; the wallet USD figure falls back
// to the last good read because a single poll can miss the
// balance. Paper mode never calls this.
// Headline tiles for the Live Test view: the control lane's
// numbers in the live tiles' places — cash (plus swept, the way
// the live tile counts wallet + swept), the lane's own equity,
// its net, and its riders tally.
function applySimHeadlineTiles() {
  const lane = simRaceLatest?.lanes?.[0]
  if (!lane || typeof lane.cashUsd !== "number") return
  const ridersPnlEl = $("riders-pnl")
  const ridersNet = lane.riders?.netPnlUsd ?? 0
  ridersPnlEl.className = `stat ${tone(ridersNet)}`
  ridersPnlEl.textContent = signedMoney(ridersNet)
  $("riders-meta").textContent = lane.riders?.n
    ? `${lane.riders.n} rider close${lane.riders.n === 1 ? "" : "s"} in the simulation · every close counted`
    : "No riders yet"
  const swept = lane.totalSweptUsd || 0
  const positions = lane.positions || []
  const openCost = positions.reduce((s, p) => s + (Number(p.costUsd) || 0), 0)
  const net = lane.netPnlUsd || 0
  const tolls = lane.tollTotalUsd || 0
  $("cash").textContent = money(Math.round((lane.cashUsd + swept) * 100) / 100)
  const equityEl = $("equity")
  // Equity is toned against the lane's seed (its era start),
  // not against the P&L — the same fix as the live tiles.
  equityEl.className = `stat ${typeof lane.seedEquityUsd === "number" && typeof lane.equityUsd === "number" ? tone(lane.equityUsd - lane.seedEquityUsd) : ""}`
  equityEl.textContent = money(lane.equityUsd ?? lane.cashUsd)
  const pnl = $("pnl")
  pnl.className = `stat ${tone(net)}`
  pnl.replaceChildren()
  const pnlArrow = document.createElement("span")
  pnlArrow.className = "pnl-arrow"
  pnlArrow.textContent = net > 0 ? "▲" : net < 0 ? "▼" : "•"
  pnl.append(pnlArrow, document.createTextNode(` ${signedMoney(net)}`))
  $("pnl-split").textContent = `Net ${signedMoney(net)} after tolls ${signedMoney(-tolls)} · riders ${signedMoney(ridersNet)} · other closes ${signedMoney(net + tolls - ridersNet)} · ${positions.length} sim open · ${money(openCost)} in · swept ${money(swept)} · simulation`
}

// The control lane dressed as a live book, so the live-shaped
// sections (closed trades, watch chips, footer, HOLDING tags)
// show the simulation while the Live Test tab is up.
function simAsLiveBook(race) {
  const lane = race?.lanes?.[0]
  if (!lane) return null
  let wins = 0, losses = 0
  for (const d of lane.daily || []) { wins += d.wins || 0; losses += d.losses || 0 }
  return {
    sim: true,
    topStepUsd: typeof lane.topStepUsd === "number" ? lane.topStepUsd : null,
    positions: lane.positions || [],
    trades: lane.trades || [],
    sweeps: [],
    summary: { closedCount: lane.closedCount || 0, wins, losses, netPnlUsd: lane.netPnlUsd || 0 },
    totalSweptUsd: lane.totalSweptUsd || 0,
    solBalance: typeof lane.cashUsd === "number" ? { usd: lane.cashUsd } : null,
  }
}

function applyLiveHeadlineTiles() {
  const payload = liveBookLatest
  if (!payload) return
  // Riders tile in the live view (Matt's word 2026-12-29: add it
  // back into this area): the live lane's closed rider trades —
  // total rider P&L up top, the flat-line math in the meta (what
  // each rider would have made selling flat at the +8%
  // take-profit instead of riding).
  // Basis fix (Matt's word 2026-12-31, "this makes no sense"):
  // the headline used to sum BANKED riders only (pnl > 0), so a
  // rider that rode and lost — a real close inside Total P&L —
  // vanished from this tile, and the meta's "total" was the
  // flat-line sum, a third number that matched neither. Now
  // the headline is the realized P&L of ALL closed rider
  // trades, the same basis as Total P&L, and the meta's parts
  // sum to it: banked + lost = the headline. The flat line
  // stays, labeled as the hypothetical it is.
  const riderTrades = (Array.isArray(payload.trades) ? payload.trades : []).filter((t) => t.ride)
  const riderRealized = riderTrades.reduce((s, t) => s + (Number(t.pnlUsd) || 0), 0)
  const bankedRiders = riderTrades.filter((t) => (Number(t.pnlUsd) || 0) > 0)
  const lostRiders = riderTrades.filter((t) => (Number(t.pnlUsd) || 0) < 0)
  const bankedSum = bankedRiders.reduce((s, t) => s + (Number(t.pnlUsd) || 0), 0)
  const lostSum = lostRiders.reduce((s, t) => s + (Number(t.pnlUsd) || 0), 0)
  const riderFlat = bankedRiders.reduce((s, t) => s + 0.08 * (Number(t.costUsd) || 0), 0)
  const openRiderPositions = (Array.isArray(payload.positions) ? payload.positions : []).filter((p) => p.ride)
  const openRiderUnreal = openRiderPositions.reduce((s, p) => s + (Number(p.unrealizedPnlUsd) || 0), 0)
  const ridersPnlEl = $("riders-pnl")
  ridersPnlEl.className = `stat ${tone(riderRealized)}`
  ridersPnlEl.textContent = signedMoney(riderRealized)
  $("riders-meta").textContent = riderTrades.length
    ? [
        `${riderTrades.length} rider${riderTrades.length === 1 ? "" : "s"}`,
        ...(bankedRiders.length ? [`banked ${signedMoney(bankedSum)}`] : []),
        ...(lostRiders.length ? [`lost ${signedMoney(lostSum)}`] : []),
        ...(openRiderPositions.length ? [`riding now ${signedMoney(openRiderUnreal)} at mark`] : []),
        ...(bankedRiders.length ? [`flat line ${signedMoney(riderFlat)} total`] : []),
      ].join(" · ")
    : "No riders yet"
  const walletUsd = payload.solBalance && typeof payload.solBalance.usd === "number"
    ? payload.solBalance.usd
    : liveWalletUsdLast
  if (typeof walletUsd !== "number") return
  const swept = typeof payload.totalSweptUsd === "number" ? payload.totalSweptUsd : 0
  const positions = Array.isArray(payload.positions) ? payload.positions : []
  const openCost = positions.reduce((s, p) => s + (Number(p.costUsd) || 0), 0)
  const openValue = positions.reduce((s, p) => s + (typeof p.valueUsd === "number" ? p.valueUsd : (Number(p.costUsd) || 0)), 0)
  const sum = payload.summary || {}
  const net = typeof sum.netPnlUsd === "number" ? sum.netPnlUsd : 0
  // Cash is wallet truth (2026-12-31, the headline-tile fix):
  // SOL plus the wallet's ACTUAL USDC balance. The old formula
  // added the era's swept total instead, which double-counts
  // nothing but misses USDC the wallet holds from earlier
  // eras — money Matt could see in Phantom that the tile
  // pretended wasn't there. A failed USDC read falls back to
  // the swept figure.
  const usdcUsd = payload.usdcBalance && typeof payload.usdcBalance.usd === "number" ? payload.usdcBalance.usd : null
  const cash = Math.round((walletUsd + (usdcUsd !== null ? usdcUsd : swept)) * 100) / 100
  // Equity is cash + open positions at MARK (what they would
  // fetch now), not at cost — the walk leg the book card's
  // era line starts from.
  const equity = Math.round((cash + openValue) * 100) / 100
  $("cash").textContent = money(cash)
  const equityEl = $("equity")
  // Equity's color judges equity against the era-start wallet
  // baseline revalued at today's SOL price (the all-in era
  // result: trading, tolls and price moves together) — never
  // against the trade P&L, which used to paint a healthy
  // equity red whenever the book was down.
  const eraStart = payload.eraStartWallet
  let equityTone = ""
  if (
    eraStart && typeof eraStart.lamports === "number" &&
    payload.solBalance && typeof payload.solBalance.lamports === "number" && payload.solBalance.lamports > 0 &&
    typeof payload.solBalance.usd === "number"
  ) {
    const startNow = (eraStart.lamports / 1e9) * (payload.solBalance.usd / (payload.solBalance.lamports / 1e9)) +
      (typeof eraStart.usdcAmount === "number" ? eraStart.usdcAmount : 0)
    equityTone = tone(equity - startNow)
  }
  equityEl.className = `stat ${equityTone}`
  equityEl.textContent = money(equity)
  const pnl = $("pnl")
  pnl.className = `stat ${tone(net)}`
  pnl.replaceChildren()
  const pnlArrow = document.createElement("span")
  pnlArrow.className = "pnl-arrow"
  pnlArrow.textContent = net > 0 ? "▲" : net < 0 ? "▼" : "•"
  pnl.append(pnlArrow, document.createTextNode(` ${signedMoney(net)}`))
  $("pnl-split").textContent = `Realized ${signedMoney(net)} · riders ${signedMoney(riderRealized)} · other closes ${signedMoney(net - riderRealized)} · ${positions.length} live open · ${money(openCost)} in · swept ${money(swept)}`
}

function renderLiveBook(payload) {
  const body = $("live-body")
  if (!body) return
  const summary = $("live-summary")
  body.replaceChildren()
  if (!payload || payload.armed !== true) {
    liveBookLatest = null
    renderDaily()
    if (lastState) renderClosedCompact(lastState)
    renderLiveRawLine()
    if (summary) summary.textContent = "Real SOL trades at " + liveSizeText() + " test size on Solana only. The paper book above keeps running as the control."
    const note = document.createElement("p")
    note.className = "empty-note"
    note.textContent = "Live test not armed yet — wallet key not connected."
    body.append(note)
    return
  }
  liveBookLatest = payload
  renderRules()
  if (payload.solBalance && typeof payload.solBalance.usd === "number") liveWalletUsdLast = payload.solBalance.usd
  applyLiveHeadlineTiles()
  // The pick cards' HOLDING tags read the live book in live mode —
  // re-render them on the live poll too, not only on the /book
  // cycle, so the amounts track the live positions.
  renderNextPicks()
  renderDaily()
  renderLadderWatch()
  if (lastState) renderClosedCompact(lastState)
  renderLiveRawLine()
  const positions = Array.isArray(payload.positions) ? payload.positions : []
  const trades = Array.isArray(payload.trades) ? payload.trades : []
  const sum = payload.summary || {}
  const netPnl = typeof sum.netPnlUsd === "number"
    ? sum.netPnlUsd
    : trades.reduce((s, trade) => s + (Number(trade.pnlUsd) || 0), 0)
  if (summary) {
    const bits = []
    if (payload.wallet) bits.push(`Wallet ${String(payload.wallet).slice(0, 4)}…${String(payload.wallet).slice(-4)}`)
    if (payload.solBalance && typeof payload.solBalance.lamports === "number") {
      bits.push(`${(payload.solBalance.lamports / 1e9).toFixed(4)} SOL${typeof payload.solBalance.usd === "number" ? ` (${money(payload.solBalance.usd)})` : ""}`)
    }
    bits.push(`${positions.length} open · ${trades.length} closed · real P&L ${signedMoney(netPnl)}`)
    if (typeof payload.totalSweptUsd === "number" && payload.totalSweptUsd > 0) {
      bits.push(`Swept to USDC: ${money(payload.totalSweptUsd)} total`)
    }
    // The era walk (2026-12-31, the headline-tile fix): the
    // legs a reader needs to get from the era's start to its
    // equity — where the era began, and the tolls the wallet
    // paid on top of trade P&L (network fees + first-buy
    // token-account rent, read back from the chain by the
    // worker). Without the toll leg, equity falls further
    // than the P&L ever explains.
    const eraStart = payload.eraStartWallet
    if (eraStart && typeof eraStart.lamports === "number" && typeof eraStart.solUsd === "number") {
      const startUsd = (eraStart.lamports / 1e9) * eraStart.solUsd + (typeof eraStart.usdcAmount === "number" ? eraStart.usdcAmount : 0)
      const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(eraStart.at))
      bits.push(`Era started ${when} with ${money(startUsd)} in the wallet`)
    }
    const tollFeesL = payload.eraTolls?.feesLamports || 0
    const tollRentL = payload.eraTolls?.rentLamports || 0
    if (tollFeesL + tollRentL > 0 && payload.solBalance && typeof payload.solBalance.usd === "number" && typeof payload.solBalance.lamports === "number" && payload.solBalance.lamports > 0) {
      const perLamportUsd = payload.solBalance.usd / payload.solBalance.lamports
      bits.push(`Tolls this era −${money((tollFeesL + tollRentL) * perLamportUsd)} (fees ${money(tollFeesL * perLamportUsd)} · rent ${money(tollRentL * perLamportUsd)}) — paid by the wallet, never in trade P&L`)
    }
    summary.textContent = bits.join(" · ")
  }
  // Take profit sweep: rendered only in this armed branch — a
  // disarmed payload keeps the plain note above and never offers a
  // working button.
  const sweepable = typeof payload.sweepableUsd === "number" ? payload.sweepableUsd : 0
  const sweepRow = document.createElement("div")
  sweepRow.className = "live-sweep-row"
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
  // USDC → Cash (Matt's word 2026-12-31: restore the button on
  // the Live tab too): the sweep's reverse, firing the
  // live-usdc-to-cash intent against the wallet's REAL USDC.
  // The label carries the wallet's USDC balance from this
  // payload (usdcBalance, read live from the token accounts by
  // the runner — never the era's swept total, which is
  // bookkeeping) and the button is disabled at $0, exactly as
  // the paper panel's unsweep button behaves. No "(sim)" —
  // this one moves real money.
  const usdcBal = payload.usdcBalance && typeof payload.usdcBalance.usd === "number" ? payload.usdcBalance.usd : 0
  const unsweepBtn = document.createElement("button")
  unsweepBtn.type = "button"
  unsweepBtn.disabled = !(usdcBal > 0)
  unsweepBtn.textContent = usdcBal > 0 ? `USDC → Cash (${money(usdcBal)})` : "USDC → Cash"
  unsweepBtn.addEventListener("click", () => unsweepLiveProfit(unsweepBtn, sweepAmountInput, usdcBal))
  sweepRow.append(unsweepBtn)
  // Auto-sweep toggle (Matt's word 2026-12-30): the paper panel
  // has one; the live panel gets the same. State comes from the
  // runner's /livebook payload on every render, so it reads true
  // on every device.
  const autoSweepBtn = document.createElement("button")
  autoSweepBtn.type = "button"
  const autoSweepOn = payload.autoSweep !== false
  autoSweepBtn.textContent = autoSweepOn ? "Auto-sweep: ON" : "Auto-sweep: OFF"
  autoSweepBtn.addEventListener("click", () => toggleLiveAutoSweep(autoSweepBtn, !autoSweepOn))
  sweepRow.append(autoSweepBtn)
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
  const rows = document.createElement("div")
  rows.className = "live-rows"
  // Open live positions in the paper strip format, exactly
  // (Matt's word 2026-12-29, screenshot sent via the main
  // chat): symbol, the paper strip's green probe tag carrying
  // the probe's actual dollars (the live probe is $0.05), the
  // paper strip's chain tag, "· $ in", and the live mark as
  // signed $ and % together on the right — both parts always
  // print when a mark exists (the screenshot shows "$0.00
  // +3.51%" and "$0.00 0.00%"), colored by the mark's sign.
  // A live rider gets the paper strip's blinking RIDER chip
  // with its own live peak. No LIVE chip, and no stuck /
  // "exit failing" labels (Matt's word 2026-12-29). A
  // position with no mark (no price and no route) prints no
  // right-side number at all — never an invented one. The
  // Sell pill stays the manual live sell: armed-only, the
  // route's real price, orphan escape hatch included; the
  // paper twin is untouched.
  const markOf = (p) => (typeof p.unrealizedPnlUsd === "number" ? p.unrealizedPnlUsd : -1e9)
  const sortedPositions = [...positions].sort(
    (a, b) => (b.ride ? 1 : 0) - (a.ride ? 1 : 0) || markOf(b) - markOf(a),
  )
  for (const position of sortedPositions) {
    const strip = document.createElement("div")
    strip.className = position.ride ? "os-strip riding" : "os-strip"
    const left = document.createElement("div")
    const sym = document.createElement("span")
    sym.className = "os-sym"
    sym.textContent = position.symbol || position.coinId || "—"
    left.append(sym)
    if (position.ride) {
      const chip = document.createElement("span")
      chip.className = "os-rider-chip"
      chip.textContent = typeof position.peakPnlPct === "number"
        ? `RIDER · peak ${pct(position.peakPnlPct)}`
        : "RIDER"
      left.append(chip)
    }
    if (typeof position.costUsd === "number" && Math.abs(position.costUsd - 0.05) < 0.001) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` probe ${money(position.costUsd)}`
      left.append(tag)
    }
    if (typeof position.coinId === "string" && !position.coinId.startsWith("solana:")) {
      const tag = document.createElement("span")
      tag.className = "os-tag"
      tag.textContent = ` · ${chainLabel(position.coinId)}`
      left.append(tag)
    }
    const inEl = document.createElement("span")
    inEl.className = "os-in"
    inEl.textContent = ` · ${money(position.costUsd)} in`
    left.append(inEl)
    const right = document.createElement("div")
    right.className = "os-right"
    if (typeof position.unrealizedPnlUsd === "number" && typeof position.unrealizedPnlPct === "number") {
      const val = document.createElement("span")
      val.className = `os-val ${tone(position.unrealizedPnlPct)}`
      val.textContent = signedMoney(position.unrealizedPnlUsd)
      const pctEl = document.createElement("span")
      pctEl.className = `os-pct ${tone(position.unrealizedPnlPct)}`
      pctEl.textContent = ` ${pct(position.unrealizedPnlPct)}`
      right.append(val, pctEl, document.createTextNode(" "))
    }
    const sell = document.createElement("button")
    sell.className = "os-sell"
    sell.textContent = "Sell"
    sell.addEventListener("click", async () => {
      if (sell.disabled) return
      sell.disabled = true
      sell.textContent = "Selling…"
      try {
        const response = await sendIntent({ type: "live-sell", coinId: position.coinId })
        if (!response.ok) {
          sell.disabled = false
          sell.textContent = "Sell"
        }
      } catch {
        sell.disabled = false
        sell.textContent = "Sell"
      }
      fetchLiveBook()
    })
    right.append(sell)
    strip.append(left, right)
    rows.append(strip)
  }
  // No closed-trades list in this card (Matt's word
  // 2026-12-29, on the new-format screenshot: "it should
  // look like that not this" — the CLOSED-chip rows and the
  // "flat closes hidden" line sat under the open strips).
  // The live area shows the open strips only; the live
  // closes live in the page's Closed Trades section, which
  // lists the live book while the book is in live mode.
  body.append(rows)
}

$("mode-paper").addEventListener("click", () => setView("paper"))
$("mode-live").addEventListener("click", () => setView("test"))
$("mode-livefull").addEventListener("click", () => setView("live"))

$("paper-usdc-sweep").addEventListener("click", () => sweepPaperProfit())
$("paper-usdc-unsweep").addEventListener("click", () => unsweepPaperProfit())
$("paper-usdc-autosweep").addEventListener("click", () => togglePaperAutoSweep())
$("paper-usdc-reset").addEventListener("click", () => resetPaperUsdc())

$("quick-sell").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  button.disabled = true
  sendIntent({ type: "sell", positionId: button.dataset.sell })
    .then((payload) => setMessage(payload.message || "Sold."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
    .finally(() => showAccount())
})

// Pick tiles carry no Buy button anymore (the probe ladder owns
// entries) — the tile buttons are Sell on a HOLDING tile, wired
// to the same book-key sell intent as the open-position strips,
// and the × on trap tiles, which only hides the tile for the
// rest of this screen (view-only, no intent).
$("np-grid").addEventListener("click", (event) => {
  const dismissButton = event.target.closest("button[data-dismiss-trap]")
  if (dismissButton) {
    npDismissTrap(dismissButton.dataset.dismissTrap, serverPicks?.computedAt || null)
    renderNextPicks()
    return
  }
  const liveButton = event.target.closest("button[data-live-sell]")
  if (liveButton) {
    if (liveButton.disabled) return
    liveButton.disabled = true
    sendIntent({ type: "live-sell", coinId: liveButton.dataset.liveSell })
      .then((payload) => setMessage(payload.message || "Sold."))
      .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
      .finally(() => showAccount())
    return
  }
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  button.disabled = true
  sendIntent({ type: "sell", positionId: button.dataset.sell })
    .then((payload) => setMessage(payload.message || "Sold."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
    .finally(() => showAccount())
})

// Ladder watch Sell buttons: the same book-key sell intent as the
// open-position strips and the HOLDING pick tiles. Live chips
// carry data-live-sell instead — the live-sell intent, exactly
// as the live strips fire it.
$("np-ladder").addEventListener("click", (event) => {
  const liveButton = event.target.closest("button[data-live-sell]")
  if (liveButton) {
    if (liveButton.disabled) return
    liveButton.disabled = true
    sendIntent({ type: "live-sell", coinId: liveButton.dataset.liveSell })
      .then((payload) => setMessage(payload.message || "Sold."))
      .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
      .finally(() => showAccount())
    return
  }
  const button = event.target.closest("button[data-sell]")
  if (!button || button.disabled) return
  button.disabled = true
  sendIntent({ type: "sell", positionId: button.dataset.sell })
    .then((payload) => setMessage(payload.message || "Sold."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The sale didn't happen.", true))
    .finally(() => showAccount())
})

// Probe ladder mode toggle: the existing settings intent, nothing
// new — probeAuto on the book's settings.
$("np-mode-toggle").addEventListener("click", () => {
  const next = !(lastState?.settings?.probeAuto)
  sendIntent({ type: "settings", patch: { probeAuto: next } })
    .then((payload) => setMessage(payload.message || "Saved."))
    .catch((error) => setMessage(error instanceof Error ? error.message : "The mode didn't change.", true))
    .finally(() => showAccount())
})

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") requestBookRefresh()
})

window.addEventListener("pageshow", (event) => {
  if (event.persisted) requestBookRefresh()
})

tickClock()
setInterval(tickClock, 1000)
setMessage("Loading the server book…")
enqueue(() => refreshBook({ announce: true }))
setInterval(() => {
  if (document.visibilityState === "visible") enqueue(() => refreshBook({ announce: false }))
}, 20_000)
setInterval(() => {
  if (document.visibilityState === "visible") requestBookRefresh()
}, 60_000)

$("refresh-all").addEventListener("click", () => enqueue(() => refreshBook({ announce: true })))

// Every collapsible section card (the Scorecard) collapses behind
// its Hide/Show button; sections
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

// View tabs (Matt's word 2026-12-24): Book shows the desk; Daily
// shows only the daily breakdown section (body.daily-mode hides the
// rest of <main> in CSS). Book is the default on every load.
const tabBook = $("tab-book")
const tabDaily = $("tab-daily")
const dailySection = $("daily-breakdown")
function setViewTab(daily) {
  document.body.classList.toggle("daily-mode", daily)
  if (dailySection) dailySection.hidden = !daily
  if (tabBook) {
    tabBook.classList.toggle("active", !daily)
    tabBook.setAttribute("aria-pressed", String(!daily))
  }
  if (tabDaily) {
    tabDaily.classList.toggle("active", daily)
    tabDaily.setAttribute("aria-pressed", String(daily))
  }
}
if (tabBook) tabBook.addEventListener("click", () => setViewTab(false))
if (tabDaily) tabDaily.addEventListener("click", () => setViewTab(true))
