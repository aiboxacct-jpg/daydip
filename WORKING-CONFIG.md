# DayDip — what's working (baseline snapshot)

Purpose (Matt, 2026-12-14): a 10-year framework, built now so it can earn
extra income when he retires (age-61 target). Long-horizon build — judge
it on the accumulated record, not single days.
Possible future build he flagged: a Kalshi-style scorecard showing what
was bought/sold and the % up/down per trade. Idea only, not yet ordered.

Recorded Mon 2026-12-14, the day Matt reported the book in the green for the
first time (~11:01 AM PT). Matt's framing: DayDip is now a second paper
money-maker alongside Kalshi Paper Trading. Treat this configuration as the
working baseline — changes one at a time, only at Matt's word, same
discipline as Kalshi.

## Account
- Paper only, starting balance $10,000, state in the browser's localStorage
  (each browser has its own book).
- **FRESH START 2026-12-14 at Matt's word (book version 7): realistic
  scale — starting balance $1,000, and every existing book RESET to a
  clean book on next load (positions, trades, curve, quarantine all
  wiped; the pre-reset record survives only in this file's history
  below).** Matt's reasoning: prove the system at amounts he'd actually
  risk; percentages become meaningful and cash actually binds. New
  daily target at this scale is a good RATE (+2–4% on deployed money,
  ≈ $2–$6/day) — the $20/day dollar target waits for the scale-up
  ladder. All proof clocks (3-day review, 100-trade gate) restart from
  the reset.
- **Taken further the same day at Matt's word (book version 8,
  supersedes the v7 numbers): a $100 book.** Starting balance $100;
  daily picks $50/day (5 × $10); new listings $10/coin, max 5/day
  ($50 max) — both lanes fit inside the $100 book, worst case $100/day
  deployed. Books reset once more on next load (the v7 books were
  minutes old with no closed trades, so nothing was lost). The rate
  yardstick stands: +2–4% on deployed money is a good day (≈ $1–$4).
- Final pre-reset state of Matt's own book (his 10-picks / $1,000-a-day
  settings), from his screenshot Mon 2026-12-14 4:02 PM PT, logged at
  his word: Cash $9,975.22 · Equity $10,074.83 · Total P&L +$74.83
  (realized +$75.22, open −$0.39) — the audited finish for that book,
  up from +$22.44 at 3:09 PM after 2 more closes. Raw totals incl.
  prints: cash $40,927.20 · equity $41,026.81 · P&L +$31,026.81, with
  +$30,951.98 quarantined from 3 flagged trades. The book had not yet
  reloaded at screenshot time, so it was still running the old build;
  the reset applies on its next reload.

## Daily dip picks
- $1,000/day split equally across the 5 cheapest of the top-30 watchlist
  (non-stablecoins), bought at the day start (00:00 PT).
- Take-profit +8%, stop-loss −4%.
- **From the 2026-12-14 fresh start: $100/day (5 picks × $20) — then
  $50/day (5 × $10) under the $100 book (version 8, same day).**

## New listings — standard lane
- Liquidity ≥ $50,000, 24h volume ≥ $10,000, age ≤ 7 days.

## New listings — fresh-catch lane (added 2026-12-14, commit bed20f9)
- Listed ≤ 2 hours ago, liquidity ≥ $1,000 (lowered from $5,000,
  commit 78701a7), NO 24h volume floor.
- FRESH badge on fresh-lane rows.

## Auto-buy pacing (added 2026-12-14, commit bffe325)
- $20 per coin, max 10 per day, max 2 per rolling hour — the daily cap
  spreads across the day instead of burning on the first tick.
- Same +8% / −4% exits as everything else.
- **Resized 2026-12-14 at Matt's word (book version 5): $5 per coin,
  max 20 per day, max 4 per rolling hour.** Matt's goal was more coins,
  not just smaller ones — size alone doesn't add samples while the caps
  bind (corrected math, his pick of the revised options). Max daily
  new-listing exposure drops $200 → $100 while daily samples double.
- **$20/day target set 2026-12-14 at Matt's word ("make $20 a day to
  start"); resized again the same day (book version 6): $10 per coin,
  20/day, 4/hour, fresh floor back UP to $5,000.** Basis: the official
  record at the time was 22 closed · 9–13 · −$5.51 (≈ breakeven) — the
  money lane was the old $20 auto-buys at +$41.66 over 13 trades
  (+$3.20/trade, pre-guard gap winners included, so the forward rate
  is likely lower); daily picks went 0–5 that day (−$43.56) and stay
  at $1,000. At the observed rate $10 × 20 projects ~+$32/day,
  guard-haircut ~+$16–20. The $1K fresh floor was raised because the
  thinnest pools produced the gap-through losses (CI −69%,
  TRENCHERS −37% at $1K–$2.7K liquidity). JUDGE AFTER 3 DAYS of
  official record at this config before resizing again.
- **Fresh-start sizing (book version 7, same day, supersedes the
  counts above): $10 per coin, max 10/day, 4/hour, fresh floor $5,000**
  — the listings lane's max daily exposure is now $100, matching the
  $100/day daily-picks budget. Scale-up ladder (Matt approved the
  concept 2026-12-14): no raise until 100+ post-guard official listing
  trades are net positive with green days ahead of red; then one notch
  at a time ($10 → $15 → $20/coin), each held several days; daily
  picks scale separately after their own green streak.
- **$100-book sizing (version 8, same day): $10 per coin, max 5/day,
  4/hour, fresh floor $5,000** — listings max exposure $50/day, sized
  to share the $100 book with the $50/day picks.
- **Day-cap refill (2026-12-16, Matt's word: "we need to refill if we
  sell them"):** the daily auto-buy cap counts NET slots in use —
  used = gross auto-buys today − those already closed — so a same-day
  sell frees its slot back up. `newListingBoughtIds` still records
  gross buys. Rolling-hour pacing is unchanged: a bought-then-sold
  coin still counts against the 4/hour pace. **Superseded the same
  morning by the holdings floor below.**
- **Holdings floor — minimum 10 holdings (2026-12-16, Matt's word:
  "if our holdings show zero or less then 10 listed we need to refill
  despite the 4 per hour rule it needs to always have a min 10
  holdings listed — or however many we can take stake in"):**
  the day cap and the rolling-hour pacing are GONE. The book always
  holds `newListingHoldingsTarget` (10) open positions — every open
  position counts, auto or manual, exactly what My holdings shows.
  Whenever holdings drop below the target, the auto-buyer refills on
  that tick: $10 per passing coin until holdings reach 10, cash can
  no longer fund a full $10 buy, or the feed runs out of eligible
  candidates. At or above the target, auto-buys do not fire (the
  floor is also the ceiling). Everything else is unchanged: lane
  filters, the entry guard, one-buy-per-listing-ever, $10 sizing,
  all exits including the ride lane, suspect-print quarantine.
  Gross buys per day will now routinely exceed 10 — expected under
  this rule, not a bug; `newListingBoughtIds` still records them per
  day for the record. Settings: the old per-day cap field
  `newListingAutoCount` is renamed `newListingHoldingsTarget`
  (settingsFromDisk translates the legacy key on stored books), and
  `newListingMaxPerHour` is retired outright — stored copies are
  ignored. The site status line now reports holdings ("N of 10
  holdings — refilling…"). Tests 84/84 (new "holdings-floor refill"
  suite: refill fires with the old pacing window exhausted, stops at
  the target, stops when cash can't fund a full buy, stops with no
  eligible candidates, no buys at/above the floor).
- **Filter controls removed from the page (2026-12-16, Matt's word:
  "remove the filter area we don't need that"):** the New listings
  card no longer shows the filter/settings fields (liquidity, volume,
  age, buy size, per-day, per-hour, fresh-catch knobs) or the fresh
  catch explainer paragraph. Display only — the book keeps running on
  the server-side settings ($50K liquidity / $10K volume / 7d, $10 per
  buy, refilling to 10 holdings under the floor rule, fresh catch
  2h / $5K); the status note, meta line, Refresh button, and table
  are unchanged.
- **Entry-guard fix 2026-12-15 at Matt's word (WT500 miss):** the
  2-consecutive-reads confirmation reset whenever a coin blipped out
  of the churning 80-coin feed window, so the freshest coins could
  starve unconfirmed. Now: confirmation is STICKY for the session
  (2 reads total, not necessarily consecutive), and fresh-lane coins
  fast-track — buyable on first sighting when the price is nonzero
  (the $5K liquidity floor remains the real protection). Standard
  lane keeps the 2-read rule.
- Auto-buy only runs while the page is open and visible (known limit;
  a server-side watcher was offered 2026-12-14, not yet taken up).

## Spike guard (added 2026-12-14, commit 7d42f67, at Matt's word)
- Take-profit AND stop-loss fill only after the price holds past the line
  for 2 consecutive ticks (~40s at the 20s tick). One-tick thin-pool
  prints (the QRL +108,281% spike, gaps to $0) can no longer book fills
  in either direction. Counter resets when price falls back inside the
  lines. End-of-day sells unchanged at first — Matt closed that hole
  later the same day (see Integrity package). Matt's own book showed the
  same disease the same day: +$30,833 realized on a $10K book — a print,
  not earnings — which is what prompted the guard.

## Integrity package (added 2026-12-14 at Matt's word: "make sure the #'s are real at the end of the day")
- **Entry guard:** an auto-buy only fires for a coin that showed a real
  (nonzero) price on 2 consecutive listings feed reads (~60s apart), so
  one-print phantom pools never get an entry. Manual buys unguarded.
- **End-of-day guard:** EOD sells sit behind the same 2-tick hold as
  TP/SL — first rollover tick arms, second sells.
- **Scorecard audit:** any closed trade beyond +500% or at −99% or worse
  is flagged SUSPECT PRINT on its card; the summary also shows the
  official record excluding flagged trades. Nothing deleted or hidden —
  flagged prints stay visible, just out of the official numbers.
- **Quarantine (added 2026-12-14 at Matt's word, same day):** a suspect
  print's P&L never lands in spendable cash — at close it is parked in
  `quarantinedUsd`, so headline cash / equity / total P&L and the equity
  curve are the official numbers by construction (all buy sizing reads
  the same cash). Books saved before the quarantine are migrated once on
  load: suspect P&L is moved out of cash and the equity curve restated.
  A line under the headline stats shows the raw totals including prints
  and the quarantined amount.
  - **Migration bug + fix (2026-12-14, commit 9aa3be4):** the first
    migration keyed only off the `quarantinedUsd` marker; when an older
    cached build round-tripped the book and dropped the marker, the next
    load subtracted the quarantine again every tick (live check caught
    cash falling $21,596.23 per tick in the checkable book). The
    migration is now ledger-arbitrated: raw cash is recomputed from the
    ledger (baseline − costs + proceeds), the quarantine applies only
    when stored cash matches the un-migrated figure, and an
    over-subtracted book is repaired to raw-minus-quarantine on load.
    Verified stable live 12:53 PM PT: cash $8,999.78 across ticks, and
    the damaged checkable book self-healed to exactly that figure.

- **Riders P&L top card (added 2026-12-17 at Matt's word):** the headline
  stats row carries a fifth card, "Riders P&L", fed by the same
  suspect-filtered `view.rideLane` summary as the Scorecard strip:
  official rider P&L as the stat, "N riders · vs $X at the flat +8% line"
  as the sub-line. Stats grid is 5 columns on desktop.

## Market context
- BTC/ETH ticker at top with a BTC-led "Market today: UP/DOWN/FLAT"
  verdict (commit ecb27c0) — context only, not wired into the strategy.

## Repo state at the green milestone
- main head bffe325 (pacing), book version 4, tests 60/60.
- Section order: My holdings, New listings, Today's cheap picks,
  Settings, Equity, Closed trades.

## Milestone numbers — with an honesty flag (checked 11:01 AM PT, 2026-12-14)
- The browser book Everest can open: equity $31,605.75, P&L +$21,605.75
  (realized +$21,622.66, open −$16.91), 21 closed trades (10 TP / 11 SL).
- BUT the green is carried by ONE print: QRL closed 8:55 AM PT at
  +$21,656.23 (+108,281.15%) on a $20 fresh-lane buy. Excluding QRL, the
  rest of the book ran ≈ −$50. A +108,281% move in minutes is almost
  certainly a thin-pool price spike/glitch on the feed, not repeatable
  strategy edge — flagged, not celebrated as proof.
- The lane does catch violent movers both ways: SANTA +174%, G20 +85.6%
  on the win side; LARRY, BRE, ETCHY each −100% (−$20) on the loss side.
  Exits only check on the ~20s tick, so newborn-pool prices gap far past
  the +8% target and the −4% stop in both directions.
- What to watch: whether ordinary days (no outlier print) finish green.
  That — not the QRL print — is the real test of "what's working."

## Auto-buy status line (2026-12-15 evening, Matt's word)
- The New listings auto-buy note now appends the book's live auto-buy
  state, recomputed on every render: day cap spent ("All N of today's
  auto-buys are in — it starts again tomorrow"), hourly pacing (with
  the 4/hour count), waiting on cash (free cash vs the per-coin buy),
  or watching ("X of N buys used today"). Before this, the listings
  table showed filter-passers with Paper buy buttons even when the
  book was full, which read as the engine ignoring good coins
  (Matt's 8:04 PM PT screenshot: POPCAT/DMR/LIZ/GEN unpurchased —
  his phone book had spent all 5 listing buys at 4:26 PM).
  Client-only change (public/app.js); no engine/settings change.
  **Rewritten 2026-12-16 for the holdings floor:** the note now
  reports open holdings against the target ("N of 10 holdings —
  refilling with the next coins that pass the filters"), all filled,
  or waiting on cash; the day-cap and pacing variants are gone.

## Collapsible Settings + picks (2026-12-15 evening, Matt's word)
- Settings card is now collapsible like the cheap-picks card: a
  Show/Hide settings button in the card head, the form wrapped in a
  panel that is hidden by default, choice persisted per browser
  (localStorage daydip-settings-open). Cheap picks already had this
  treatment (Manual buys toggle, daydip-picks-open, default closed);
  Matt's home-computer screenshot showed the pre-toggle layout, i.e.
  a stale cached build on that browser — a hard refresh brings the
  current layout in. Client-only (index.html + app.js).

## Daily picks RETIRED — listings only (2026-12-15 evening, Matt's word)
- "Get rid of the daily picks — we are just doing auto buys of these
  coins going forward." Book version 9. DEFAULT_SETTINGS: autoRun
  false, newListingAutoCount 5 → 10 ($10/coin, max 4/hour unchanged),
  so the whole $100 book can deploy in listings.
- v8 books MIGRATE in place (no reset): cash/positions/trades kept;
  settings move — autoRun forced off, listing cap 5 → 10 only when it
  still sat at the old default (custom caps respected). Open daily-pick
  positions ride to their usual +8%/−4% exits; no new picks are bought.
  The manual Run button in the collapsed picks card still works as a
  one-off manual tool; the strategy line and the header's next-buy line
  now read listings-only when autoRun is off. Tests 70/70 (new v8→v9
  migration test; four daily-engine fixtures opt into autoRun
  explicitly now that it defaults off).
- Yardstick unchanged: judge the RATE on deployed money; the Dec 18
  review now judges a listings-only book.
- Follow-up the same evening (Matt flagged the Trading Day card still
  reading "Ran Dec 15, 9:23 AM PT · next Dec 16, 12:00 AM PT" on his
  book): when autoRun is off, run-meta now reads "Listings only · next
  day …" and day-meta "New listings buy themselves while this page is
  open — no daily run." Client-only (public/app.js). His book's numbers
  that prompted the question tied out: cash $49.46 + open $68.48 =
  equity $117.94; realized +$17.95, no quarantine line, so no suspect
  prints inside the headline.

## Server book — the runner era (2026-12-15 evening, Matt's word)
- Matt: "can we do cards here as well? let me know what you buy and
  what you sell" → chose "Build the server runner, then live cards for
  every trade." The book no longer lives in any browser.
- **Runner:** Cloudflare Worker `daydip-runner`
  (https://daydip-runner.aiboxacct.workers.dev) + KV namespace
  `daydip-book`, cron trigger every minute. Source in
  `~/workspace/daydip-runner/` (worker.ts + build.mjs compiles the
  repo's own src/ engine modules; deploy.py ships it). The tick is the
  browser tick ported 1:1 (applySnapshot exits → noteListingMarks →
  autoBuyNewListings with the same entry guard, sticky confirmation
  persisted in KV, fresh-lane fast-track, caps 10/day + 4/hour —
  superseded 2026-12-16 by the holdings-floor rule, see Auto-buy
  pacing).
  Single writer: the worker is the only thing that mutates the book.
- **Feeds:** the worker reads the site's own CDN-cached endpoints
  (/api/market, /api/new, /api/quotes on daydip.vercel.app) — the
  exact payloads the browser used. Direct upstream calls from
  Cloudflare egress IPs failed on night one (CoinGecko rate-limited,
  CoinPaprika HTTP 402, worker error 1101); the site feeds are cached
  and reliable, and prices match what the site displays. If the
  market feed fails, the tick falls back to a listings-only snapshot
  (every live position is a listing coin, so exits/buys still run).
- **Cadence change:** ticks are 60s apart, so the 2-tick spike guard
  now spans ~2 minutes instead of ~40 seconds in a browser tab.
- **Client flip (commit 78b5100):** public/app.js is a viewer — polls
  GET /book every 20s while visible, sends buy/sell/settings/reset/
  run-picks intents to POST /intent. Intents are gated by a book key
  (worker secret; the page prompts once per browser and stores it in
  localStorage `daydip-key`). GET /book and GET /events are public
  reads (paper book, nothing sensitive). Copy updated: "around the
  clock" replaces "while this page is open."
- **Trade cards:** every buy/sell lands in the runner's event log
  (KV `events`, seq-numbered). Cron `daydip-trade-cards` (every 2 min,
  goal-owned) posts one Kalshi-style card per new trade to the DayDip
  chat; silent when nothing traded. Cursor:
  goals/daydip-paper-trading-site/hidden_files/daydip-events-cursor.txt,
  initialized at seq 4 (the four shadow buys below predate the cards).
- **The server book started fresh at $100 under the v9 listings-only
  configuration** on 2026-12-15 ~9:12 PM PT. First cron tick bought
  four FRESH-lane coins at $10 each: MOTION, BABYACHI, ESLINT, SATINU
  (cash $60 after). Matt's browser books (phone + home computer,
  including the computer book's +$17.95 day) are untouched in their
  browsers as history — their localStorage was never extractable, and
  the site now shows the server book on every device.
- Flip verified live 2026-12-15 9:17 PM PT: daydip.vercel.app renders
  the server book (Cash $60.00 · Equity $100.00 · the four positions).
  Rollback = revert commit 78b5100 (books go back to per-browser
  localStorage; the runner keeps its own book in KV regardless).

## Storage: KV → D1 (2026-12-16, Matt's word)
- The KV free plan's 1,000 puts/day ran out on the morning of
  2026-12-16 (an unconditional every-minute tick needs ~5,700
  writes/day), which broke manual sells/settings with "KV put()
  limit exceeded for the day". A write diet shipped first (the tick
  only writes what changed); then Matt chose the full move: "Move
  the DayDip book to Cloudflare D1."
- The book now lives in D1 database `daydip-book`
  (2d0b3317-0667-4544-af9c-f2a07710143b), bound to the worker as
  BOOK (type d1): one table kv(key TEXT PRIMARY KEY, value TEXT)
  holding the same keys (book / guard / events / lastTick /
  tickLock / lastError). worker.ts adapts D1 to the old KV shape at
  its fetch/scheduled entry points, so tick and intent logic are
  untouched and the write diet stays. The worker has no KV binding
  anymore; the old namespace keeps the frozen pre-migration state.
- Migration verified 2026-12-16 ~9:05 AM PT: state seeded
  byte-identical (sha256-checked) from a paused-cron KV snapshot —
  cash $124.22, SATINU the only open position, 28 trades, events
  seq 57 — and the events seq continued without a gap. First
  post-migration trade was the long-blocked manual SATINU sale
  (event seq 58: $10.00 back, $0.00 P&L; cash $134.22, no open
  positions). Earlier "KV" mentions in this document are the
  pre-migration record.
- Expected D1 writes/day under the diet: tickLock 1,440 + book
  saves while positions are open (up to ~1,440) + heartbeat
  (≤ ~1,440, typically ≤288 idle) + guard/events churn — roughly
  3,000–6,000 rows/day worst case, against D1's ~100,000
  rows-written/day free allowance.

## Fill-at-line exits (2026-12-15 evening, Matt's word)
- Trigger: the server book's first three take-profits filled at the
  confirming print, not the line — ESLINT +134%, BABYACHI +80%,
  MOTION +36% (total +$25.02 on $30) because fresh pools kept running
  during the spike guard's 2-tick confirmation (~2 min at the runner's
  60s cadence). Matt asked how to fix it; chose "Book exits at the
  +8% / −4% lines" over keeping feed-price fills.
- Rule (src/paper.ts applyRiskExits): once the 2-tick guard confirms,
  a take-profit books at exactly takeProfitPrice and a stop-loss at
  exactly stopLossPrice. Every TP win is now +8% of cost, every stop
  −4% — the record judges the lane's hit rate, not gap luck in either
  direction. End-of-day and manual sells have no line and still book
  at market, so suspect prints can still arrive (and be quarantined)
  through those paths. The three gapped closes above stand as booked
  (no retroactive change); SATINU, still open at the switch, exits
  under the new rule. Tests 70/70 (three fixtures updated to the line
  prices; quarantine test rebuilt on a manual sell at a marked print).

## Ride lane — "let one ride" (2026-12-16, Matt's word)
- Matt: "if it seems there is total momentum let the token go and you
  pick a reasonable sell price." Prompted by BROK / DMR / LIZ running
  hundreds of percent past anything the +8% line could capture.
- **Conversion:** when a take-profit would fire (the 2-tick spike
  guard confirms at/past the +8% line), the engine first checks
  momentum from the position's marks: the last two tick-to-tick moves
  both rose strictly AND the current mark is the highest since entry.
  Momentum → the position does NOT sell; it becomes a rider. Anything
  less sells at the +8% line exactly as before. The stop side is
  untouched for non-riders.
- **Rider state:** riding flag, peakPrice (highest mark since entry,
  updated every tick), rideStartedAt. New position fields are additive
  and optional — no book-version bump, no reset; the live book carried
  over untouched.
- **Rider exits** (spike guard applies — 2-tick confirmation, booked
  at the line, consistent with fill-at-line):
  - Trailing line = the higher of peak × 0.90 and entry × 1.04. A
    confirmed cross sells at that line; reason stays "take_profit".
  - The +4% floor means a rider always banks at least +4% (+$0.40 on
    a $10 buy); the −4% stop no longer applies once riding — the
    floor supersedes it.
  - Time cap: 2 hours after conversion, the rider sells at market
    (reason "end_of_day", the engine's at-market bucket). A clock,
    not a print, so no guard on the cap.
  - The day-rollover EOD sell skips riders; a manual sell of a rider
    works as usual.
- **Record:** a rider's closing trade (and its event) carries
  ride: true and peakPct (peak gain over entry), so the Dec 18 review
  can judge the lane separately from the standard record. Suspect-
  print quarantine applies to rider exits unchanged. A rider keeps
  occupying one of the 10 holdings until it sells (the holdings-floor
  accounting sees an open position, as with any other).
- **Site:** a riding holding shows a RIDING badge with its peak gain
  ("RIDING · peak +23.4%") in My holdings.
- **Site total (2026-12-16, Matt's word — "keep track of what
  works"):** the Scorecard carries a Ride lane total computed in
  present() from closed ride trades: riders banked vs. what the same
  trades would have banked at the flat +8% line (cost × 8%), with the
  edge and the best peak. First rider: ONE, +$9.99 banked vs. +$0.80
  flat, peak +122.17%.
- **Quarantine fix (2026-12-16, Matt's word — the ACHI/KYS catch):**
  the Ride lane total excludes quarantined (suspect-print) riders,
  same as the headline record. At the catch it read 5 riders /
  +$307.74 including ACHI (+$136.07, peak +1,523%) and KYS (+$153.78,
  peak +1,719%), both already parked in quarantinedUsd; the official
  total was 3 riders / +$17.89. Tests: 2 new in scorecard.test.ts
  (suite 90/90).
- Tests 80/80 (8 new in test/ride.test.ts: conversion on rising
  marks, plain line sale when not rising, peak tracking, trailing
  exit at the line, floor exit at +4%, stop superseded while riding,
  2-hour cap at market, normalize round-trip).

## Shadow Jupiter quotes (2026-12-16, Matt's word)

"Start wiring this like we are going to flip it to real money in two
weeks" — the runner now fetches REAL Jupiter quotes for Solana paper
trades, quote-only, so the real-vs-paper fill gap is measured starting
now instead of guessed at flip time.

- **What is quoted:** every BUY or SELL event (auto tick and manual
  intents alike) whose coinId starts `solana:`. The coinId IS the
  token mint (the engine's listing id carries the base-token address,
  never the pool), so no resolution step is needed. Buys quote
  SOL → token for the trade's USD size at slippageBps 100, then
  immediately quote the full bought amount back token → SOL — the
  sellability (round-trip) screen. Sells quote token → SOL for the
  closed position's qty (state qty is human units; decimals come from
  Jupiter price v3, fallback tokens/v2/search; if decimals can't be
  established the record says so instead of guessing an amount).
- **Endpoints (verified live 2026-12-16):** lite-api.jup.ag
  swap/v1/quote and price/v3 (SOL/USD + decimals in one batched call
  per tick). The old quote-api.jup.ag/v6 and price/v2 are gone.
- **Where records live:** D1 key `quotes`, a JSON list capped at the
  last 300, same pattern as `events`. Each record: eventSeq, side,
  symbol, mint, paper USD + price, Jupiter out amount, implied USD
  price, signed gap % vs the paper price, price impact %, round-trip
  cost % (buys), and status ok / no_route / error. Public read:
  GET /quotes returns the records plus a summary (counts and median
  buy gap, sell gap, and round-trip cost).
- **Guardrail:** quote endpoints ONLY — this layer never calls /swap
  or any transaction-building endpoint, holds no wallet, keypair, or
  secret, and cannot move money. Calls are best-effort with a ~3s
  timeout, hooked after trades book; Jupiter down or slow leaves the
  paper book byte-for-byte untouched. Live trading requires Matt's
  separate explicit go-ahead. Non-Solana chains stay paper-only for
  quotes (Solana first, per the flip plan).
- Harness: test-shadow.mjs (stubbed feeds + Jupiter) — solana buy
  books a gap + round-trip record, non-solana books none, no-route /
  error / fully-down cases record without touching the book.

## Guarded marks for open positions (2026-12-16 evening, Matt's word)

- **Rule:** the closed-trade suspect-print quarantine now has an
  open-position twin, in the view layer only. When an open position's
  current raw mark implies an unrealized move past the same bounds as
  `isSuspectPrint` (beyond +500%, or at/below −99% vs cost), the mark
  is MARK-SUSPECT: the headline (positionsValue, equity, unrealized
  P&L, total P&L) values the position at its most recent non-suspect
  mark from its own `recentMarks` trail, falling back to entry price
  (cost) when the trail holds no trusted mark. `guardedMark()` in
  src/scorecard.ts; applied in src/view.ts `present()`.
- **Why:** caught live 2026-12-16 — AGENC (bought ~4:52 PM PT, $10)
  carried a raw feed print ~+1,179,540% vs entry, inflating headline
  equity to $118,248.21 when the honest figure was ≈$288.52. Its
  trail (last 3 marks only) was entirely at the phantom level, so it
  now sits at cost: value $10.00, headline unrealized $0, with
  $118,090.34 of raw print reported as held out.
- **Exposure in the view:** per position — `markSuspect`,
  `effectivePrice` (the price the headline uses), `rawUnrealizedPnl`
  (what is being suppressed). Summary — `markSuspectCount` and
  `markSuspectExcludedUsd`, mirroring `suspectCount` /
  `quarantinedUsd` for closed trades. A position un-flags on its own
  once its current mark is back inside the bounds.
- **Site:** flagged holdings carry a coral SUSPECT MARK badge (same
  style as SUSPECT PRINT on closed trades), the Last column shows the
  trusted price with "raw print held out", and the footer line under
  the headline stats now reports held-out open marks alongside the
  quarantined closed-trade total.
- **Scope:** display only. Trading, exits, the spike guard, the ride
  lane, and closed-trade quarantine are untouched — exits keep using
  the raw feed exactly as before.
- Tests: test/view.test.ts (7 cases — trusted-mark recovery, cost
  fallback, crash-print guard, un-flagging, normal positions
  unchanged, closed-trade quarantine untouched). Repo suite 97/97.

## Max-hold exit — 4 hours (2026-12-17, Matt's word; shortened from 12h the same evening)
- Any non-rider position still open 4 hours after entry sells at
  market on the next tick, reason `max_hold`. A clock exit like the
  rider 2h cap: no spike guard, books at the market price.
- Shortened 12h → 4h at Matt's word 2026-12-17 ~8:05 PM PT: the
  fresh book had parked again (9 of 10 holdings past 4h, 6 past 8h —
  FXC/SSPS/TRIPLE P past 10h) and fresh listings were going unbought
  for want of slots. Matt picked 4h over 6h and over a stale-band
  rule. On deploy, all 9 parked non-riders sold at market and the
  book refilled with fresh listings.
- Why: the era record showed 148 of 150 closes resolving inside 6
  hours, while prices parked between the −4% stop and +8% target have
  no exit at all — by Dec 17 ~9:20 AM PT the whole 10-slot book had
  fossilized (OKDT 24.1h at −0.05%, SADDLE 22.5h flat, ORDERS 21.6h
  flat, FLUX 20.3h at +5.37%, BROKBTC 19.1h flat; 7 of 10 past 12h),
  starving the auto-buyer of slots (BAPE/VIBE passed their filters
  and were never bought). FLUX under the cap banks its ~+5% instead
  of waiting indefinitely for +8%.
- Riders are exempt — they answer to the ride exits (trail / +4%
  floor / 2h cap). Manual sells unaffected. The day-rollover EOD sell
  stays off and unchanged.
- Engine: `MAX_HOLD_MS` in src/paper.ts (applyRiskExits, a dedicated
  pass after the guard loop), new ExitReason `max_hold`, site label
  "Max hold" in the Closed trades table. Tests: 4 new cases in
  test/ride.test.ts (parked before cap stays, at cap sells at market,
  +5% books +5%, rider exempt); three older EOD scenarios re-timed
  inside the 12h window so they keep testing the rollover rules.
  Repo suite 101/101.

## Auto-buy chain gate — SOL only (2026-12-17, Matt's word)
- The auto-buyer only buys Solana listings (`settings.
  newListingAutoBuyChains`, default `["solana"]`; an empty list lifts
  the restriction, and the list can be widened by a settings intent —
  no code change needed when a new chain becomes tradeable).
- Why: the real-money flip executes through Jupiter (Solana only) and
  the shadow-quote record only covers Solana, so off-chain holdings
  were occupying slots the flip could never trade. Matt: "remove this
  from the current (this will help free up listings) to SOL only or
  only chains we can trade in for now but keep it on record once we
  start looking for more chains" — he picked SOL only from the two
  readings (SOL only vs the flip-order chains SOL/BSC/Base/ETH).
- Nothing is force-sold: open off-chain positions (at the decision:
  CUBS and OPAWS on Robinhood Chain, 美祥善 on BSC) exit on the
  normal rules and are simply never replaced off-chain. Manual buys
  are never gated. Past trades stand untouched.
- Parked for chain expansion, on record: Robinhood Chain heads the
  list (an EVM Arbitrum L2, chain 4663, Uniswap/1inch venues; paper
  record when parked: 8 closed +$6.17 — six TPs, one rider +$1.77,
  one stop −$0.40 — plus 2 open). BSC/Base/ETH remain the locked
  flip order after Solana; Elysium and Arc each had a single trade.
- Site explainer now reads "Solana coins only — other chains are
  parked until the flip can trade them." Tests: 1 new chain-gate case
  in test/listings.test.ts (default SOL-only skip, widened list,
  empty list). Repo suite 102/102.

## Cash reserve — $20 (2026-12-17, Matt's word)
- The auto-buyer only buys when cash AFTER the buy would still be at
  or above `settings.newListingMinCashReserveUsd` (default 20; 0 =
  off, the old behavior). At $10 a buy, buying pauses once cash
  reaches $30 (that buy lands exactly on $20) and waits for a sell.
- Why: minutes after the fresh-$100 reset the book had spent itself
  to $8.80 cash — 9 holdings, unable to fund the next buy until a
  sell landed. Matt: "hold listing if the cash starts to get low."
  He picked $20 from $20/$30/$50.
- The holdings floor yields to the reserve: the book may sit below
  10 holdings while it protects the reserve. The site explainer says
  "Buys pause to keep at least $20 in cash" and the status line names
  the reserve as the blocker when it is. Manual buys are not gated
  by the reserve. Tests: 1 new case in test/listings.test.ts
  (reserve binds at exactly $20 left; reserve 0 deploys fully). Repo
  suite 103/103.

## Exit verification — official record counts only flip-real trades (2026-12-17, Matt's word)
- Trigger: ASSCOIN booked a +$0.80 paper TP (2026-12-17 11:10 AM PT)
  while its exit Jupiter quote was no_route — no real sell existed.
  Matt: "if it's false we shouldn't have it."
- Rule (runner view layer, `applyExitVerification` in worker.ts): a
  closed trade is flagged `flipReal: false` when its own shadow
  quotes show it could not have happened in a live flip — buy quote
  no_route (no way in), sell quote no_route (no way out), or sell
  gap ≤ −90% (a real sell returns under 10¢ on the dollar). Trades
  with no quote on file are unmeasured, not false, and stay official.
- Effect: flagged trades are excluded from the headline cash /
  equity / realized / total P&L and the ride-lane totals; their P&L
  is held out as `unroutableUsd` / `unroutableCount` (a trade both
  suspect and unverified counts once, in the quarantine). Site: NO
  EXIT badge on scorecard cards, official-record line in the
  Scorecard summary, held-out line in the footer raw line. The paper
  book, its cash and its trading are never touched — reporting only.
- Fresh-book effect at wiring: 21 closed trades, 14 failed
  verification (5 phantom TPs, 8 dead stops, RABBIT in both buckets);
  7 verified official (5W–2L, +$3.20). Held out beyond quarantine:
  +$0.80. Verified by harness test-exitverify.mjs (16/16) and a live
  /book check against an independent join of events + quotes.
- Entry screening does NOT substitute: ASSCOIN passed its buy
  round-trip screen clean and died in 9 minutes. Whether fresh-catch
  stays in the strategy is judged on this verified record.

## Live entry screen — refuse no-route buys (2026-12-17 evening, Matt's word)

- Matt: "Wire the live entry screen — refuse no-route buys." The
  Jupiter check that used to run after a buy (shadow quotes + the
  exit-verification filter) now runs BEFORE it, in the runner tick
  (`screenListings` in the runner's worker.ts — runner-side only, the
  paper engine is unchanged).
- On each tick, the Solana candidates the auto-buyer could take
  (eligible, never bought, in the engine's order) are quoted live:
  SOL → token at the $10 buy size, then the whole amount straight
  back to SOL. Refused for that tick when Jupiter has no route in,
  no route back, or the round-trip costs more than 25% (the Dec 16
  screened-record line — real round-trips cluster ~0–4%, dead ones
  ~98–100%). A quote error defers the candidate: no buy this tick,
  re-screened next tick. At most 6 candidates are quoted per tick;
  any candidate not reached is dropped for that tick rather than
  bought unverified.
- Refusals are NOT one-shot: a pool that gains a route later can
  still be bought. Manual buys are never screened. The screen never
  blocks exits (they run earlier in the tick); an unexpected screen
  error falls back to the unscreened list for that one tick and is
  recorded in the screen doc.
- Verdicts are logged to the runner's `screen` D1 key (refuse/defer,
  capped at 200) and served at GET /screen — the Friday review can
  read what was refused and why.
- Verified: harness test-screen.mjs 9/9 (clean pass / no-route-in /
  no-route-back / 50% round-trip / quote-error defer / manual
  bypass), test-shadow and test-stops updated to the screened
  behavior and passing, test-exitverify 16/16. Live within 2 minutes
  of the ~8:23 PM PT deploy: a DOME token (mint …5jWKPp) refused for
  no entry route while a different DOME token (…rbyoWk) passed and
  bought on the same tick — the screen judges mints, not symbols.
- The screen cannot stop a pool dying during the hold (ASSCOIN
  passed its entry screen clean on the old record and died in 9
  minutes) — exit verification and the 4h max-hold remain the
  record-side and turnover-side answers to that.

## USDC sweep ported back onto the Dec 18 rollback (2026-12-22 evening, Matt's word: "Make sure to keep the sweeping usdc")

- The full Dec 18 rollback (site tree c01452e, Dec 18 runner) removed
  the USDC sweep entirely; Matt ordered it kept. ONLY the sweep was
  ported back — everything else stays rolled back: no five chains, no
  age floors, no re-buys, no exit watchdog, no buy-gap refusal, no
  flip-test, no live lane. Settings remain exactly the Dec 18 set and
  the book was NOT reset for this build.
- Runner (Dec 18 worker.ts + this port): server-side paper USDC sim in
  the D1 `papersim` doc {totalSwept, last, autoSweptTradeIds}, served
  on GET /book as `paperSim`. A book reset clears it to $0.
- Manual sweep: `sim-sweep` intent (book-key gated) with an optional
  partial `amountUsd` — Matt enters an amount and the remainder stays
  to trade with. Sweepable = max(0, official realized − already
  swept); never principal. `sim-reset` clears the sim (and the
  auto-swept id list, per the original design).
- Auto-sweep on take profit (Matt's word 2026-12-22): a take_profit
  close auto-sweeps its profit once it counts in the official record
  under the Dec 18 accounting — eligible = closed, reason
  take_profit, pnlUsd > 0, not a suspect print, and not held out by
  exit verification (flipReal false). Amount per trade is capped at
  net sweepable (official realized − already swept), processed in
  closedAt order; swept trade ids are tracked so nothing
  double-sweeps; automatic sweeps carry `last.auto: true`. No
  clawback if later verdicts change realized.
- Site: the paper USDC sim strip sits directly under the headline
  tiles — USDC balance, partial-amount entry, "Take profit → USDC
  (sim)" button (green whenever sweepable > 0), reset-sim link, and a
  note that distinguishes auto-sweeps ("Auto-swept $X · time (take
  profit)") from manual ones. Sim-swept profit drops the Cash, Equity
  and Total P&L tiles (and the realized figure on the P&L split line)
  via simAdjustedFigures; the official realized line, the engine, the
  equity chart and the raw line stay untouched. Helpers
  paperSweepableUsd / clampSweepAmountUsd / simAdjustedFigures live
  in src/scorecard.ts with test coverage.
- Matt also ordered "Reset the usdc" (2026-12-22 ~5:39 PM PT): after
  this port deployed, a `sim-reset` intent was run so the sim starts
  at totalSwept $0 on the rolled-back book (the trading book itself
  was not reset).

## Rider trail tightened — 5% off peak (2026-12-22, Matt's word)

- Rider trailing exit line changed from max(peak × 0.90, entry × 1.04)
  to **max(peak × 0.95, entry × 1.04)**: a rider now sells when price
  falls 5% off its peak instead of 10%. The +4%-over-entry floor is
  unchanged, as are the conversion rule, the 2-tick guard, and the 2h
  ride cap. One constant (`RIDE_TRAIL_FACTOR` in src/paper.ts); no
  settings key, no book reset — open positions kept trading and any
  current rider answers to the new line from the next tick.

## Exit watchdog restored — alone (2026-12-22, Matt's word: "Restore the exit watchdog only")

- The Dec 18 rollback removed the exit watchdog with everything
  else; Matt ordered ONLY the watchdog back. Nothing else returns:
  no buy-gap refusal, no age floors, no re-buys, no five chains, no
  flip-test, no live lane, and the max hold stays 4h. Settings
  remain exactly the Dec 18 set and the book was NOT reset.
- Behavior (ported from the pre-rollback runner, Solana-only — no
  EVM/Paraswap path): each tick, after the snapshot's risk exits and
  before the entry screen / auto-buy, the watchdog re-quotes the
  real Jupiter sell quote for open positions at full size — RIDERS
  FIRST, riders included — at most 6 quotes per tick. When a quote
  returns a route and the gap (quoted proceeds vs the position's
  current paper mark) is in **(−90%, −25%]**, the position closes
  immediately through the engine's normal sell path with reason
  `exit_watchdog`, overriding a rider's trailing line. A no_route
  quote holds (nothing to sell into); a gap at or below −90% holds
  (corpse territory — the normal lines and held-out accounting
  handle it); a gap above −25% holds (normal TP/stop/trail logic
  governs). A watchdog close books like any other close and flows
  through exit verification the same way.
- Engine: `sellPosition` regained its optional `reason` parameter
  (default "manual") and `ExitReason` regained "exit_watchdog" —
  the exact shape the pre-rollback engine had. The site's reason
  label map shows these closes as "Exit watchdog".
- Record: actions log to the D1 `watchdog` doc and are served at
  GET /watchdog as {items, summary, lastPass}, where lastPass is the
  most recent pass report {at, checked, bailed, heldNoRoute}.

## Equity tile colored by up/down (2026-12-22, Matt's word: "Show equity red down and green up")

- Site-only (public/app.js): the Equity tile now takes the same tone
  class as the Total P&L tile — `stat ${tone(fig.totalPnl)}` — so it
  renders mint green when the book is up, coral red when down, muted
  when flat. The up/down measure is `fig.totalPnl`, the sim-adjusted
  P&L vs the starting balance ($100) — the exact number the P&L tile
  already shows, so the two tiles always agree in color. No change
  to tone(), the CSS, the P&L tile, settings, or the book.

## Quick-sell strip (2026-12-22, Matt's word: "a tiny line between the 5 tiles above and the USDC area that has each ticker with a small sell button so I don't have go find in that list")
- Site-only (push116). A `#quick-sell` strip sits between the headline
  stat tiles and the USDC sim section: one chip per open position —
  ticker, signed open %, and a small Sell button. Chips sort riders
  first, then by open P&L descending; the strip hides when nothing is
  open. The buttons reuse the exact holdings-list mechanism
  (`data-sell` + the `{type: "sell", positionId}` intent), so a quick
  sell is the same manual sell with the same exit verification — no
  runner change, no new sell path.

## USDC add-back — sim-unsweep (2026-12-22, Matt's word via the Kalshi chat: "add the ability to add back USDC to cash (which of course would move up equity)")
- Runner intent `sim-unsweep` + site button "USDC → Cash (sim)" beside
  the sweep button, sharing the amount input. A valid amount adds back
  that much, clamped to the sim balance (totalSwept); no amount adds
  back the full balance. totalSwept drops, so the sim-adjusted Cash
  and Equity tiles rise by the same amount; official realized and the
  trading record are untouched — a bucket move, exactly reversing the
  sweep. The strip note reads "Added back +$X · time (to cash)" after
  one lands (last.unsweep on the papersim doc).
- Accounting guard (verified in test-autosweep-old section h, 38/38):
  lowering totalSwept raises sweepable, and a take-profit trade that
  closed while sweepable was $0 is still unprocessed — without the
  guard the next auto-sweep pass would re-sweep it into the add-back
  room and silently reverse the add-back. The unsweep therefore marks
  every currently-eligible unprocessed take-profit trade as processed:
  returned money stays in cash; only take-profits closing AFTER an
  add-back auto-sweep. sim-reset behavior unchanged (it clears the id
  list, so post-reset re-sweeps remain possible, as before).

## Quick-sell chips show the yield (2026-12-22, Matt's word via the Kalshi chat: "can you add the dollar amount it should yield as well")
- Site-only (push118). Each quick-sell chip now reads
  SYMBOL · open % · $yield · [Sell], where the yield is the position's
  current mark value (what a sell at the mark would pay). It is a
  mark-based expectation only — the manual sell still runs the same
  exit verification, so a dead exit (MONKE-style) is exposed on the
  sell itself, not hidden by the chip number.

## Auto-sweep toggle (2026-12-22, Matt's word: "How do I know if its on auto sweep or not we should have a toggle for it")
- The papersim doc carries `autoSweep` (absent = ON, the behavior
  since the sweep port; only an explicit false is OFF), served on
  every /book payload so the site toggle reads the real state on any
  device. Site: an "Auto-sweep: ON / OFF" button in the USDC strip
  (green when ON), book-key gated like the other sim intents via the
  new runner intent `sim-autosweep`.
- OFF: the runner's auto-sweep pass returns immediately — no sweeps,
  and trades are NOT marked processed while OFF. Manual sim-sweep
  still works. ON again: no catch-up — the flip marks every eligible
  unprocessed take-profit as processed (same guard as sim-unsweep),
  so only take-profits closing after the flip auto-sweep. A book
  reset or sim-reset restores the default ON.
- Verified in test-autosweep-old section (i) (52/52): OFF blocks and
  doesn't mark, ON marks without sweeping, a post-flip close sweeps.
- Side fix in the same pass: applyBookPayload now preserves
  last.unsweep from the payload, so the strip note keeps reading
  "Added back" after a refresh instead of reverting to "Swept".

## SOL in the market ticker (2026-12-22, Matt's word with a screenshot of the BTC/ETH ticker: "Add SOL price please")
- Third ticker item beside BTC and ETH in #market-ticker. SOL was
  already in the ranked watchlist the runner serves (view.watchlist),
  so this is site-only: a ticker-sol item in index.html and a
  paint("SOL", ...) call in renderTicker. The "Market today" verdict
  line still keys off BTC, unchanged.

## P&L split line in bold ink (2026-12-22, Matt's word)
Matt's screenshot: the "Realized $0.00 · open +$9.39" line under the
Total P&L tile was too dim to read ("bold white letters I can't see
them"). #pnl-split now renders in var(--ink) at weight 700 instead
of the muted .meta style — near-white on the dark theme, near-black
on light. Scoped to that one line; other .meta text unchanged.

## 2026-12-22 ~10:00 PM PT — corpses count at −stake in the official record (push122 + runner)

Matt's word 9:58 PM PT ("if there is a corpse we need to take away
from somewhere" → chose "Deduct from realized & equity"): a NO EXIT
close now counts at −stake in the official numbers instead of being
held out at $0. Runner: applyExitVerification deducts paper P&L +
full stake per non-suspect corpse from cash/equity/realized/total
(unroutableUsd = the total deducted), rider corpses count at −stake
in the ride lane, and the official equity curve deducts the same.
The auto-sweep cap (net realized) tightens automatically. Site
(this push): the scorecard's Official record line counts no-exit
trades at −stake instead of excluding them, and the raw line reads
"deducted for N no-exit trades — stake gone". Verified live on the
pre-reset book: realized +$2.80 → −$7.20, equity −$10.00 on the
DOUGH corpse (unroutableUsd $0.80 → $10.80). Book + sim reset right
after at Matt's word.

## 2026-12-23 ~7:31 AM PT — Manual Desk + route-tested Next picks (push123 + runner)

Matt approved the preview in the DayDip chat ("Push it live like
this"): the homepage is now a manual desk. First screen: the
headline tiles (cash, equity red/green, total P&L) plus new
Realized, Record (counted W–L from the view trades, suspects out),
and Corpses (count + $ deducted at −stake) tiles; the USDC sweep
as one compact strip (same sim-sweep / sim-unsweep / sim-autosweep
/ sim-reset intents); open positions as one-line strips (symbol,
riding tag, $ in, current $ value, Sell — the quick-sell chips
merged into this, same data-sell intent); the new Next picks
section; and the latest closed trades as compact one-line rows
(corpses read "CORPSE — no exit" in red at −stake). Market ticker,
strategy, holdings detail, listings, the full closed-trades table,
scorecard, equity chart, settings, and the cheap-picks panel all
stay on the page below the fold — nothing deleted.

Runner picks pipeline (new, read-only — it never trades):
- D1 doc `picks` = {computedAt, picks[]}; GET /picks serves it.
- Recomputed inside the tick at most every 10 minutes
  (refreshPicks; a failed listings read keeps the old doc).
- Source: the site's /api/new listings. Filter: Solana only; fresh
  lane (age ≤2h, liquidity ≥$5,000) or standard lane (age ≤7d,
  liquidity ≥$50,000, volume24h ≥$10,000); change24hPct ≥ +5
  (Matt's upswing rule — flat/negative excluded); symbols open in
  the book excluded. Sorted by liquidity desc, deduped by symbol.
- Route test on at most the top 12, at most 10 returned: Jupiter
  lite-api quote SOL→token then token→SOL at 0.171 SOL in, reusing
  the shadow layer's quote helpers (decimals via shadowDecimals,
  Solana RPC getTokenSupply as fallback). Fields per pick:
  roundTripPct = (1 − backLamports/inLamports) × 100;
  buyGapPct = (impliedPrice/feedPrice − 1) × 100 with
  impliedPrice = 10 / (outTokens / 10^decimals).
- pass = route exists both ways AND buyGapPct > −50. Otherwise a
  trap with trapReason "no route in" / "no exit route" / "fake
  feed price". why = one templated plain-English line: strongest
  true point (deepest volume / fresh and ripping / cheapest
  round-trip / real two-way market) plus honest caveats
  (late-stage > +500%, feed price lags when |gap| > 25%, thin
  volume < $1,000).
- Site: Buy $10 button only on pass picks, sending the existing
  manual buy intent {type:"buy", listing:{id:coinId, symbol, name,
  price}} through the book-key flow; traps greyed/dashed, no
  button; "Screened {time}" from computedAt; empty/error shows
  "No route-confirmed picks right now — next screen in ~15 min."

## 2026-12-23 ~7:47 AM PT — Six sections removed + Potential tile (push124)

At Matt's word ("remove these sections thanks — looks goood!") the
homepage drops six below-the-fold sections, HTML + render code +
dead CSS: My holdings (the collapsible detail cards — the one-line
open-position strips at the top stay), New listings (the
GeckoTerminal feed card; the page no longer fetches /api/new at
all), the full Closed trades table (the compact cc-rows at the top
stay; the closed-trade $ pops still fire — noteClosedTrades now
runs from render() directly), the Equity chart, Settings, and
Today's cheap picks (the CoinGecko watch table + Run today's picks
+ Refresh prices buttons). Gone with Settings: the page's only
"Reset paper account" button and the settings form — the runner's
settings/reset intents still exist, but nothing on the page sends
them now; the book key is unaffected (it was always the sendIntent
prompt + localStorage, never the form). Kept exactly as push123
left them: headline tiles, sweep strip, open-position strips,
Next picks, compact closed rows, market ticker, strategy panel,
Scorecard. The header Refresh button and the visibility/pageshow/
interval refreshes now just re-read the book (+ /picks).

New headline tile "Potential" (Matt's word, same push): value =
the two numbers in the Total P&L split line added together —
shownRealized (realized net of the sim sweep, exactly as the line
computes it) + state.unrealizedPnl — signed and colored by sign
like the equity tile. Deliberately NOT derived from equity, so
the tile always matches realized + open to the cent.

## 2026-12-23 ~7:52 AM PT — Token age on Next picks (push125 + runner)

At Matt's word ("can you let me know how long the token has been
alive so we catch late moons as well") every pick now carries its
age. Runner: refreshPicks computes `ageMinutes` (listedAt → screen
time, 1 decimal) on every pick, pass and trap alike, served by
GET /picks. The `why` template gained a first caveat: when
change24hPct ≥ +200 AND ageMinutes ≤ 30 it reads "Up +{chg}% in
its first {n} minute(s) — the moon already happened before it
reached us."; the older ">+500% = late-stage, $10 only" caveat
still covers other high-change cases. Site: the Next picks tile
stats line ends with the age — "Age 5m" under 60 minutes,
"Age 3.2h" under 48h, "Age 2.1d" past that, "Age —" when the
runner sent none; trap tiles carry the age in their TRAP line.
No trading behavior changed.

## 2026-12-23 ~8:05 AM PT — Probe ladder + re-buys OFF + Realized tile dropped (push126 + runner)

Probe ladder (Matt's word: "Build the probe ladder — we aren't
holding the bag but earning all the way to the top"). A coin must
prove its exit route small before it earns size. The runner holds
per-coin ladder state in the D1 doc `probeladder` (reset with the
book): stepIndex into $1 → $2 → $5 → $10, plus a banned flag.

- Sizing: EVERY manual buy (the `buy` intent) is sized by the
  runner from the ladder — the client-supplied amount is ignored.
  A banned coin's buy is refused: "probe ladder: coin banned
  after a corpse".
- Probes ($1/$2/$5): take-profit +4%, stop −4% (per-position lines
  set at buy time from the position's ladderStepUsd stamp), NO
  rider conversion — a probe always flat-sells at its TP. Max-hold
  unchanged (4h). The $10 step trades under the normal rules
  (+8%/−4%, riders allowed).
- Transitions, judged when a ladder position closes, on the
  view-layer exit verification (flipReal — the same source as the
  corpse accounting): counted win (pnl > 0, TP or manual sell in
  profit) → one step up (a $10 win keeps $10); counted close at
  pnl ≤ 0 → back to $1; corpse close (flipReal === false) → the
  coin is banned for the rest of the book; suspect closes change
  nothing (expunged positions record no trade, so they change
  nothing either).
- Re-buys: OFF (Matt 2026-12-23) — replaced by the probe ladder.
  The ladder is the only way back into a coin after a close. (The
  post-rollback engine had no re-buy path left to disable — the
  Dec 18 rollback removed it and the watchdog port kept it out —
  and nothing in this build reintroduces one: no buy ever opens
  with a re-buy flag.)
- Auto-buy stays OFF and untouched; the ladder governs manual
  buys only.
- Site: the Next picks Buy button names the step — "Buy $1 ·
  probe", "Buy $2", "Buy $5", "Buy $10" — from ladderStepUsd /
  ladderBanned joined onto GET /picks at serve time; a banned
  coin's tile shows "BANNED — corpsed" with no button. Open
  position strips tag probes "probe $N".
- Also in this push: the strips themselves. renderQuickSell was
  called by render() since the desk rebuild but never defined —
  the ReferenceError silently killed the open-position strips (and
  the rest of that render pass) until now; it is implemented to
  the .os-strip CSS that shipped with the desk.
- Realized tile dropped (Matt's word, same morning): #tile-realized
  removed (HTML + render wiring + tile CSS). The Total P&L split
  line still shows realized + open as text, and the Potential tile
  still computes realized + open unrealized from the same fields.

## 2026-12-23 ~8:14 AM PT — Probe ladder AUTO mode + picks capped at 2h + round-trip pass rule (push127 + runner)

Probe ladder AUTO (Matt's word: "Let's try the automatic to start
I won't be able to do this manually"):

- New setting `probeAuto` (boolean, default FALSE — shipped off;
  Matt turns it on himself). Settable through the existing settings
  intent ({type:"settings", patch:{probeAuto:true}}), carried in
  /book settings, and surfaced as `probeAuto` on GET /health.
- With probeAuto ON, each tick — after exits, ladder transitions
  and the picks refresh — runs probeAutoEntries: candidates are
  the picks doc's pass === true rows, not banned, not already
  open, highest liquidity first, at most 2 new entries per tick.
  Each entry is sized by the coin's ladder step and goes through
  buyNewListing — the SAME path a manual buy intent takes (probe
  lines under $10, normal lines + riders at $10) — after the
  entry screen at the step size (screenPickCandidate: no route
  in, buy gap ≤ −50%, no route back, or round-trip > 25% skips
  the coin for that tick with no ladder penalty; a quote error
  defers it; verdicts are logged to the screen doc like the
  auto-buy screen's). Entries respect the book's own gates: cash
  after a buy stays ≥ the cash reserve
  (newListingMinCashReserveUsd, $20) and open positions stay below
  the holdings target (newListingHoldingsTarget, 10).
- This covers first probes AND step-up re-entries: a coin whose
  last ladder close was a counted win re-enters at its unlocked
  step while it stays in the picks set; a coin that drops out of
  picks gets no entry until it reappears (ladder state persists);
  a counted loss already returned it to $1, so it may auto-probe
  again at $1 while it stays in picks; a corpse banned it — no
  entries ever. With probeAuto OFF the pass is a no-op and the
  ladder is exactly the manual ladder of push126. Auto-buy
  (newListingAutoBuy) stays OFF and untouched, as do TP/stop/
  rider/watchdog/−stake/sweep.
- Harness: test-probeauto.mjs (19 checks) — $1 auto entry with no
  intent, banned coin never enters, clean TP win → auto re-entry
  at $2 while in picks, probeAuto OFF → no re-entry. All prior
  harnesses pass unmodified.

Picks changes (same build):

- Picks capped at 2h old — Matt 2026-12-23; standard lane retired
  from picks. refreshPicks now takes ONLY the fresh lane (age
  ≤2h, liquidity ≥$5K, change24hPct ≥ +5 unchanged), pass and trap
  tiles alike, so every pick's ageMinutes ≤ 120 at compute time.
  The auto ladder's funnel is capped with it, since it eats only
  from picks.
- Round-trip ≤25% required to pass — Matt 2026-12-23. The picks
  pass rule is now: route exists both ways AND buyGapPct > −50
  AND roundTripPct ≤ 25. A coin failing only the ceiling traps
  with trapReason "round-trip too costly" (and a why line naming
  the cost) instead of passing.

Site tiles (push127):

- The Buy button is GONE from pick tiles. A tile whose coin is
  currently held (coinId match against the book's open positions)
  gets the .holding highlight (accent border), a "HOLDING ·
  probe $N" / "HOLDING · $10" tag, and a Sell button wired to the
  existing book-key sell intent. Non-held pass tiles show the
  ladder step as plain info ("Next buy $1 · probe" / "Step $2
  unlocked" / "Step $10"); banned tiles keep "BANNED — corpsed";
  traps unchanged.
- The picks header shows the mode plainly — "Probe ladder: AUTO"
  or "Probe ladder: MANUAL" (from the book's probeAuto setting) —
  with a small toggle that flips it through the same settings
  intent.

## 2026-12-23 ~8:28 AM PT — Trap-tile dismiss × (push128, site only)

- Trap-tile dismiss × (view-only, clears on next screen) — Matt 2026-12-23.
- Every trap tile (pass === false) in Next picks gets a small ×
  at its top-right; pass, HOLDING and banned tiles get none.
  Clicking hides the tile immediately. The dismissal is purely
  client-side: dismissed coinIds persist in localStorage
  (`daydip-dismissed-traps`) together with the picks computedAt
  they were dismissed under, so a new screen (different
  computedAt) clears the set and a still-qualifying trap shows
  again. No runner change, no intent, no effect on trading,
  picks computation, or the ladder.

## 2026-12-23 ~8:59 AM PT — Blinking rider tile (push129, site only)

- Blinking rider tile on open positions — Matt 2026-12-23.
- When an open position is riding (the /book view position's
  `riding` flag), its open-position strip gets the `riding`
  class: the whole strip blinks on the chat cards' riderblink
  keyframes (opacity 1 → 0.45, 0.9s ease-in-out infinite
  alternate) over a 2px mint border, and the plain " riding"
  tag becomes a solid mint chip reading "RIDER · peak +N%"
  (peak from the payload's peakPrice vs entryPrice; plain
  "RIDER" when either is missing). Non-rider strips render
  exactly as before. No runner change; picks tiles untouched.

## 2026-12-23 ~10:05 AM PT — Banned-tile dismiss × (push130, site only)

- Banned-tile dismiss × — Matt 2026-12-23, on his screenshot of
  the LUNG "BANNED — corpsed" pick tile: "go ahead and add an
  x tile for this as well."
- BANNED tiles (pass, ladderBanned, not currently held) get the
  same × as trap tiles, wired to the same click handler and the
  same localStorage set (`daydip-dismissed-traps`, keyed to the
  screen's computedAt — a new screen brings the tile back if it
  still qualifies). The visible-picks filter now hides a
  dismissed coin only when its tile is dismissible (trap or
  banned-and-not-held); a HOLDING tile is never hidden. CSS
  adds `.np-tile.banned { position: relative; }` so the × sits
  top-right exactly as on traps. View-only: no runner change,
  no intent, no effect on the ban itself or the ladder.

## 2026-12-23 ~10:06 AM PT — Market sliver up top + scorecard removed (push131, site only)

- Market sliver up top — Matt 2026-12-23, with his screenshot of
  the BTC/ETH/SOL ticker: "add this as a small sliver up top of
  the page." The existing #market-ticker section (same ids, same
  app.js rendering, verdict line included) moved from below the
  closed trades to directly under the page header, and its CSS
  shrank to a thin strip (padding 7px 14px, price 15px, change
  13px, verdict 12.5px, radius 10px).
- Scorecard removed — Matt 2026-12-23: "scorecard shouldn't be
  there no need for that." The Scorecard article (score cards,
  ride lane, summary) is deleted from index.html. The compact
  Closed trades rows and the Record headline tile carry the
  record now. app.js needs no change: renderScorecard and
  renderRideLane already guard missing elements and skip.

## 2026-12-23 ~10:38 AM PT — Picks screen every 5 min, test 20 (runner + push132)

- Picks cadence widened — Matt 2026-12-23: "should we bump it
  up to every 5 minutes? also, do 10 tokens?" → approved as
  proposed: screen every 5 minutes, test 20, show 10.
- Runner: PICKS_REFRESH_MS 10 min → 5 min; PICKS_TEST_MAX
  12 → 20; PICKS_RETURN_MAX stays 10. Every gate unchanged
  (≤2h old, liq ≥$5K, change ≥+5%, route both ways, buy gap
  > −50%, round-trip ≤25%). Harnesses test-probe,
  test-probeauto, test-screen, test-tick all pass; deployed
  2026-12-23 ~10:38 AM PT.
- Site (push132): the two "next screen in ~15 min" empty-picks
  notes now read "~5 min" to match the new cadence.

## 2026-12-23 ~10:56 AM PT — Total Profit on the Record tile (push133, site only)

- Total Profit line on the Record tile — Matt 2026-12-23, on his
  screenshot of the Record tile: "on this tile subtract the
  corpses from the equity to get my Total Profit put that #
  there."
- The Record tile gains a meta line under the W–L: "Total Profit
  +$29.62" (green/red by sign), computed from the same view
  trades the tile judges: counted wins + losses minus every
  corpse's deducted stake. Note the arithmetic as told to Matt:
  the book's equity ALREADY has the corpses deducted (equity
  fell $10 when LUNG corpsed), so subtracting them from equity
  again would double-count and give $110.62, which is not a
  profit figure; the trade-derived number equals the official
  realized to the cent and is the true total profit.
- Site (push134): Total Profit promoted to full stat size with
  its own kicker label (Matt: "use the same size as the $"),
  plus a day-start line under it — "Started 8:19 AM PT · 2h 44m
  in" — from the book's createdAt (its reset time), duration
  recomputed on every render.
- Site (push135): Corpses tile number shrunk (Matt: "make this
  smaller the font") — #tile-corpses at 22px desktop / 17px
  mobile against the 34px / 26px stat size everywhere else.
- Site (push136): Closed trades section is collapsible (Matt:
  "can you let me hide this section if need be") — a Hide/Show
  button in the section header using the page's existing
  data-collapse mechanism; the choice persists per browser in
  localStorage (daydip-collapse-closed). View-only.
- Site (push137): open position strips show the profit $
  (signed unrealized P&L) instead of the position's current
  value $ (Matt: "tell me the profit instead here"). The %
  beside it is unchanged; the "$X in" on the left still shows
  the stake, so value = stake + profit.
- Site (push138): Corpses tile removed from the headline row
  (Matt: "take this out... the issue is psychology, the first
  thing you look at"). The corpse count/$ still lives in the
  10-minute record report and the trade-derived Total Profit;
  app.js render code is null-guarded, so the tile's absence is
  safe.
- Site (push139): incoming ticker above the picks grid (Matt:
  "Token incoming..." blinking, "like a ticker of sorts") — the
  page fetches /api/new same-origin and shows feed listings that
  clear the picks' basic gates (Solana, ≤2h, ≥$5K liq, ≥+5%) but
  are not in the current picks and not held, as blinking-label
  chips with their 24h change. Display only; refreshes with the
  book cycle (~20s).
- Multi-chain port (runner, 2026-12-23): the Dec 20 EVM/Paraswap
  section is ported back into the current runner via
  apply-evm2.py (splices A–H; the legacy screenListings and the
  removed flip-test/settle architecture stay out). Picks,
  probeAuto screening, quote records, exit verification and the
  exit watchdog now cover Ethereum, Base, Robinhood and BNB Chain
  through Paraswap alongside Solana/Jupiter, with the identical
  pass rules (route both ways, buy gap > −50%, round-trip ≤ 25%).
  New harness test-evm2.mjs: 19/19 (Base + Robinhood pass, Ethereum
  no-exit trap, $1 auto entry, quote record with decimals, corpse
  verdict on a dead exit). All prior harnesses still pass.
- Site (push140): pick tiles carry a chain label (Solana /
  Ethereum / Base / BNB Chain / Robinhood) from the coinId prefix;
  the incoming ticker now covers all measured chains and names
  the chain on non-Solana chips; open-position strips tag
  non-Solana positions with their chain.
- Site (push141): pick tiles show LIVE Liq / Vol / 24h change
  from the latest feed listing (refreshed on the page's normal
  cycle via the incoming ticker's /api/new fetch); RT and gap
  stay frozen as the screen's route-test verdict. Trap tiles
  show no Liq/Vol (verdict line only), unchanged.

## 2026-12-23 ~12:35 PM PT — AUTO LADDER label (push142 + runner deploy)
Matt caught trade cards reading MANUAL for auto-ladder buys ("What is bought manual? I didn't buy anything manually") and ordered the fix. Ladder buys now carry their own source, "probe-auto": probeAutoEntries stamps it; types/positionSource SOURCES/learn it (else normalize inferred "manual" back); noteListingMarks + endOfDaySell skip + runner isListingHeld treat it exactly like "manual". Site tradeLane labels it "Auto ladder" (regenerated lib). Trade-cards cron maps lane probe-auto to banner "AUTO LADDER" and note "Auto ladder buy". Behavior otherwise identical — verified: runner build clean, full harness suite green (probe 37, probeauto 19, evm2 19, autosweep 57/57, screen/stops/feed-fix/expunge/watchdog pass). Positions opened before the deploy keep their "manual" stamp; only new ladder buys carry the new label.

## push143 — Ladder watch strip (2026-12-23, Matt's word)
Matt: "Where is PLAY? I don't ever see any of these listings" — coins mid-ladder (not open, not in the current picks) were invisible on the site. Runner: new GET /ladder (apply-ladderwatch.py; backup worker-pre-ladderwatch.ts) returning every probeladder coin with nextStepUsd > 1 or banned, joined with book state for symbol/name/held, sorted $10-ready first, banned last. Site: #np-ladder strip inside Next picks under the incoming ticker — chips "SYMBOL · next buy $N · waiting"; held coins show "holding $N · ±x%" joined from the book view and carry a Sell button wired to the same book-key sell intent as the position strips (Matt: he needs to know where a token is and whether to manually sell at that moment); banned chips read "BANNED — corpsed" in red. Refresh rides the normal book cycle via fetchLadder() in refreshBook.

## push144 — Ladder watch: active climbs only (2026-12-23, Matt's word)
Matt: "only show active one's looking to move up — the minute they sell they are removed." Runner /ladder rebuilt (backup worker-pre-activeonly.ts; the earlier no-banned filter from the same hour is subsumed): entries now derive from OPEN positions only, each with heldStepUsd (the position's cost) and nextStepUsd (the step it climbs to if it banks; $10 = top step). Site chip: "SYMBOL · in $N · ±% · next $M" (or "· top step" at $10), Sell button unchanged. Sold coins vanish from the strip on the next refresh.

## Ladder recheck — climbers re-tested directly (2026-12-23, Matt's word)
Runner-only build (apply-recheck.py; backup worker-pre-recheck.ts; harness test-recheck.mjs ALL PASS incl. the end-to-end HEALTH case; full suite green). ladderRecheckEntries runs in the tick right after probeAutoEntries: ladder coins past the $1 step, not banned, not held, get a live price from the site quotes route; a climber still holding its bank (live price >= its last closed trade's exit price) is route-tested at its next step via screenPickCandidate and bought via buyNewListing stamped probe-auto. Rotation via the ladderrecheck D1 doc, max 4 screens/tick, max 2 buys/tick, same reserve/holdings gates. First live proof minutes after deploy: HEALTH $5 and HUMANSO $10 bought while both were off the feed and off the picks board.

## Ripper — fast climbers jump straight to $10 (2026-12-23, Matt's word)
Runner-only (apply-ripper.py; backup worker-pre-ripper.ts; harness test-ripper.mjs ALL PASS; test-probe/test-recheck expectations updated to assert the jump). In ladderAdvance, a counted win whose close lands within RIPPER_WINDOW_MS (10 min) of the coin's previous ladder bank (non-suspect, non-failed) sets stepIndex straight to the top ($10) instead of +1. First wins and slow climbs are unchanged; losses still reset to $1, corpses still ban. Matt's framing: at $10 he can ride it or sell manually as needed, like ZPAD/DREAM this morning.

## push145 — Open-position strips fit a phone screen (2026-12-23)
Matt's screenshot (2:06 PM PT): on mobile the FLAPPYBIRD rider strip's Sell button sat off the right edge — the nowrap rider chip ("RIDER · peak +110.91%") plus the P&L group made the strip wider than the screen, shifting the whole page. Fix (styles.css only): .os-strip wraps (flex-wrap: wrap), both strip children get min-width: 0 so the left side can shrink and wrap internally, .os-right is pinned right with margin-left: auto and flex-shrink: 0 so the Sell button always stays on the strip; ladder-watch chips also wrap and cap at max-width: 100%. When a strip is too wide for one line, the P&L + Sell group drops to a second line inside the strip instead of running off-screen.

## 2026-12-23 afternoon — sweep widening, rider hard-bank, big-mark lane, three-step ladder
Four changes at Matt's word, one runner deploy + push146:
- Auto-sweep widened (runner, deployed ~2:56 PM PT): counted MANUAL sells in profit now auto-sweep to the USDC sim alongside take profits (the filter was take_profit only, so Matt's DUJIAOYANG hand sell of +$6.17 never swept). All three eligibility sites (tick pass, sim-autosweep ON-flip marking, sim-unsweep guard) widened together; corpse (exit-failed) and suspect closes still never sweep; the realized cap is unchanged. No retroactive sweep: today's earlier manual wins were marked processed at the flip, then Matt chose to sweep them as a lump ($26.66 moved — everything sweepable; USDC sim = 100% of net realized). Harness test-sweepmanual.mjs 7/7; test-autosweep-old still 57/57. Backup worker-pre-sweepmanual.ts.
- Rider hard-bank at +100% (engine src/paper.ts, push146 carries the regenerated lib): in applyRiskExits' rider branch, when the persisted peak reaches 2x the entry the rider closes at the CURRENT market price with reason take_profit instead of trailing on. Decided 2:13 PM PT after FLAPPYBIRD peaked +110.91% while its pool died under a green chart (the trail never fired because the price never dipped). The peak is a persisted level, not a print, so there is no extra confirmation tick; booking at market means a wick-set peak banks only what the market still shows. Below +100% the trail is untouched (harness test-riderbank.mjs 11/11: bank at market 0.00202 not the line 0.0019475; +90% rider held; +90% trail exit still books at the line). Backup paper-pre-riderbank.ts.
- Big-mark lane (runner watchdog, backup worker-pre-bigmark.ts): Matt, on the ELONIUS corpse (2:57 PM PT — $10 position, paper +$11.24, never a rider, exit quote -99.99%): "Quote-check any big green mark, rider or not." exitWatchdog now quotes big-mark positions FIRST (peak gain >= +50% and < +500%; at/above +500% the suspect/expunge machinery owns the position). A dead verdict (no route, or gap <= -90%) on two consecutive passes force-closes the position through the normal sell path with reason exit_watchdog — its own sell quote then judges it (still-dead = NO EXIT corpse at -stake + ladder ban; recovered = counted), and the fake green number stops showing. A live quote clears the strike count; one dead print never closes anything. The existing (-90, -25] band close is unchanged and still fires on the first pass. Strikes persist in the watchdog doc's deadMarks, pruned to open positions. Harness test-bigmark.mjs 14/14 (two-strike close, healthy-quote reset, below-threshold never forced, band instant, rider covered); test-watchdog-old still ALL PASS.
- Ladder is now THREE steps: $0.50 -> $5 -> $10 (Matt 3:36 PM PT: "reduce ours to 50 cents, 5 dollars then final 10 dollars — so three steps only"). LADDER_STEPS_USD = [0.5, 5, 10]; everything index-driven (climb, reset to $0.50, ripper to the top, recheck gate now stepUsd > LADDER_STEPS_USD[0]). Probe steps are $0.50/$5 (+4%/-4%, no rider conversion — isProbeStep is stepUsd < 10, unchanged); $10 keeps the normal rules. The $0.50 first step is a pure liquidity probe: the cheapest real round trip that proves an exit pays. Existing ladder state remapped by index (old $2-next coins buy $5 next; old $5-next buy $10; top stays $10; bans untouched). Harnesses updated to the new steps: test-probe, test-probeauto, test-recheck, test-ripper, test-evm2 — full suite green. The manual-screen-watch cron's closing line now reads "$0.50 probes first".

## 2026-12-23 ~5:11 PM PT — Ladder steps $0.50 → $1 → $10 (Matt's word)
Matt: "for the ladder can we do smaller amounts to make sure it's working so .50 cents, $1 and say $10" + "Only 3 needed". LADDER_STEPS_USD changed [0.5, 5, 10] → [0.5, 1, 10] in the runner (worker-pre-steps050110.ts backup). Still three steps; $0.50 and $1 are probe steps (TP +4% / stop −4%, a $1 win banks +$0.04), $10 keeps normal rules + riders. Step state carries over by index: index-1 coins (next buy was $5) now buy $1; index-2 stays $10; bans untouched. Harnesses remapped (test-probe, test-probeauto, test-recheck, test-ripper) — full suite green. Deployed ~5:10 PM PT; verified live: /health probeAuto true, /ladder showed ELLIGATOR in $0.50 · next $1.

## 2026-12-23 ~5:28 PM PT — Ladder steps $0.50 → $0.50 → $10 moonshot (Matt's word)
Matt: "Make every step .50 cent with $10 being to big buy in for the moon shoot / rider hopefully". LADDER_STEPS_USD = [0.5, 0.5, 10] (supersedes [0.5, 1, 10] from an hour earlier). Both climbing steps are 50¢ probes (TP +4% / stop −4%, +$0.02 a win); the $10 top step is the moonshot/rider step with normal rules. Because amounts now repeat, ladder logic keys off stepIndex everywhere: ladderStepFor also returns stepIndex, the recheck gate is stepIndex > 0 (was stepUsd > first step), and GET /ladder derives nextStepUsd from the coin's ladder index (was indexOf(held amount), which breaks on duplicate amounts). Harnesses remapped (probe/probeauto/recheck/ripper) — full suite green. Deployed ~5:27 PM PT; verified live: /health probeAuto true, /ladder T-3000 in $10 · next $10, /picks steps 0.5 and 10 present. Backup worker-pre-steps05050510.ts.
Earlier same evening: corpse audit at Matt's ask ("make sure we are really checking these") — all 25 corpses on the book entered on a verified live route (buy quote ok, round-trip 0–7.4% vs the 25% limit, gap above the −50 floor) and every exit quote was dead (no_route or −96…−100%); 24 of 25 pools died within 12 min of entry (median ~3 min). The screen works; pools die after entry. Delivered to Matt 5:22 PM PT.

## 2026-12-23 ~5:38 PM PT — Book reset at Matt's word; ladder book #2 closed
Matt: "Yes we will reset but keep this day in mind it told us a lot! So $100 cash reset the rest." Sequence: pause → reset intent → settings patch {newListingAutoBuy: false, probeAuto: true} → resume. Verified: cash $100, equity $100, realized $0, 0 trades/positions, swept $0, probeAuto true. Book #2 final: 111W–18L counted, wins +$132.18, losses −$2.39, corpses 25 / $121.50, realized +$8.29; day peak +$66.40 (3:43 PM PT). Lessons recorded in ~/memory/topics/daydip.md.

## 2026-12-23 ~6:16 PM PT — Picks liquidity floor $5K → $2K (Matt's word)
Matt: "We need to buy in more tokens how can we fix this we used to get a ton" → funnel measured live: 60 feed listings → 40 fresh → 7 at liq ≥$5K → 3 screenable (all traps that hour). Everest recommended $3K (3→6 screenable); Matt chose $2K (3→8). Runner: PICKS_FRESH_MIN_LIQ_USD = 2_000 (comments updated; backup worker-pre-liq2k.ts). Site: incoming-ticker basic gate in app.js synced 5000 → 2000 (push147). Trap rules unchanged (route both ways, gap > −50%, round-trip ≤ 25%); upswing floor +5% unchanged (it was not the choke). Full suite green; runner deployed; site verified live after push. Watch cron body floor synced the same evening.

## 2026-12-23 ~8:05 PM PT — Probe step cut to $0.10 (Matt's word)
Matt (8:02 PM PT, after LEAR corpsed a second time at $0.50): "for these ones lets do 10 cents not 50 cents!" LADDER_STEPS_USD = [0.1, 5] (backup worker-pre-probe10c.ts). A probe corpse now costs $0.10 instead of $0.50; fully proving a coin costs one dime. Accounting wrinkle, handled: a $0.10 probe's +4%/−4% outcome is sub-cent (+$0.004), which the cent ledger books as $0.00 — so ladderAdvance now judges probe-step closes by exit direction (exitPrice > entryPrice) when pnlUsd rounds to 0, and a corpse still deducts the full $0.10 stake. Probe wins/losses therefore show as $0.00 closes in the record; what shows is the step-up and the corpses. Also fixed in the same deploy: the /ladder strip's next-step fallback for a held amount no longer on the ladder (a legacy $0.50 probe still open) now reads as a first step → next $5. Harnesses remapped (probe, probeauto, recheck, evm2); full suite green. Runner deployed ~8:05 PM PT and proven live within the minute: RUSTYRAR probed at $0.10, TP booked $0.00 (counted), stepped straight up to a $5 buy. The manual-screen-watch cron's closing line synced to "$0.10 probes first". Positions opened before the change keep their $0.50 stamp and judge normally (their ±$0.02 is real cents).

## 2026-12-23 ~8:00 PM PT — Probe exits confirm on ONE tick (Matt's word)
Matt (7:59 PM PT, after the 3-minute-pool-death discussion): "Speed up probe exits to 1 tick". In paper.ts applyRiskExits, the TP/stop confirmation threshold is now per-position: `confirmTicks = isProbeStep(ladderStepUsd) ? 1 : 2` — probe-step positions ($0.50) close on the FIRST tick at/past their +4%/−4% lines (books at the line, as before); the $5 top step keeps the 2-tick spike guard, and riders are untouched. Rationale: pools die in ~3 minutes (median, per the 5:22 PM corpse audit), so a probe's protection is getting out inside the first window. Named trade-off, stated to Matt before he chose: a one-tick spike print can trigger the sell — but the exit check still judges the close, so a fake print with a dead sell quote lands as a corpse (−$0.50), never a counted win. Backup paper-pre-probe1tick.ts. Harness: test-probe's winProbe now asserts the probe closes on the first tick at the line; full suite green (probe, probeauto, recheck, ripper, stops, tick, intent, autosweep-old 57/57, sweepmanual 7/7, watchdog-old, expunge-auto, feed-fix, screen, riderbank, bigmark, evm2). Runner deployed ~8:01 PM PT; site lib regenerated (push149).

## 2026-12-23 ~7:00 PM PT — Ladder: ONE probe, then the $5 big buy (Matt's word)
Matt: "the probes just delay it seems let's just do one probe then go right into a buy" + "Each big buy $5". LADDER_STEPS_USD = [0.5, 5] (supersedes [0.5, 0.5, 10] from 5:28 PM PT; backup worker-pre-steps0510.ts). One 50¢ probe (TP +4% / stop −4%, banks +$0.02) proves the exit, then straight to the $5 top step with normal rules (TP +8% / stop −4%, rider conversion, hard-bank at +100% peak). Fully proving a coin now costs $0.50 in stakes (was $1.00). paper.ts LADDER_TOP_STEP_USD 10 → 5 so isProbeStep stays "any step under the top step" (push148 carries the regenerated site lib). The picks screen route-tests at the big-buy size: PICKS_BUY_USD 10 → 5 and PICKS_IN_LAMPORTS 171,000,000 → 85,500,000 (≈0.0855 SOL ≈ $5); the manual-screen-watch cron's route test synced to the same size. Stored ladder indexes clamp onto the new ladder (old top-step coins stay at $5; coins that had passed one probe go straight to $5; bans untouched). Harnesses remapped (probe, probeauto, recheck, ripper — the $5 step flat-win choreography repeats the top tick so marks never strictly rise into the TP cross). Full suite green. Runner deployed ~7:00 PM PT; verified live: /health probeAuto true, /ladder LEAR + TIME in $0.50 · next $5.

## 2026-12-24 ~5:47 AM PT — Feed widened: Solana trending + deeper new pools (Matt's word)
Matt, after the STABLEHOUSE miss (the StableHome charity coin from the jackduvalcalls post — screened clean by hand, probed manually, never appeared in the feed): "Let's make sure our feed is picking up stablehouse — there are a lot of tokens I see here that seem to have good volume" → chose option 1, widen the feed. Diagnosis: the feed's GeckoTerminal sources were cross-network new_pools pages 1–2 (which cover only ~25 seconds of pool creations — Solana launches >1/sec) plus cross-network trending page 1 (all majors). A coin that builds volume over 15–20 minutes scrolls off before the runner's picks refresh ever sees it; at birth it also fails the $2K liquidity gate, so the whole 2h fresh window was effectively blind to the STABLEHOUSE pattern. Change (src/listingsRoute.ts, push151): GT_URLS adds Solana new_pools pages 1–5 (~2 min of births) and Solana trending_pools pages 1–3 (PILLY/GPRO from Matt's screenshot sit on Solana trending page 2; the cross-network trending page never carries them), and the loadGeckoTerminal cap rises 80 → 200 so the newest-first sort can't crowd the older trending rows out. Per-URL fetch failures (429s) were already tolerated. Picks gates unchanged (age ≤2h, liq ≥$2K, change ≥+5, screens) — this widens what the funnel SEES, not what it buys. Named limit, told to Matt: STABLEHOUSE itself enters only when GeckoTerminal trending picks it up (its trending lags DexScreener); the guaranteed fix for that pattern is option 2 (feed remembers coins for 2h + re-quotes at picks time), not built. The runner needed no change — it reads /api/new whole.
Fix within the hour (same push series): the first live check after push151 still showed the old ~54-row feed — local verification caught why. GeckoTerminal's PER-NETWORK endpoints (/networks/solana/...) omit the `network` relationship entirely (rows carry only base_token/quote_token/dex), and listingsFromGeckoTerminal required that relationship, so every row from all 8 new URLs parsed to zero. Fix (src/listings.ts, push152): network falls back to the token-id prefix ("solana_<mint>"). Local run of the exact bundled function: 57 → 124 rows, GPRO present from Solana trending page 2. Also observed: GT 429s individual pages under burst load (3 of 11 in one rapid test) — the function's sequential fetches mostly avoid it, and a skipped page is tolerated by design; PILLY sits on Solana trending page 2 and comes through whenever that page isn't the one rate-limited.
Trim within the hour (push153): live rows rose 54 → 89 after the parser fix, but the Solana trending pages still missed intermittently — GT's free tier 429s per-IP under the 11-call load (reproduced locally once this VM's IP went hot: all three Solana trending pages 429'd, retry included). GT_URLS cut to six calls, highest value first: Solana trending p1–3, cross-network trending p1, Solana new_pools p1, cross-network new_pools p1; failed pages get ONE delayed retry pass in loadGeckoTerminal (failures now console.error'd instead of swallowed). Dropped as near-duplicates: cross-network new_pools p2, Solana new_pools p2–p5.

## Guarded age widening (2026-12-24, runner-only + this note)

At Matt's word (he picked the guarded option over a plain 24h raise or full removal): the picks age cap widened 2h -> 72h, but coins older than the 2h fresh lane must show $25K+ liquidity (PICKS_AGED_MIN_LIQ_USD); the fresh lane keeps age <= 2h at >= $2K. Picks test pool 20 -> 30 so aged deep coins cannot crowd the fresh flow out of screening. Runner worker.ts: PICKS_MAX_AGE_H = 72, isFreshLane applies the age-conditional floor; backup worker-pre-age72.ts. Why: the feed widening (push151-153) surfaced PILLY (62.9h old, $92.5K liq, +135%) and GPRO (17.9h, $41.7K liq) that the 2h cap barred from picks entirely. Harnesses: full suite green (test-tick/test-intent exit 0; all named suites PASS). Deployed 2026-12-24 ~6:52 AM PT; health ok, probeAuto ON.

VERIFIED LIVE on the 6:53 AM PT picks compute: board of 10, all aged — PILLY PASS (age 3,776 min, liq $92,502), GPRO PASS (1,077 min, $41,744), QSOLC PASS, PLAY PASS, QBTC PASS; traps SKYNET / KEKIMAS / FLOKIMAS / GRINCHMAS "no route in", JUNE "fake feed price". Within minutes the ladder had acted on the new board: PILLY in at the $5 step, QSOLC and GPRO in as $0.10 probes (all probe-auto). Note the board's top-10-by-liquidity shape now skews aged/deep; fresh coins still surface in other computes and through the ladder recheck.

## 2026-12-24 — Cumulative lifetime counters (Matt's word: "make realized a cumulative counter that never drops history")

- **Defect found (Matt: "Uh oh why we losing now?"):** realized was re-summed
  from `state.trades`, which `closePosition` caps at 500. Book #3 crossed 500
  closes on the morning of Dec 24, and from then on every new close evicted
  the oldest surviving trade from the headline: realized fell $259.31 →
  $198.48 in ~40 min while trading netted +$18.90. Worse, `normalizeState`'s
  quarantine "heal" arbitrated cash/quarantinedUsd against the same windowed
  ledger on every load and wrote both down to the window's figures (cash
  $383.35 true → $256.46 stored; SKYNET's $61,664.03 suspect print dropped
  out of quarantine). The exit-verify corpse deduction had the same disease:
  flips were recomputed per read from the 300-item quotes doc, so corpse
  stakes evaporated as evidence aged out ($40.20 → $20.10 in-window).
- **paper.ts:** `closePosition` now maintains cumulative counters on state
  (`lifetimeRealizedPnl/Wins/Losses/Closes/WinsUsd/LossesUsd`, non-suspect
  only), seeded from the visible trades on the first close of an older book.
- **view.ts:** headline `realizedPnl` reads the counter; the view also
  carries `lifetime {...}` (gross figures) for the reporting jobs.
- **normalize.ts:** the quarantine heal no longer touches cash or
  quarantinedUsd when the marker is present; the ledger arbitration runs
  only for genuinely un-migrated (marker-absent) books.
- **runner:** exit-verify flips are now a cumulative store (D1 doc
  `exitverify`, keyed by trade id). Reads union stored flips with the live
  quote check and never write; the tick persists new flips (single writer
  under the tick lock); a stored flip is permanent for the life of the book
  (reset clears the store). The view carries `heldOut {count, stakesUsd,
  pnlReversedUsd, deductedUsd}`. Also restored the `enginePaused` check at
  the top of runTick — it had been lost in a runner rewrite, so
  pause_engine.py was a no-op — and added one-shot intents `lifetime-seed`
  (counters + cash/quarantine repair) and `exitverify-seed` (store-only
  repair).
- **Seeded live 2026-12-24 ~8:20 AM PT** from the Christmas Eve snapshot
  unioned with the live trades window (603 closes, complete for book #3).
  Cash verified two independent ways to the cent ($383.35 at seed time):
  direct ledger over the union, and a corrected walk forward from the
  snapshot's proven cash. Seeded: gross realized $303.55, 136W–65L at seed
  instant, quarantine restored to $2,293,233.96, 12 flips stored (10
  non-suspect corpses, $40.20 stakes, $46.12 deducted) → official realized
  $257.43 at seed instant. First seed's read-path store design raced and
  lost flips twice before the read-only + tick-writer redesign; final
  verification showed heldOut stable across reads and ticks.

## 2026-12-24 — Mobile layout pass (Matt's word, from his iPhone screenshot)

CSS only (`public/styles.css`), one `@media (max-width: 640px)` block appended
at the end of the file so it wins at phone widths; the desktop layout is
untouched. Fixes, all from the screenshot: the stat-tile grid orphaned its
last row (Trading day sat half-width beside dead space) — tiles are tighter
now and the last tile spans the full row; the USDC sweep strip stacked
ragged — it now runs vertically with a full-width amount row (16px input,
no iOS focus zoom) and full-width 48px buttons; tap targets on the header,
position strips and pick tiles raised to ~44px+; section heads may wrap
instead of overflowing; the page bottom pads for the iOS safe area so the
last lines are not hidden under the browser chrome, and the trade pops sit
above it too.

## 2026-12-24 — Daily breakdown tab (Matt's word: "start breaking it down per day midnight to midnight and record it in a tab")

Per-Pacific-calendar-day record, midnight to midnight, in three stores
joined at serve time by PT date (YYYY-MM-DD):

- **Closes** — `AppState.dailyLedger` (src/types.ts, carried by
  normalize.ts, pruned to 120 days): bumped in `closePosition`
  (src/paper.ts) for every counted (non-suspect) close with the close's
  PT date: wins/losses/closes/winsUsd/lossesUsd/realizedUsd.
- **USDC swept** — `paperSim.dailySwept` on the runner's papersim doc:
  bumped wherever totalSwept moves (auto-sweep and sim-sweep add,
  sim-unsweep subtracts, each on the day the move happens).
- **Corpse deductions** — derived in the runner's applyExitVerification
  from the cumulative flip store, grouped by each flipped trade's
  close date (`view.dailyCorpses`), so a day's net realized = that
  day's counted closes minus the deductions of that same day's closes,
  whenever the flip lands.

`bookPayload` joins them into top-level `daily` rows on /book
(newest first, 90 days): date, W/L, closes, gross realized, corpses /
stakes / deducted, net realized, sweptUsd. A book reset clears all
three stores with the book.

Site: Book | Daily tab bar under the message line (Book default).
Daily shows only the new `#daily-breakdown` section (body.daily-mode
hides the rest of <main> in CSS): one row per day — date, W–L · net
realized, 💵 USDC swept, ☠️ corpses (deduction), closes — plus a
totals row over the recorded days.

First day is partial by construction: recording started 2026-12-24
~2:11 PM PT, so Dec 24's closes/USDC count from then while its corpse
deductions cover the whole day (every stored flip's trade closed on
Dec 24). The tab carries a note saying exactly that; Dec 25 onward is
clean midnight-to-midnight. No backfill was attempted — the full
trade history is not recoverable (500-trade view cap; a ~3.5h hole on
Dec 24 morning sits between the Christmas Eve snapshot and the live
window), and the ledger does not carry estimates.

## 2026-12-24 ~3:47 PM PT — Daily tab starts clean Dec 25 (Matt's word: "erase these daily breakdown, focus on starting tomorrow")
- The partial Dec 24 daily row is ERASED. Runner: bookPayload serves daily rows only for dates >= DAILY_EPOCH "2026-12-25"; a one-shot `daily-clear` intent emptied the book's dailyLedger and the papersim dailySwept map. Corpse deductions in daily rows are cut by the same epoch filter — the cumulative lifetime counters and heldOut corpse totals are untouched (verified after the clear: 229W–153L, realized $323.33, heldOut 13 / $45.40, totalSwept $323.93, daily []).
- Deploy note: deploy.py uploads build/ — run `node build.mjs` FIRST or the old bundle ships (the first deploy this round went out stale and the new intent read "Unknown intent type"; rebuilt, redeployed, then the clear landed).
- Site: the Daily tab note now says recording starts fresh on Dec 25, 2026. The tab shows "No days recorded yet." until the first Dec 25 closes land after midnight PT.

## 2026-12-24 ~5:45 PM PT — Closed trades: flat $0.00 probe rows hidden (Matt's word: "Hide the $0.00 probe rows on the site (display only)")
- Site only, `renderClosedCompact` in public/app.js: closes with costUsd < $1 (the $0.10 probe step) and pnlUsd exactly 0 are filtered out of the compact Closed trades list; the list now takes its 8 rows AFTER filtering, so it shows the latest 8 closes that moved money. A muted note under the rows counts them: "N flat $0.00 probe closes hidden" (360 of the visible 500 closes at build time — 72%; 83% of the last hour).
- Probe CORPSES stay visible: a trade with flipReal === false is never filtered (it renders CORPSE at −stake, real money). $5-step rows are never filtered. Display only — trades data, the record, the cumulative counters, and trading are untouched; the engine cooldown option was offered and NOT chosen.
- .cc-hidden-note style added to public/styles.css.

## 2026-12-24 ~5:50 PM PT — No bubble pops for $0.00 probe closes either (Matt's word: "No need for the bubble alerts either for $0.00")
- Same display-only filter as the Closed trades list, now shared as `isFlatProbeClose` in public/app.js: `noteClosedTrades` no longer pops a bubble for a flat $0.10 probe close (costUsd < $1, pnlUsd === 0, flipReal !== false). Suspect prints and NO EXIT closes already never popped. Live-data check at build time: of the newest 30 closes, 30 would have popped before, 4 pop now (the real +$0.40 / −$0.20 closes). Record and trading untouched.

## 2026-12-24 ~8:05 PM PT — Paper | Live Test toggle + live lane RESTORED, disarmed (Matt's word: "let's go ahead and re-wire")

The Dec 19 live lane — removed wholesale by the Dec 22 full rollback — is
back, ported from the preserved snapshot
(`goals/daydip-paper-trading-site/hidden_files/pre-rollback-snapshot-2026-12-22-fullrollback/`)
into the current runner + site. It ships DISARMED.

- **Runner** (`daydip-runner/worker.ts`, backup `worker-pre-live-restore.ts`):
  the full Dec 19 live module is back as isolated additions — `GET /livebook`,
  the `livebook` D1 doc, live buy/sell mirroring of paper Solana trades via
  real Jupiter swaps, and the `sweep-usdc` intent (realized live profit only,
  never principal, capped to leave 0.02 SOL for gas). `liveTick` hooks the
  same post-trade passes as the shadow quotes (tick main/auto/recheck
  batches + the intent path) and is fully self-gating/self-swallowing.
  Spec unchanged: Solana only, $2 test size (`settings.liveTestBuyUsd`,
  a real server setting, $0.50–$100), max 3 open live positions, −$10/day
  live realized cap, buys only mirror paper buys whose shadow quote passes
  the flip-test gate (round-trip ≤ 25%).
- **NEW vs Dec 19 — the arm flag (restore safety rule):** the Dec 19 lane
  armed on mode "live" + WALLET_KEY alone. The restore adds a third gate:
  an explicit server-side arm flag in its own D1 key (`livearm`, default
  false). The live path refuses unless ALL THREE hold: arm flag set,
  `settings.mode === "live"`, WALLET_KEY present and parsing. The flag is
  set only by the new key-gated `live-arm` intent — the site toggle never
  calls it — and a paper book reset clears it. WALLET_KEY already exists
  in Cloudflare (unused since Dec 19); its presence alone arms nothing.
- **Settings** (`src/types.ts` / `defaults.ts` / `settings.ts`, backups
  `*-pre-live-restore.ts`): `mode: "paper" | "live"` (default "paper") and
  `liveTestBuyUsd` (default 2) restored with the Dec 19 validation blocks.
  `src/view.ts`: `Dashboard.mode` now carries the server-side mode and the
  banner follows it.
- **Site** (push161): header Paper | Live Test toggle (old markup), the
  amber LIVE TEST banner under the header, and a Live Test section after
  the USDC sim strip, fed by `GET /livebook` — while disarmed it reads
  "Live test not armed yet — wallet key not connected." Mode persists
  SERVER-SIDE via the settings intent (the localStorage `daydip-mode`
  first cut was NOT restored). In live mode the sim strip hides and the
  headline tiles show the official un-swept figures, as in Dec 19. The
  sweep button renders only when /livebook reports armed.
- **Verification:** test-live 61/61 (updated for the third gate: `setLive`
  now also fires live-arm; new scenario (l) proves mode+key with the flag
  off trades nothing and sweep refuses). All paper suites green (tick,
  intent, stops 20, probe 35, probeauto 19, recheck 8, ripper 3, screen 10,
  riderbank 11, bigmark 14, evm2 19, feed-fix 5, expunge-auto 13,
  sweepmanual 7/7, autosweep-old 57/57, watchdog-old 50; test-exitverify
  still the known stale harness, untouched). Site suite 107/107.
  Post-deploy: `GET /livebook` → armed:false, armFlag:false, mode:"paper".
  NO arming, funding, signing, or swaps were performed in this restore —
  arming stays three separate future steps at Matt's word (fund, arm,
  final go), exactly as before.

## 2026-12-24 ~8:38 PM PT — Probe step $0.10 → $0.01 (Matt's word)
- Runner `LADDER_STEPS_USD` [0.1, 5] → [0.01, 5] (worker.ts; backup `worker-pre-probe1c.ts`). All ladder logic keys off stepIndex, so nothing else moved: probe TP/stop still ±4% on 1 tick, judged by exit direction, books $0.00; a probe corpse now deducts $0.01 instead of $0.10. Top step unchanged at $5.
- test-probe and test-probeauto pass. Deployed (build.mjs + deploy.py) and verified live within ~2 ticks: first $0.01 probe open (KEKIMAS, Ethereum); three pre-change $0.10 probes still open at their original cost and cycle out naturally.
- Screen-watch tile footer updated to match ("$0.01 probes first") via cron body edit, verified by read-back.

## 2026-12-24 ~8:44 PM PT — Probe thin-pool fallback: 1¢ first, 10¢ cap (Matt's word)
- Matt refined the 1¢ probe minutes after it shipped: "max 0.10 cents but try 1 cent then 10 cents is fine if the pool is thin." Runner: `PROBE_FALLBACK_USD = 0.1`; in `probeAutoEntries` only, a probe whose 1¢ entry screen refuses with NO ROUTE (no entry route, or no exit route — the thin-pool signature) retries the screen once at $0.10 and buys at $0.10 if it passes (cash-reserve re-checked at the larger size). Quality refusals (buy gap ≤ −50%, round-trip > 25%) and quote-error defers never retry — size doesn't fix those. Step bookkeeping unchanged: a fallback probe is still step 0 (±4% lines, direction judging, corpse deducts its actual $0.10 stake).
- Scope: the automatic picks-entry path only; ladder recheck never probes (stepIndex > 0 only) and manual intent buys are untouched.
- Harnesses: test-probe / test-probeauto expectations updated from the old $0.10 step to $0.01 (Matt's spec change, not a regression — the engine was already stamping 0.01); both pass, test-tick / test-intent exit 0. Backup `worker-pre-probefallback.ts`. Deployed (build.mjs + deploy.py); health ok, probes entering at $0.01; the fallback's first natural use will appear as a $0.10 probe among the $0.01 ones.

## 2026-12-24 ~9:35 PM PT — Pick-tile titles fit on one line (Matt's word: "Fit the title")
- Matt's iPhone screenshot: in the Next picks grid, tile symbols stacked one letter per line (K-E-K-I-U-S, ZEC/T, SU/RF, D-O-O-M) whenever the header row squeezed — the symbol was the only flexible text in `.np-top`, and `.np-sym` carried `overflow-wrap: anywhere`. Monster change values (+203,530.5%) made it worse.
- CSS only (public/styles.css): `.np-sym` now `white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0` (a too-long symbol ellipsizes, never stacks); `.np-top` gets `flex-wrap: wrap` so the chain pill / change % drop to a second line instead of crushing the symbol; `.np-chg` gets `flex-shrink: 0`. Desktop layout unchanged in effect (rows there fit on one line as before).

## 2026-12-25 ~11:43 AM PT — Rip-probe lane: 1¢ probes on fast movers right away (Matt's word)
- **Why:** a coin ripping against a stale feed (real quote far above the feed price — LULYNCOIN +789%, WATERBEAR +793%) was only reached through the picks pipeline (feed → refreshPicks every 5 min → route-test → probeAuto), so the move was old by entry. The new lane probes such coins at $0.01 immediately; the probe is still the test, and the $5 step still waits for a clean probe exit through the normal ladder, unchanged.
- **Runner** (`worker.ts`; backup `worker-pre-ripprobe.ts`; apply scripts `apply-ripprobe.py` / `apply-ripprobe2.py`): new `ripProbeEntries` runs in the tick AFTER `probeAutoEntries` (same diff/save/shadow-quote/live-tick bookkeeping), only while `probeAuto` is ON.
- **Candidates:** the tick's already-loaded site-feed listings (`loadSiteListings` — the CDN-cached /api/new payload the tick reads anyway, so the lane adds ZERO GeckoTerminal origin load; its id/symbol/name/price/liquidity/listedAt fields are everything the screen machinery needs). Fresh lane only (age ≤ 2h, liquidity ≥ $2K — the picks board's own fresh lines `PICKS_FRESH_MAX_AGE_H` / `PICKS_FRESH_MIN_LIQ_USD`), measured chains, deduped by coinId, highest liquidity first. Excluded: held coins, any coin with a ladder record (recorded ⇒ also covers the corpse ban), and coins inside the re-screen cooldown.
- **Rip signature:** the candidate is screened at the $0.01 probe size with the existing entry screen — refactored as `screenPickCandidateDetail` (returns the refuse/defer record PLUS the measured buy gap and round-trip cost on a pass; `screenPickCandidate` keeps its old record-only shape for the picks/recheck callers; EVM twin refactored identically). RIP = screen passes (route both ways, round-trip ≤ 25%) AND buy gap ≥ **+50%** (`RIP_GAP_MIN_PCT = 50`). A pass with a smaller or unmeasurable gap is NOT a rip — the coin is left for the picks lane untouched.
- **Buy:** through the same entry machinery as `probeAutoEntries` — the $0.10 thin-pool no-route fallback (`PROBE_FALLBACK_USD`, judged on the retry's gap), cash-reserve and holdings-target gates re-checked at buy time, ladder step-0 registration — stamped source **`rip-probe`**. Caps: `RIP_MAX_BUYS_PER_TICK = 2`, `RIP_MAX_SCREENS_PER_TICK = 4`.
- **Anti-churn:** new D1 doc `ripprobe` (GET /ripprobe) records every evaluation {coinId, symbol, gapPct, roundTripPct, verdict, at}, capped at 100. Verdicts `not_rip` and quality `refuse` start a 10-minute re-screen cooldown (`RIP_RESREEN_MS = 600000`); `no_route` and `defer` are transient and never cool a coin down; `bought` coins are excluded thereafter by their ladder record. A book reset clears the doc with the other per-book docs.
- **Source stamp plumbing** (src, backups `*-pre-ripprobe.ts`): `"rip-probe"` added to the `PositionSource` union (types.ts), the normalize keep-set (positionSource.ts), `ListingBuy.source` + the stale-mark/EOD listing-source checks (paper.ts), the scorecard lane label "Rip probe" (scorecard.ts), and the runner's `isListingHeld` (so rip positions get live held quotes).
- **Verification:** new harness `test-ripprobe.mjs` — 16/16: (a) +100%-gap fresh candidate with clean routes gets a $0.01 probe with NO picks involvement (empty picks doc), stamped rip-probe at ladder step 0; (b) 0%-gap pass is not bought (recorded not_rip); (c) no-route candidate not bought; (d) probeAuto OFF → lane fully inert, no evals; (e) rejected coin not re-screened inside the cooldown while a no-route coin is re-screened next tick. Regression suite green (tick, intent, stops, probe, probeauto, ripper, screen, riderbank, bigmark, feed-fix, expunge-auto, sweepmanual 7/7, autosweep-old 57/57, watchdog-old, live 61/61). test-recheck and test-evm2 each show ONE failure — the stale $0.10-step expectation left over from the 2026-12-24 probe cut — proven pre-existing by running both against the pre-ripprobe worker + src (identical failures); not a regression. test-exitverify remains the known stale harness, untouched.
- **Live:** deployed (build.mjs → deploy.py) 2026-12-25 ~11:47 AM PT. /health ok:true, tick current, probeAuto on, book sane. Within the first minutes the lane was evaluating live: /ripprobe shows not_rip verdicts with measured gaps (e.g. SANTA +36.58% — under the +50% line, correctly left for picks) and no_route verdicts (e.g. RACCT). **No rip buy yet** — no candidate had hit gap ≥ +50% with a clean screen in the first minutes; the first natural rip-probe buy is still to come and will appear as a $0.01 position stamped rip-probe.

## 2026-12-25 ~1:51 PM PT — Top-step stop −4% → −3% test (Matt's word)
- Matt, after the day's stop-loss anatomy (Dec 25: ~167 stops at $0.20 = the bulk of the day's $38.29 in counted losses): "Test a −3% stop ($0.15 per stop) for the reset stretch" — picked from Everest's options. The test runs on the current book immediately and is the default the upcoming reset stretch inherits.
- **Wiring (verified in code before touching anything):** the ladder buy path (`buyNewListing` in src/paper.ts) already separates the steps — a probe (ladderStepUsd < top step) stamps its stop from the constant `PROBE_STOP_LOSS_PCT = 4`; a top-step ($5) position stamps `entry × (1 − settings.stopLossPct/100)`. So the change is exactly one setting, and the probe is untouched by construction.
- **Changes:** (1) `src/defaults.ts` `DEFAULT_SETTINGS.stopLossPct` 4 → 3 (backup `src/defaults-pre-stop3.ts`) — a book reset now comes up at −3%. (2) Live book settings patched via the settings intent: `stopLossPct` 4 → 3, effective immediately for NEW positions. Stop lines are baked at entry, so positions already open keep their −4% lines and cycle out naturally; every $5 position opened after the patch carries stop = entry × 0.97 (verified live: SANT, TAPP, GRINCHMAS), and probes still carry × 0.96 / TP × 1.04 (verified live: HELP, BEAT probes).
- **Unchanged:** top-step TP +8%, rider rules + hard-bank, ladder steps [0.01, 5], the $0.10 thin-pool fallback, the rip-probe lane, screens, the live lane (still disarmed). No reset, no pause. The legacy daily-picks buy path reads the same `stopLossPct` setting (it is the book's general stop) — that path is inactive (daily picks off, newListingAutoBuy false).
- **Harnesses:** test-stops needed two expectation updates, both hardcoding the old −4% top-step stop: the stop-tracker exit price 0.00096 → 0.00097, and final cash $99.60 → $99.90 (six stop-outs × $0.05 more returned); after the updates test-stops passes 21/21. Green with NO changes: test-tick, test-intent, test-probe (probe stop line still asserted −4% ✓), test-probeauto, test-ripper, test-ripprobe 16/16, test-riderbank, test-bigmark, test-screen. test-recheck fails only its known pre-existing stale $0.10-probe expectation (unrelated, not chased); test-exitverify remains the known stale harness.
- **Live verification (~1:53–1:58 PM PT):** /health ok:true, tick current, probeAuto ON; /book settings read stopLossPct 3, takeProfitPct 8, newListingAutoBuy false; realized $506.75 and corpses 25 / $90.43 stakes — continuous with the pre-patch read, book intact.

## 2026-12-25 ~2:04–2:09 PM PT — Fee sim + reserve thrown away + live test size $5 — ALL STAGED FOR THE NEXT RESET (Matt's word; correction 2:09 PM: "this is when we do our next reset and when we flip live not right now")
- Three changes in one build, and per Matt's correction ALL THREE are **defaults-only**: nothing was patched on the live book, and the end-of-day verification below proves the current book is untouched. They take effect at the next book reset / live flip.
- **(1) Simulated live-trading fee — $0.05 per $5 round trip, probes free** (Matt 2:04 PM: when live trading turns on there are real fees; the sim should carry them). New book setting `tradeFeeUsd` (`src/defaults.ts` DEFAULT_SETTINGS = 0.05; `src/types.ts`; patchable via `updateSettings` in `src/settings.ts`, 0–$10). Charged ONCE at the single close choke point (`closePosition` in `src/paper.ts`), only on a NON-suspect close whose position carries the TOP ladder step (`ladderStepUsd` present and not `isProbeStep` — keyed off the step, never a raw cost, so $0.10 fallback probes are step 0 and pay nothing). The fee comes off `proceedsUsd` and `pnlUsd` BEFORE cash, the lifetime counters, the daily ledger, sweep eligibility and ladder step judging see the figure — the whole record nets the way a live round trip would. `pnlPct` deliberately stays the gross price move: it is the suspect-print yardstick, not a money figure, and the suspect judgment runs on the gross print exactly as before. Edge cases, all harness-proven: a $5 close with gross pnl in ($0, $0.05) becomes a small net LOSS and judges as one (that's the point of the sim); suspect/quarantined closes are exempt (quarantine math byte-identical); expunges never reach the choke point (no trade, no fee); manual $5 sells pay it (a real round trip); a rider pays once, at its close. Corpse flips need no handling and get none: the exit-verify deduction is (trade pnl + stake), so a fee inside pnl washes out of the reversal and a corpse still lands at exactly −stake — never stacked.
- **Grandfather guard (the load-bearing detail):** `settingsFromDisk` builds a stored book's settings by patching DEFAULT_SETTINGS with the stored keys, so a NEW defaulted key would otherwise leak into every existing book on its next load. `settingsFromDisk` therefore forces `tradeFeeUsd` to 0 when the stored settings object does not carry the key. Only a book whose saved settings carry the key — born from the new defaults (a fresh state serializes the full settings object) or explicitly patched — ever pays the fee. The current live book now reads `tradeFeeUsd 0` in /book (materialized by the guard on its first post-deploy load) and its closes are unchanged.
- **(2) Live test size $2 → $5 — DEFAULT ONLY** (Matt 2:07 PM, corrected to defaults-only 2:09 PM). `DEFAULT_SETTINGS.liveTestBuyUsd` 2 → 5; the runner's missing-value fallback in `liveBuy` (worker.ts) 2 → 5 to match. The live book's stored setting STAYS $2 until the reset/flip — nothing was patched. Caps unchanged: `LIVE_MAX_POSITIONS = 3`, `LIVE_DAILY_LOSS_FLOOR_USD = −10`. The lane stays DISARMED (three gates: arm flag + mode live + WALLET_KEY); Matt is planning a $50 starting bank himself in a few days — funding is his step, not ours; nothing was funded, armed, signed or swapped.
- **(3) $20 cash reserve THROWN AWAY — DEFAULT ONLY** (Matt 2:08 PM: "we throwaway the $20 reserve rule it can all be spent on tokens"; corrected to defaults-only 2:09 PM). `DEFAULT_SETTINGS.newListingMinCashReserveUsd` 20 → 0. The gate lives as a plain comparison in four places — `probeAutoEntries`, `ladderRecheckEntries`, `ripProbeEntries` (worker.ts: `cash − step < reserve` → skip; the probe-fallback retry needs `cash − $0.10 >= reserve`) and `autoBuyNewListings` (src/paper.ts, whose own comment already specified reserve 0 = the plain can-fund-a-buy check). Nothing divides by it and nothing special-cases it, so 0 is clean everywhere. The live book's stored reserve STAYS $20 until its reset. All other gates untouched: holdings target (< 10 open), per-tick buy caps, entry screens.
- **Reset mechanics note:** the `reset` intent inherits the CURRENT book's settings (`resetAccountState` = freshState(state.settings)), so at Matt's reset the three staged values ride in through the standing post-reset settings patch — add `tradeFeeUsd: 0.05`, `newListingMinCashReserveUsd: 0`, `liveTestBuyUsd: 5` to it. A book born fresh from defaults (no stored doc) carries all three automatically. (The −3% stop from the 1:51 PM build is already live AND in defaults, so it survives either path.)
- **Backups:** `src/paper-pre-fee.ts`, `src/defaults-pre-fee.ts`, `src/types-pre-fee.ts`, `src/settings-pre-fee.ts`, `worker-pre-fee.ts`.
- **Harnesses:** NEW `test-fee.mjs` — 33/33: $5 TP +$0.35 net at fee 0.05 vs +$0.40 at fee 0; $5 stop −$0.20 net at the −3% line; sub-fee gross gain judges as a loss in counters + daily ledger; 1¢ probe and $0.10 fallback probe closes untouched with the fee on; suspect close pays no fee and quarantines exactly as before; rider twin-run difference is exactly $0.05 (paid once); corpse identity (pnl − (pnl + stake) = −stake) holds on real engine closes, win and stop; settings plumbing (defaults carry 0.05 / 0 / 5; a pre-fee stored book loads fee 0 with stored reserve 20 / live size 2 intact; a defaults-born book loads all three; the fee is patchable); the paper.ts reserve gate buys on $15 cash at reserve 0 and refuses at 20. `test-probeauto.mjs` extended: the default reserve reads 0, a probe enters on $10 cash (below the old $20 floor), and the holdings cap still blocks a second entry at reserve 0. Expectation updates forced by the new defaults (each a defaults-born harness book now netting the fee / live size, NOT regressions): test-probeauto $5 TP +$0.40 → +$0.35; test-probe $5 TP flat win +$0.40 → +$0.35; test-riderbank hard-bank +$10.20 → +$10.15; test-recheck $5 win +$0.40 → +$0.35; test-live (c)/(d) $2 size → $5 (cost $5, qty 4545.45, proceeds $5.91, pnl +$0.91). Green after updates: tick, intent, stops 21/21, probe, probeauto, ripper, screen, riderbank, bigmark, live 61/61, ripprobe 16/16, fee 33/33, sweepmanual 7/7, autosweep-old 57/57, watchdog, expunge-auto, feed-fix. Known pre-existing failures, proven identical against the pre-change build and NOT chased: test-recheck + test-evm2 (one stale $0.10-probe expectation each), test-autosweep (new variant, 3 fails) and test-evm (8 fails) — both fail byte-identically on the pre-fee build; test-exitverify remains the known stale harness, untouched.
- **Live verification (2026-12-25 ~2:13–2:15 PM PT, after build.mjs → deploy.py):** /health ok:true, tick current, probeAuto ON, no error. /book settings: stopLossPct 3, **newListingMinCashReserveUsd 20 (unchanged)**, **liveTestBuyUsd 2 (unchanged)**, **tradeFeeUsd 0 (grandfathered)**, mode paper. Post-deploy $5 closes book clean with NO fee: GRINCHMAS stop_loss −$0.15 (2:14 PM PT), TPs +$0.40. Realized $512.24 (pre-deploy $512.39 — ordinary trading drift), corpses 25 / $90.43 stakes, 6 open. /livebook: armed:false, armFlag:false, mode:"paper", 0 positions / 0 trades.

## 2026-12-25 ~2:27 PM PT — Ethereum REMOVED from paper entries (Matt's word)
- Matt: "if we aren't able to use the ETH chain in a real live flip go ahead and remove it in our paper / simulation." The condition is true and was confirmed to Matt first: the live lane is Solana-only (Jupiter module + Solana wallet — no EVM live trading code exists), and Ethereum mainnet gas ($1–$10+/swap) makes $5-size trading uneconomic. So eth comes out of the PAPER book's entries, effective immediately. **Base (8453), BNB (56) and Robinhood (4663) are untouched** — Matt named the ETH chain only. No reset; the book kept trading through the change.
- **Design — entry chains split from held-quote chains (runner `worker.ts`, backup `worker-pre-noeth.ts`):** `EVM_CHAINS` and `evmChainOf` are UNCHANGED — they drive Paraswap quoting for entries AND exits, so deleting `eth` there would have orphaned held positions. Instead a new gate sits beside `isMeasuredCoinId`: **`isEntryCoinId(coinId)` = measured AND NOT `eth:`-prefixed**. `isMeasuredCoinId` keeps its old meaning everywhere it judges HELD coins (exit watchdog candidacy, shadow/exit-verification quoting), so held eth positions keep full coverage.
- **Entry paths gated on `isEntryCoinId`:** (1) `refreshPicks` candidate loop — eth listings never reach the route test, so /picks carries zero eth rows; (2) `probeAutoEntries` picks filter; (3) `ladderRecheckEntries` candidate filter (a ladder-known eth coin can never re-enter); (4) `ripProbeEntries` candidate filter. **Manual buy intent:** an `eth:` listing id is refused outright (400, "Ethereum chain removed from entries — no new eth buys (held eth positions can still be sold)"). The legacy standard lane needed nothing: `screenListings` only ever screens Solana and `autoBuyNewListings` is chain-gated by settings (and off). The site feed (/api/new) is display-only and unchanged — the picks filter dropping eth rows is sufficient. `run-picks` is the legacy daily strategy on market-feed majors (a different coin universe, and a standing never-fire path) — untouched.
- **Exits preserved, by construction and by proof:** held eth positions keep their marks (loadSnapshot quotes every held coin), TP/stop/rider management, the exit watchdog (its candidacy still reads `isMeasuredCoinId`), big-mark lane, cash-out quoting and the manual sell intent — the sell path was never gated.
- **Harnesses:** NEW `test-noeth.mjs` — **14/14**: a fresh eth listing with a HEALTHY Paraswap route both ways never reaches /picks, is never entered by probeAuto, and its manual buy intent is refused with the removal error; a Base control in the same feed still picks, passes and enters; a seeded HELD eth position sells through the manual sell intent and its close earns a healthy Paraswap sell quote (flipReal NOT false — exit verification still sees eth); a second held eth position is marked from the quotes feed and closes on its take-profit line. `test-evm2.mjs` expectations updated (each noted in place): "picks computed with all three EVM coins" → Base + Robinhood only; "Ethereum trap: no exit route" → "Ethereum listing excluded from picks entirely" (the eth coin is now excluded upstream of the route test). Suite green: tick, intent, stops 21/21, probe, probeauto, ripper, screen, riderbank, bigmark, live, ripprobe, fee, noeth 14/14. test-recheck and test-evm2 each still show exactly ONE failure — the known stale $0.10-probe-step expectation (actual $0.01), proven pre-existing: recheck's failure is byte-identical against the pre-change build, and evm2's updated eth checks FAIL against the pre-change build (old code still lists the trap) while passing on the new one. test-exitverify untouched (stale).
- **Live verification (2026-12-25 ~2:30–2:40 PM PT, after build.mjs → deploy.py):** /health ok:true, tick current, probeAuto ON. The picks compute at 22:30:30Z still carried one eth row (FLOKIMAS) — that tick ran the pre-deploy bundle during propagation, and the last eth entry on record (FLOKIMAS, opened 22:30:21Z, probe-auto) came from that same old-code tick. The next compute (22:36:25Z, new code) carries **zero eth rows** (5 Solana rows). Events from 22:31Z onward: 10 buys, ALL Solana, **zero eth buys**, entries continuing normally. All five held eth positions (ASTERMAS, RIZOMAS, PEPIUS, GRINCHMAS, FLOKIMAS — all $5) remain open with live marks moving (values $4.91–$5.92 at the 22:36Z read) and eth quote records flowing in /quotes — they will wind down through the normal TP/stop/rider/watchdog paths. Realized $511.04, equity $614.73 at that read — continuous with the pre-change book.

## 2026-12-25 ~3:11 PM PT — EVM LIVE lane wired for Base / BNB / Robinhood — ships DISARMED (Matt's word)
- Matt believed a live lane already existed for BNB / Robinhood / Base; it did not — the live lane restored 2026-12-24 is Solana-only (Jupiter swaps signed by the Solana WALLET_KEY), and the EVM chains existed only as Paraswap paper quotes. His instruction: wire the EVM live lane in. **Built and shipped DISARMED** — arming, key provisioning and funding remain Matt's separate future steps; nothing was armed, funded, signed or swapped live.
- **Per-chain support, verified live BEFORE wiring (2026-12-25):** Paraswap /prices AND /transactions (the build endpoint — prices alone are not enough) probed from this VM with a dummy address: **Base (8453)** native→USDC route + build OK (router 0x6a000f…1068, gasPrice served, no gas field → the lane estimates gas itself); **BSC (56)** native→USDC route + build OK; **Robinhood (4663)** — the suspect — native→USDG route + build OK (Paraswap serves the chain; token list of 27 incl. WETH and USDG). Sell direction (USDC→native on Base) also builds; the route's `tokenTransferProxy` is the ERC-20 spender. Public RPCs answered eth_chainId correctly: Base https://base-rpc.publicnode.com (0x2105; fallback https://mainnet.base.org), BSC https://bsc-rpc.publicnode.com (0x38; fallback https://bsc-dataseed.binance.org), Robinhood https://rpc.mainnet.chain.robinhood.com (0x1237). **All three chains wired; none left paper-only.** Ethereum mainnet stays OUT of live (removed from paper entries today for gas; not added).
- **Execution (runner `worker.ts`, backup `worker-pre-liveevm.ts`):** price route (full priceRoute kept) → POST /transactions/{chainId}?ignoreChecks=true → ERC-20 approval when the source is a token (allowance read via eth_call against the route's tokenTransferProxy; an approve tx is signed + confirmed first when short — buys are native-src and never need it) → gas (Paraswap gasPrice when served, else eth_gasPrice; limit = eth_estimateGas + 25% buffer) → sign → eth_sendRawTransaction → poll eth_getTransactionReceipt (15 × 1s, status 0x1 required).
- **Signing, hand-rolled** (the worker bundles no signing library — same posture as the Solana lane's hand-rolled Ed25519): pure BigInt keccak-256, secp256k1 point math, RFC6979 deterministic nonces (HMAC-SHA256 via WebCrypto), low-s enforcement, RLP encoding, legacy EIP-155 transactions (v = chainId×2 + 35 + recid). Proven by a known-answer vector in the harness: private key 0x00…01 derives 0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf.
- **Discipline mirrors the Solana lane exactly:** liveTick mirrors the same paper buy/sell events through the same shadow-quote gate (status ok, round-trip ≤ 25%); positions/trades live in the SAME livebook doc, tagged `chain` ("solana" | "base" | "bsc" | "robinhood"; pre-EVM rows read as solana); **LIVE_MAX_POSITIONS = 3 counts ALL chains combined** and **LIVE_DAILY_LOSS_FLOOR_USD = −$10 is the combined daily floor**; size is settings.liveTestBuyUsd read as-is (the live book still stores $2; the $5 default lands at the next reset — untouched). EVM sells swap the full token amount back to native and book proceeds from the route's destAmount/destUSD; a failed sell leaves the position stuck for the next tick's reconcile, exactly like Solana.
- **Key:** NEW env secret **EVM_WALLET_KEY** (32-byte EVM private key: 0x/bare hex or JSON byte array). Matt adds it himself in Cloudflare, exactly as he added WALLET_KEY. Absence = not ready: /livebook reports **evmReady:false**, evmWallet:null, and no EVM live action is possible. The key is never stored in D1, never logged, never returned — only the derived (EIP-55) address is exposed. deploy.py gives EVM_WALLET_KEY the same preservation treatment as WALLET_KEY (a local hidden_files/evm-wallet-key.txt, if one ever exists, is re-uploaded; otherwise the binding is omitted and the remote secret survives — probe-proven 2026-12-19).
- **Arming:** the same three gates, with the EVM key as gate 2 — mode "live" AND EVM_WALLET_KEY present/parsing AND the server-side arm flag (the same key-gated live-arm intent). /livebook additionally reports evmArmed and per-chain {stable, stableAddress, native balance, sweepableUsd, totalSweptUsd}. The site toggle still only switches mode; a book reset still clears the arm flag. **Shipped disarmed and verified so (below).**
- **Profit sweep, per chain:** sweep-usdc intent with `chain: "base" | "bsc" | "robinhood"` routes to that chain's EVM sweep (absent/"solana" keeps the original Solana sweep); liveTick's automatic take-profit sweep now also attempts each EVM chain. Accounting is per-lane: a chain's sweepable = its own trades' P&L − its own sweeps (the Solana aggregates were refactored to the same per-lane helpers with chain "solana", so EVM profit can never inflate the Solana sweep or vice versa — harness-proven). Sweeps convert realized profit only, never principal, and always leave ~$0.75 of native token back for gas. **Stables verified from the Paraswap token lists:** Base USDC 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 (6dp); BSC USDC 0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d (18dp); **Robinhood has NO USDC in Paraswap's list — its main listed stable is USDG 0x5fc5360d0400a0fd4f2af552add042d716f1d168 (6dp), so Robinhood profit sweeps to USDG.** No token address was guessed.
- **Harnesses:** NEW `test-live-evm.mjs` — **all checks passed**: (a) no key → evmReady:false and zero Paraswap builds / RPC sends even with mode live + flag set; (b) the 0x…01 known-answer address + Base balance surface; (i) key + live mode with the arm flag OFF → nothing trades; (c) armed Base buy — one build, one Base broadcast, the raw tx RLP-decodes to chainId 8453 / router / route value, low-s signature, position chain "base" at the $5 harness test size; (d) Base sell — approve tx first (allowance mock 0), then the swap, trade booked chain "base" with native proceeds; (e) the combined 3-position cap blocks an EVM buy (seeded with 3 Solana positions); (f) Robinhood buy signs for chainId 4663 on its own RPC; (g) BSC buy signs for chainId 56; (h) EVM sweep — refused while disarmed, armed sweeps a Base trade's $12 profit to USDC on Base and leaves the Solana lane's sweepable/totals at 0. Regression suite green: test-live (61/61 incl. the Solana sweep scenarios on the refactored per-lane aggregates), tick, intent, stops 21/21, probe, probeauto, ripper, screen, riderbank, bigmark, feed-fix, expunge-auto, sweepmanual 7/7, autosweep-old 57/57, watchdog-old, ripprobe, fee, noeth. Known pre-existing failures unchanged: test-recheck + test-evm2 (one stale $0.10-probe expectation each), test-autosweep-new (3), test-evm (8), test-exitverify (stale). NEW note: test-shadow now also fails — proven byte-identical against the pre-change build; it went stale with the ETH-removal build (its scenario manual-buys an eth listing, which the noeth gate refuses 400 by design) — not a regression from this build and not chased.
- **Live verification (2026-12-25 ~3:18–3:20 PM PT, after build.mjs → deploy.py):** /health ok:true, tick current, probeAuto ON, 10 open, cash moving between reads. /livebook: **armed:false, armFlag:false, mode:"paper"**, Solana wallet unchanged (Cz3d6dEkh1dXg3zcrv9zw3tGCurJ7NWuimmCMDoEmkGP), **evmReady:false, evmWallet:null, evmArmed:false**, evmChains listing Base/USDC, BSC/USDC, Robinhood/USDG with zero sweepable, **0 live positions / 0 trades / 0 attempts / 0 sweeps**. Paper book unaffected: realized $508.82, equity $615.46, settings mode paper, liveTestBuyUsd still $2; fresh paper buys/sells booked minutes after the deploy (JESUS, GOAT, CHECKINCAT).
- **To make it usable later (Matt's steps, none done):** (1) add the EVM_WALLET_KEY secret in Cloudflare (Workers → daydip-runner → Settings → Variables and Secrets) — a 32-byte EVM private key, hex; (2) fund the derived address (it appears as evmWallet in /livebook once the key parses) with gas + capital on EACH chain he wants live — ETH on Base, BNB on BSC, ETH on Robinhood; (3) the existing arm sequence then applies unchanged: site toggle to Live Test (mode), the live-arm intent (arm flag), and his final go. Until all of that, the EVM lane is inert.

## 2026-12-25 ~5:30 PM PT — QUOTE-MOMENTUM probe lane LIVE (Matt's word)
- Origin: CI (Christmas Inu) passed the manual screen watch (gap −7.9% at 5:17 PM) but the runner's picks screen flagged it TRAP one minute later (gap −51.8%, "fake feed price") — the two screens sampled a 5-minute-old +433% coin a minute apart and the feed price swung between them. Matt asked how a move like that could be taken advantage of SAFELY and picked the build: "Build the quote-momentum probe lane — 1¢ probes on real-quote rips, $5 step stays gated."
- **Design (runner `worker.ts`, backup `worker-pre-quotemomentum.ts`):** the mirror image of the rip-probe lane. Rip-probe catches gap ≥ +50% (feed lags BELOW the real quote); quote-momentum handles gap ≤ −50% (feed runs far ABOVE the real quote — the standard screen's fake-feed-price refusal). For FRESH-lane coins (age ≤ 2h, liquidity ≥ $2K, entry chains via `isEntryCoinId`, not held, NO ladder record) the lane screens at the probe size with the gap refusal suspended — new `opts.ignoreGapRefusal` on `screenPickCandidateDetail` / `screenPickCandidateEvmDetail`, which still measures route-both-ways + round-trip ≤ 25% and returns the measured gap. A coin that fails ONLY on the gap earns a **baseline sample**: its real quote-implied price (feed × (1 + gap)) stored in the new D1 doc `quotemomentum` (served at **GET /quotemomentum**). On a later tick (≥ ~55s on, inside a 10-min window, measured at the sample's own size for like-for-like impact) a second screen compares: **real implied price up ≥ +30% vs baseline → the $0.01 probe fires** through the standard machinery (same $0.10 thin-pool no-route fallback on the FIRST sample only, cash-reserve + holdings gates, ladder step-0), stamped source **"quote-momentum"**. The second sample is NOT re-gated on the gap — a recovering gap means the feed is catching up with a real rip (harness case (b): gap −54.5% → −36% still buys). A flat window expires as "not_rising" and cools the coin 10 min; normal/positive-gap coins are "not_qm" (picks/rip business); no-route and round-trip failures drop the sample. Caps: 4 screens / 2 buys per tick; runs after ripProbeEntries, only while probeAuto is ON; book reset clears the doc. Source plumbing: "quote-momentum" added to PositionSource (src/types.ts), the positionSource keep-set, paper.ts's source checks, worker isListingHeld, and the scorecard lane label "Quote-momentum probe".
- **The $5 step stays gated, by construction:** a quote-momentum probe win advances the ladder step, but the $5 entry itself still comes only through probeAutoEntries (picks rows with pass === true — gap gate ON) or ladderRecheckEntries (full `screenPickCandidate`, gap gate ON). Real size never rides a fake chart; only the 1¢ probe does, and its exit is judged by real quotes (exit-verify), so a fake chart cannot fake the probe's outcome. Entry is stamped at the feed price like every lane (named trait).
- **Harnesses:** NEW `test-quotemomentum.mjs` — **18/18**: probeAuto OFF → fully inert; gap −54.5% coin sampled on first look with NO buy; real quote +40% → probe bought at $0.01, source quote-momentum, bought eval carries rise +40.0%, sample consumed; flat fake-chart coin goes sampling → watching → not_rising across the window and is never bought; 0%-gap coin is not_qm and never sampled; no-route coin is no_route and never sampled. Regression green: ripprobe, probeauto, probe, screen, noeth, fee 33/33, live 61/61, live-evm, tick, intent, stops 21/21, riderbank, bigmark. test-recheck still shows exactly ONE failure — the known stale $0.10-probe expectation, proven byte-identical against the pre-change build (worker-pre-quotemomentum.ts), not a regression.
- **Live verification (2026-12-25 ~5:32 PM PT, after build.mjs → deploy.py):** GET /quotemomentum → {samples:{}, evals:[], summary:{count:0, bought:0, sampling:0}}. /health ok:true, tick current, probeAuto ON. /livebook unchanged: armed:false, mode:"paper", evmReady:false. Paper book unaffected: realized $516.53, 6 open. First quote-momentum probe will appear as a $0.01 position stamped quote-momentum with a "bought" eval at /quotemomentum.
- **CI postscript:** the picks screen's trap call was verified right — CI's real quote at 5:27 PM PT was $0.00000439, −65.8% under the 5:17 PM feed print and falling (−30% in 5 min on DexScreener); CI dropped off the picks board entirely. Under the new lane CI still would NOT have been probed: its real price never rose +30% between samples — it fell. The lane catches real rips hiding under fake charts, not falling knives with pretty charts.

## 2026-12-25 ~7:52 PM PT — Quote-momentum probe lane REVERTED (Matt's word)

Matt: "Revert last change back" → confirmed the quote-momentum probe lane (push170, built ~5:32 PM PT the same day). The lane was restored out completely: runner worker.ts back to the pre-QM backup (worker-pre-quotemomentum.ts; the QM version is kept as worker-post-qm.ts), and src/types.ts, src/paper.ts, src/positionSource.ts, src/scorecard.ts back to their *-pre-qm.ts backups (QM versions kept as *-post-qm.ts). The lane never bought anything in its ~2 hours live (0 positions, 0 closes — it only sampled: last samples GIVE and ME99), so nothing in the book needed unwinding. The quotemomentum D1 doc is orphaned and unread; the next book reset clears it. Verified live after redeploy: GET /quotemomentum 404, /ripprobe 200 (rip-probe lane untouched), /health ok with probeAuto ON, /livebook disarmed / mode paper, picks eth-free, book intact. Harnesses on the reverted bundle: ripprobe, probeauto, fee 33/33, noeth, stops, live, screen, live-evm all pass. The two-screens lesson stands as knowledge (the manual watch and the picks screen can disagree on a minutes-old coin); the lane built on it is gone at Matt's word.

## 2026-12-25 8:39 PM PT — Ladder top step raised $5 → $10 (Matt's word)

Matt: "Raise cash amount to buy to $10 again." Changes: runner `LADDER_STEPS_USD` [0.01, 5] → [0.01, 10]; src/paper.ts `LADDER_TOP_STEP_USD` 5 → 10. **Grandfathering:** `isProbeStep` now keys probe-ness to a sub-$1 step (`PROBE_MAX_STEP_USD = 1` — the 1¢ step and its 10¢ fallback) instead of "under the current top step", so positions opened at the old $5 top step keep their rider conversion, 2-tick exit confirmation, and fee class after the raise; only their size is legacy. New top-step math: flat TP +8% = +$0.80, stop −3% = −$0.30, fee sim (from reset) still $0.05 per top-step round trip. Harnesses: test-probe / test-probeauto expectations updated $5 → $10 (TP net +$0.35 → +$0.75 under the fee sim) — both pass; fee, stops, ripprobe, screen, tick, intent, riderbank, bigmark, live, live-evm, noeth all pass. Save system (same day): pre-change save 2026-12-25-2037-pre-topstep-10 taken before the edit; post-change save follows verification. First $10 position appears when the next probe win or ladder recheck steps a coin up; the five held $5 positions cycle out at their own lines.

## 2026-12-25 ~9:26 PM PT — $10 step reverted to $5 + 3 corpse flips forgiven (Matt's word)

Matt: "Revert back the last 3 corpse exits and go back to $5 entries for right now" (confirmed via options card). Two changes in one pass:
(1) **Top step back to $5:** runner LADDER_STEPS_USD [0.01, 10] → [0.01, 5]; src/paper.ts restored to the pre-raise version (LADDER_TOP_STEP_USD 5, isProbeStep = under the top step). Held $10 positions (HELP, TAPP) stay top-class under the restored definition and exit normally; new step-ups are $5 (flat TP +$0.40, stop −$0.15).
(2) **Forgiven-flip override (new):** the exitverify doc gains a `forgiven` map. `exitFailedTradeIds` and the /book read path both subtract forgiven ids, and the tick's flip persist uses the same function, so a forgiven close counts as booked again permanently — the quote evidence still on file cannot re-flip it. New key-gated intent `exitverify-forgive {tradeIds}` writes the map (keeping each trade's figures + forgive time), deletes the ids from `flipped`, and repairs the ladder record (ban lifted; step = top on a win, probe on a loss). Book reset now clears `forgiven` with `flipped`. Harness test-unflip.mjs 13/13 (incl. forgiveness sticking against live evidence); full suite green.
**Fired live** for the last three flips of the $10 window — ZECARD (stop −$0.30, deducted $9.70), 7ZKORE (Matt's manual rider sell +$2.29, deducted $12.29), SOLC (rider bank +$3.84, deducted $13.84). Verified after a full tick: realized $495.48 → $531.31 (+$35.83 exactly), corpses 35 → 32, stakes −$30.00, all three trades flipReal-clear. A fourth flip that landed after Matt's ask — FLYTRADER, a $0.01 probe corpse (deducted $0.01) — was left standing for his word. Winners ledger patched by hand for the three coins (corpse flags cleared, booked judging restored, SOLC/7ZKORE rider banks restored; 7ZKORE now reads 3W–0L +$4.06) and the md regenerated. Saves: 2026-12-25-2118-pre-unflip-and-5 → post-change save.

## 2026-12-26 ~9:31 AM PT — Daily tab baseline row for Dec 23–24 sweeps (Matt's word)

Matt noticed the sweep total ($619.96) vs the Daily tab's swept total (~$190) and asked what days were missed, then: "can we add that in to the daily total there say pre reset or something." Answer first: nothing missing after Dec 25 — the gap is entirely Dec 23–24, before daily recording existed. $323.93 was swept Dec 23 evening–Dec 24 up to the daily-clear (never recorded per-day), and $101.20 more on Dec 24 evening after the clear (recorded in the runner's dailySwept map under 2026-12-24 but hidden by the tab's Dec 25 epoch). Dec 25 $125.54 + Dec 26 $69.29 = $194.83 shown; $323.93 + $101.20 + $125.54 + $69.29 = $619.96 to the cent.
**Change (site only, public/app.js renderDaily):** a baseline row is computed live as paperUsdc.totalSwept − (sum of the recorded days' sweptUsd). When > $0.004 it renders as a swept-only row labeled "Dec 23–24 · before daily recording" ("💵 USDC swept $X" main line; meta: "Daily recording started Dec 25 — only the swept total survives for these days.") and the amount is folded into the totals row's swept figure, so the tab reconciles with the sweep strip exactly. Self-adjusting: at a book reset totalSwept zeroes, the difference vanishes, and the row disappears on its own. No runner change, no stored data touched. Saves: 2026-12-26-0931-pre-daily-baseline-row → post-change save after live verification.

## 2026-12-26 ~3:03 PM PT — Winners ledger noted app-side as the future intelligence-engine foundation (Matt's word)

Matt, on the winners ledger being record-keeping only: "that is fine as long as it is noted app side [so we] eventually can implement an intelligence engine around it." Noted in both app-side places:

1. **This config (here):** the winners ledger (per-coinId record — closes, W–L under the rider-loss rule, net P&L, rider banks, best peak, stop-outs, corpse flags; machine copy `winners-ledger.json`, human copy `files/winners-ledger.md`, folded every 30 min by `daydip-winners-ledger`) is **deliberately maintained as the data foundation for a future intelligence engine**. When Matt calls for it, picks and ladder decisions can be built on this record to lean on proven winners and avoid repeat losers and corpse-prone coins. **Until then it stays record-keeping only — no pick filter, ladder rule, or runner behavior reads it.**
2. **The ledger doc itself:** the fold script's generated intro now carries the same note, so every regeneration of `winners-ledger.md` states the purpose (fold script backed up as `winners_ledger_fold-pre-intel-note.py`; fold re-run clean 2026-12-26 ~3:05 PM PT, note verified in the regenerated doc).

No trading rule changed. The engine itself is NOT built and NOT ordered — this entry is the standing note Matt asked for.

## 2026-12-26 ~4:45 PM PT — Daily tab: swept is the only money number on a day row (Matt's word)

Matt, after reading today's realized ($95.12) as the sweep tally: "the sweep pot should be the only number — realized shouldn't be there." Confirmed on the options card: **remove the realized line from each day row** (the win/loss $ split was offered as a further cut and NOT taken). **Change (site only, public/app.js renderDaily):** the `daily-real` span no longer renders — a day row's main line is now just the W–L record, and the meta line carries "💵 USDC swept $X · ☠️ corpses · closes" as before. The totals row goes through the same renderer, so its realized figure is gone too; its swept total (incl. the Dec 23–24 baseline fold) is unchanged. Display only — no runner data, no daily recording, no other tab touched. Saves: 2026-12-26-1645-pre-daily-swept-only → post-change save after live verification.

**Correction minutes later (Matt, ~4:51 PM PT):** "put the USDC swept amount back in green color — the total amount $95.92 — I just didn't want the other line there." The swept amount belongs in the **green main-line slot** the realized figure used to occupy, not down in the muted meta line. Final design: day-row main line = "746W – 634L · **$95.92**" (swept, green via the same daily-real/tone styling); meta line = "☠️ corpses · closes" only. Totals row follows the same renderer (total swept in green, incl. the baseline fold). The baseline swept-only row is unchanged.

## 2026-12-26 ~5:05 PM PT — Top-step stop test: −3% → −2% (−$0.10 per stop) (Matt's word)

Matt asked if the −$0.15 stop could be reduced; Everest laid out the math (best case ~$5/day saved; stop tracker: only 16 of 152 finalized stops ever recovered to the TP line, 111 fell hard; corpse deductions today $81.59 vs $16.28 total losses) and recommended keeping −3% — **Matt tapped "Test −2% stops" anyway, his call.** Wired exactly like the −3% test: `DEFAULT_SETTINGS.stopLossPct` 3 → 2 (src/defaults.ts; backup defaults-pre-stop2.ts) AND the live book setting patched 3 → 2 via the settings intent (verified read-back: stopLossPct 2; TP 8, fee 0, reserve 20, live size 2 all untouched). Probe stop unchanged (PROBE_STOP_LOSS_PCT = 4, separate constant). Positions already open keep the stop line they were born with; new $5 entries stop at −2%. Harnesses updated and green: test-stops (track exit ×0.98; six-stop cash $99.90 → $100.20), test-fee (section C now −$0.15 net = −$0.10 stop − $0.05 fee; live-book fixture stop 3 → 2), test-probe, test-probeauto, test-tick, test-screen, test-riderbank. **Reset note:** the staged reset patch now carries stopLossPct 2 (the test value), replacing 3, so the test survives the reset unless Matt says otherwise. Judge the test on the Daily rows: stop $/day saved vs rider conversions lost to the tighter band.

## 2026-12-26 ~9:05 PM PT — Per-sale sweep (Matt's word, LIVE)

Matt, watching a +$5.40 rider bank (the $1 token, hard-banked at peak +108%) land with no sweep movement: "if it sells there should be a sweep." The old rule topped the pot up to cumulative realized, so after corpse flips dragged realized below the pot ($655.17 vs $662.09 at the time), profit sales visibly swept nothing until the hole refilled. Offered both designs; **Matt tapped "Change it — sweep every profit sale on the spot."**

- **Runner change (`autoSweepTakeProfits` in worker.ts; backup `worker-pre-persale-sweep.ts`):** the realized-minus-swept cap is gone. Each eligible close — counted take_profit or manual sell in profit, not suspect, not exit-failed, not already processed — sweeps its **full pnlUsd immediately**. Eligibility, closedAt order, `autoSweptTradeIds` recording, no-clawback, and the dailySwept bump are unchanged. The pot can now sit **above** Total Profit by the corpse overhang (flipped closes whose profit already swept stay swept); both numbers stay honest because the site shows them side by side.
- **Harnesses:** scenario (e) in test-autosweep.mjs + test-autosweep-old.mjs updated from "netted $0.40" to the full $0.80 per-sale expectation (backups `test-autosweep-pre-persale.mjs`, `test-autosweep-old-pre-persale.mjs`). Green: sweepmanual 7/7, autosweep-old 57/57, autosweep 17 passed with only the 3 pre-existing flipVerified failures (proven identical on the pre-change build), plus the full regression suite (tick + intent exit 0; stops, probe, probeauto, ripper, screen, riderbank, bigmark, feed-fix, expunge-auto, ripprobe, fee, noeth, live, live-evm, unflip all pass).
- **Verified live:** deployed ~9:05 PM PT. At 9:08 PM PT a DATACAT take-profit swept **+$0.40 on the spot** (totalSwept $662.09 → $662.49, today $111.42 → $111.82) while realized ($655.64) sat $6.85 BELOW the pot — impossible under the old rule. Sweeps kept flowing (pot $664.22 by the 9:08 PM post-save). Saves: 2026-12-26-2103-pre-persale-sweep → 2026-12-26-2108-post-persale-sweep.
- **Same-window note:** Matt's 9:07 PM PT manual DATACAT sell (+$0.98 on the site) flipped on exit verification (flipReal false) — it does not count and did not sweep; corpses 60 → 61. Per-sale sweep does not change flip judging.

## 2026-12-26 ~9:17 PM PT — Record tile: wins/losses removed, Total Profit = whole book (Matt's word)

Matt screenshotted the tile ("61W – 52L · TOTAL PROFIT +$11.58") and asked what it meant and what time span it covered. Diagnosis: the tile re-summed `state.trades`, which is capped at 500 closes — a rolling window (at the screenshot: Dec 26 3:38 PM → 9:15 PM PT, ~5.5 hours), NOT the book (lifetime 809W–690L, realized +$653) and NOT the calendar day. The same capped-window defect class fixed runner-side on Dec 24; this site tile still derived from the list. Matt tapped "Fix the tile — show the whole book record", then refined it in the next breath: **"get rid of the wins and losses."**

- **index.html:** the Record kicker + `tile-record` stat are removed from the tile article; only Total Profit + the day-start line remain.
- **app.js:** the W–L computation block is deleted; Total Profit now reads the view's official cumulative `realizedPnl` directly (the runner's permanent counter — counted P&L minus corpse deductions over the book's whole life), never re-summed from the capped trade list. The corpses tile computation below it is untouched (still guarded, element absent).
- **Verified live:** push180 byte-identical on the live domain; live /book realized at verification +$653.55, which is what the tile now shows (moving with the book). Backups: `app-pre-recordfix.js`, `index-pre-recordfix.html`. Saves: 2026-12-26-2117-pre-record-tile-fix → post save after verification.

## 2026-12-26 ~9:23 PM PT — Riders P&L flat-line label spelled out (Matt's word)

Matt screenshotted the Riders P&L tile ("+$38.54 · 25 riders · vs +$10.00 at the flat +8% line") and said the flatline should be $5, not $10. Verified live first: all 25 riders in the count were $5 trades, so the flat line was already $5-based — 25 × $0.40 = $10.00 total; the bare total just read as a $10 size. Matt tapped "Relabel it — show $0.40 per rider on $5."

- **app.js only:** the riders-meta line now renders "**25 riders · flat line +$0.40 each on $5.00 · +$10.00 total**". Both new figures derive from `rideLane.flatLineUsd` (per-rider = flat ÷ count; basis = flat ÷ (8% × count)), so the label stays honest if trade sizes ever mix — they become the average rider's numbers. No runner change; the underlying math (cost × 8% per rider close) is untouched.
- **Noted to Matt, NOT changed:** this tile's rideLane summary is still computed over the capped 500-close window (25 riders = the window's count, not the book's life). A lifetime version needs new cumulative rider counters on the runner — offered, awaiting his word.
- **Verified live:** push181 byte-identical; the rendered string was reproduced in node against the live rideLane figures before shipping. Backup: `app-pre-flatlabel.js`. Saves: 2026-12-26-2123-pre-riders-flat-label → post save after verification.

## 2026-12-26 ~9:58 PM PT — Potential tile: swept side floored at $0 (Matt's word)

Matt screenshotted the FIEND suspect print (+$133,717.95 — quarantined, not counted, no sweep; verified against /book) and then the POTENTIAL tile at −$27.29 and asked what it meant, then: "is there a way to zero it out if its swept?" The tile was (realized − totalSwept) + open unrealized; under the per-sale sweep (same evening), closes that flip to corpses after their profit already swept leave realized below the pot ($660.56 vs $687.83 = −$27.27, plus open −$0.02), so the tile read as a loss that is really profit already sitting in the pot. **Matt tapped "Zero it — floor the swept side at $0."**

- **app.js only:** the Potential tile now computes `Math.max(0, shownRealized) + state.unrealizedPnl` — swept profit counts as settled at zero, never negative; the tile moves only with unswept profit and open positions. The split line above it is unchanged (still shows the raw realized-net-of-sweep figure). Rendered math reproduced in node against live figures before shipping: old −27.29 → new −0.02.
- **Verified live:** push182 byte-identical on the live domain. Backup: `app-pre-potentialfloor.js`. Saves: 2026-12-26-2158-pre-potential-floor → post save after verification.

## 2026-12-26 ~10:01 PM PT — Total P&L tile: same swept-side floor (Matt's word)

Minutes after the Potential tile fix (push182), Matt screenshotted the TOTAL P&L tile ("▼ −$22.16 (−22.16%) · Realized −$22.20 · open +$0.04") — the same per-sale-sweep overhang in the headline tile and its split line — and said "fix this as well."

- **app.js only:** `shownRealized` (realized − sweptShown) is now computed once, above both tiles, and **floored at zero in paper mode**; the headline Total P&L renders `shownRealized + unrealizedPnl` and the split line uses the same floored figure, so headline, split line, and Potential tile all agree. **Live mode is untouched** (sweptShown is 0 there; the tile keeps the official fig.totalPnl, so a real live loss would still show). `simAdjustedFigures` itself is NOT changed — the Cash and Equity (after-sweep) tiles keep their exact figures; only the P&L presentation floors. The Potential tile now inherits the floor from shownRealized instead of applying its own.
- **Verified:** node syntax check passes; rendered math reproduced against live figures (realized $665.63, swept $693.00): split Realized −$27.37 → $0.00, headline −$21.81 → +$5.56 (the open positions' unrealized). push183 byte-identical on the live domain. Backup: `app-pre-totalpnlfix.js`. Saves: 2026-12-26-2201-pre-totalpnl-floor → post save after verification.

## 2026-12-26 ~10:38 PM PT — Reset package addition: entry-screen logging (Matt's word, STAGED — ships with the reset)

The corpse-pattern analysis (run at Matt's word 2026-12-26 ~10:33 PM PT; full report `~/workspace/goals/daydip-paper-trading-site/hidden_files/corpse-analysis-2026-12-26.md`) found that **no recorded entry trait separates the 66 corpses from the winners** — and that the entry-screen traits (liquidity at entry, coin age, round-trip cost %, buy gap %) are **not persisted on any trade or position record**, so that part of the question is unanswerable from this book. Matt tapped "Add entry-screen logging to the reset."

- **The build (logging only, NO behavior change):** every position opened — probe-auto, rip-probe, ladder recheck, and manual buy lanes alike — stamps an `entryScreen` record from its entry screen result: `{liquidityUsd, ageHours, roundTripPct, buyGapPct, change24hPct, screenedAt}`. The record rides on the position and is **copied onto the trade at close**, so the winners-ledger fold can pick it up per coin and the next corpse analysis can compare entry traits directly. Where a lane has no screen result (manual buys are screened at the buy intent — use that result), stamp what exists and null the rest; never fabricate a field.
- **Ships inside the reset sequence, in this order:** build + harness → deploy → verify a freshly opened position carries `entryScreen` → reset intent → the staged settings patch (`tradeFeeUsd 0.05, newListingMinCashReserveUsd 0, liveTestBuyUsd 5, stopLossPct 2, newListingAutoBuy false, probeAuto true`) → verify zeroed state + settings read-back → post-reset save. Purpose: the clean 3–5 day stretch generates the entry-trait data a future intelligence engine would need; the engine itself is NOT built and NOT ordered.
- **Analysis headline (for the record):** 99.9% of corpse stakes are $5 stakes ($215.00 of $215.24 ledger-wide); 24 of 45 trade-identified corpses showed green first (closes peaking ≥+50% flipped at 12–16% vs 0.84% never-green); 72% of corpse coins had a counted win on that coin before the fatal entry; chain/hour/hold-time/lane do not separate. 21 of 66 corpses have no surviving trade-level record (mostly Dec 24).

## 2026-12-27 ~7:08 AM PT — Standing $20 cash floor: pull back from the USDC pot (Matt's word, LIVE)

Matt asked where all his cash went (site Cash tile $0.00) and then set the rule: **"I got to always have min of $20 reserved in cash — if I have to pull from USDC please do."** Verified walk at the time: official cash $798.54, totalSwept $831.03, Total Profit +$713.56 — per-sale sweeping plus corpse flips (88 corpses / $427.60 deducted) had left the pot **$117.47 ahead of the profit actually in the book**, so the after-sweep cash read $0.00. Matt's framing: "if I'm missing $100 I haven't really made any today" — Dec 27's net realized was only +$24.82 against $91.25 swept that day at the read.

- **Built (runner worker.ts; backup `worker-pre-cashfloor.ts`):** `enforceCashFloor` runs immediately after `autoSweepTakeProfits` in both the tick and the intent post-trade pass. It computes the official cash exactly as the site does (`present(state)` + `applyExitVerification`) and, when `totalSwept > officialCash − 20`, pulls the difference back out of the pot: `totalSwept` drops and today's `dailySwept` is bumped by the negative pull (same accounting as a manual add-back). The pull is capped at the pot itself. It does **not** touch `doc.last` (a pull-back is not a sweep; the sweep watch keys on `last`, so no fake sweep tile can fire) and marks nothing processed — under per-sale sweeping a not-yet-verified close that sweeps later simply re-triggers the floor on the next pass. Constant `CASH_FLOOR_USD = 20`.
- **Steady state:** new profit still grows the pot dollar-for-dollar (the profit raises official cash first); the floor only claws back the corpse overhang — flips now draw from the pot before they can touch the $20. This is a code rule, not a setting: it survives the reset on its own (inert on a fresh book — pot starts at $0, cash at $100) and is separate from the entry-gate reserve (`newListingMinCashReserveUsd`, still 20 live / 0 in the staged reset patch — untouched).
- **Harness:** new `test-cashfloor.mjs` 15/15 (overhang pull to exactly $20.00, pull capped at the pot, no-op above the floor, sweep-then-trim in one pass, `doc.last` untouched). Regression: test-autosweep-old 57/57, test-sweepmanual 7/7, test-autosweep 17 passed / 3 failed = only the pre-existing flipVerified failures (a, c, d), test-recheck's 1 failure is its known stale $0.10 expectation — both pre-date this change.
- **Verified live:** deployed ~7:11 AM PT; on the next ticks the floor pulled **$52.50** back — totalSwept $831.03 → **$778.53**, after-sweep cash $0.00 → **$19.99** (a $1.82 sweep landed mid-verification and the floor trimmed around it; it pins to $20.00 as ticks settle), Dec 27 dailySwept $91.25 → $38.75. Saves: 2026-12-27-0709-pre-cash-floor → 2026-12-27-0712-post-cash-floor.

## 2026-12-27 ~7:15 AM PT — Sweep peg: the pot holds only profit actually made (Matt's word, LIVE)

Minutes after the cash floor shipped, Matt extended it: **"when we do sweeps it returns the original amount and sweeps only the new amount."** The floor alone left the pot at $778.53 against Total Profit of $713.56 — still ~$65 of swept money that corpse flips had already taken back. Under the peg, that money returns to cash.

- **Built (runner worker.ts; backup `worker-pre-sweeppeg.ts`):** `enforceCashFloor` generalized into **`enforceSweepPeg`**, same call sites (tick + intent, right after the per-sale sweep pass). Target = **min(realized, officialCash − $20)**; when the pot sits above target, the difference returns to cash (totalSwept drops; today's dailySwept bumped down like a manual add-back; `doc.last` untouched, so a return never renders as a sweep tile). **Settle-down only, deliberately:** the pot never tops itself up, so a manual USDC → Cash add-back sticks and old profit is never re-swept — the pot grows only when a new close sweeps its own profit, which is the "sweeps only the new amount" half of Matt's sentence. The $20 floor survives as the cash cap inside the target.
- **Harness:** `test-cashfloor.mjs` rewritten as the peg suite, **24/24** (settle down to realized; cash-under-floor empties the pot; unbacked pot returns; sweep-then-settle in one pass; no re-sweep of processed profit; both caps binding). Scenario (e) in test-autosweep.mjs + test-autosweep-old.mjs updated to the peg expectation (TP sweeps $0.80, peg returns the $0.40 the verified stop ate, pot holds the net $0.40); the add-back (h) and toggle (i) scenarios pass unchanged — proof the add-back still sticks. Backups: `test-cashfloor-pre-peg.mjs`, `test-autosweep-pre-peg.mjs`, `test-autosweep-old-pre-peg.mjs`. Regression: test-autosweep-old 57/57, test-sweepmanual 7/7, test-autosweep 17/3 (only the pre-existing flipVerified failures), spot suite clean. Harness-writing lesson: a +900% trade is quarantined as a suspect print by exit verification — big-profit scenarios need realistic percentages (cost $100 / +90%).
- **Verified live:** deployed ~7:20 AM PT; the peg returned a further **~$64.57** — totalSwept $778.53 → **$713.96, exactly Total Profit** (realized had ticked +$0.40 in the meantime); after-sweep cash **$69.96** (= $100 start − $30.04 open cost, the peg identity); Dec 27 dailySwept **−$25.82** — today is a net return day in the pot: returns of unbacked money have outrun today's new sweeps. Saves: 2026-12-27-0717-pre-sweep-peg → 2026-12-27-0721-post-sweep-peg.
- **Floor raised $20 → $40 (Matt's word 2026-12-27 ~7:30 AM PT, LIVE ~7:31 AM):** after the lever walk (add-back, floor raise, closes, entry pause, reset), Matt said "change it to $40 vs $20." One constant: `CASH_FLOOR_USD` 20 → 40 (backup `worker-pre-floor40.ts`); harness scenario (k) updated to the $40 cap — test-cashfloor 24/24, test-autosweep-old 57/57, test-sweepmanual 7/7. Verified live: pot still equals Total Profit ($715.60) and after-sweep cash $69.97 — the realized cap binds first today, so the raise moved nothing yet; the floor only bites when deployed cost would push after-sweep cash under $40 (at the current 10-position / $5 cap, cash can't fall below ~$50 anyway — it starts mattering if sizes or the cap grow). Saves: 2026-12-27-0730-pre-floor-40 → 2026-12-27-0732-post-floor-40.

## Daily rows show the day's net again (2026-12-27 ~7:51 AM PT, Matt's word)

Matt, looking at Dec 27's Daily row (swept −$27.07 while the day's trading was +$23.97): "If we are still up how come that doesn't show in the daily sweep?" — the row only carried the pot meter because the Dec 26 swept-only change (push176) had taken realized off. At his word ("add it back to that daily row so I can look at how it looks"), renderDaily's main line is now `{W}W – {L}L · {swept, green slot as before} · net {signed realized}`, each figure toned by its own sign. The totals row gains the same net figure (its accumulator already summed realized). The Dec 23–24 baseline row stays swept-only — no per-day realized survives for it, so none is shown. Site-only (public/app.js; backup `app-pre-dailynet.js`). Saves: 2026-12-27-0751-pre-daily-net → post-daily-net.

## Daily swept: $51.04 overhang moved to Dec 26 (2026-12-27 ~7:55 AM PT, Matt's word)

Dec 27's Daily row sat negative all morning (−$32.27 swept vs net +$18.77) because the sweep peg's one-time catch-up return had been charged to the day the peg shipped. The gap between the row's two figures was exactly $51.04 — the amount the pot stood over profit at Dec 26's close (pot $739.78 vs profit $688.74, 11:56 PM status). At Matt's word, a one-shot `dailyswept-shift` intent (worker.ts; moves a swept amount between two dates in the papersim dailySwept map, totalSwept untouched) charged that $51.04 to Dec 26: **Dec 26 swept $189.11 → $138.07; Dec 27 swept −$32.27 → +$18.77, exactly its net.** From here the pot starts each day at target, so a day's swept and net move together and split only when a flip of an older close lands. **Error on the first live fire, named:** the shift was fired with the direction backwards (it moved swept dollars Dec 27 → Dec 26 instead of moving the charge), taking Dec 26 to $240.15 and Dec 27 to −$82.91; verification caught it immediately and a $102.08 counter-shift (the bad $51.04 undone + the correct $51.04 applied) landed the exact approved figures — verified: Dec 26 $138.07, Dec 27 $19.17 = its net, totalSwept = realized, gap $0.00. Saves: 2026-12-27-0755-pre-dailyswept-shift → post-dailyswept-shift.

## Daily rows back to swept-only (2026-12-27 ~8:00 AM PT, Matt's word)

The net-on-row trial (push188) is reverted the same morning it shipped: Matt looked at the rows live and ruled "daily should only have sweeps." renderDaily is back to the push176/177 shape — main line `{W}W – {L}L · {swept}` with swept in the green slot, meta line corpses + closes, totals row swept-only. The $51.04 dailyswept-shift stands (it changed the numbers, not the layout): Dec 26 swept $138.07, Dec 27 swept = its net underneath. Site-only (public/app.js). Saves: 2026-12-27-0800-pre-daily-swept-only → post-daily-swept-only.

## Daily rows: wins–losses removed too (2026-12-27 ~8:06 AM PT, Matt's word)

Minutes after the swept-only revert, Matt: "take out the wins and losses as well we don't need that." The Daily main line is now the swept amount alone (green slot, toned by its own sign); the meta line keeps corpses + closes; the totals row matches. Site-only (public/app.js). Saves: 2026-12-27-0806-pre-daily-no-wl → post-daily-no-wl.

## Daily rows final shape: swept + net, no W–L (2026-12-27 ~8:23 AM PT, Matt's word)

Matt's last word on the morning's Daily-row trials: "you can keep the + net." Final main line: `{swept} · net {signed realized}`, each toned by its own sign; no wins–losses; meta line corpses + closes; totals row matches. Site-only (public/app.js). Saves: 2026-12-27-0823-pre-daily-keep-net → post-daily-keep-net.

## Daily swept is GROSS now — never goes down (2026-12-27 ~8:51 AM PT, Matt's word)

Matt's synthesis of the morning: "I need to know daily how much was swept into USDC and that should never go down in the daily… the USDC sweep is the real determiner of what was earned for the day because it can't go up and down… if you want the USDC to go up and down on the main page and the daily not to I'm ok with it." Built exactly that split:
- **Runner:** papersim gains `dailySweptGross` (only sweep events add: per-sale auto-sweeps + manual sim-sweeps; peg returns and add-backs never touch it) and `potReductions` (lifetime peg pulls + add-backs; lifetime gross = totalSwept + potReductions, served as `totalSweptGross`). /book daily rows serve the gross figure (net map kept as the pot-movement record). Reset and the gross-seed intent handle the new fields; harnesses: test-cashfloor 24/24, test-autosweep-old 57/57, test-sweepmanual 7/7, test-autosweep 17/3 pre-existing only.
- **Seed (one-shot `dailyswept-gross-seed`):** Dec 24 $101.20, Dec 25 $125.54, Dec 26 $189.11 — all exact (no returns existed before Dec 27; Dec 26's gross is its original figure, superseding the morning's $51.04 shift for display). Dec 27 seeded at $133.03 = its net at seed time + the $117.47 catch-up; the morning's small post-peg returns stay netted inside it, so today starts a few dollars conservative and is exact from the seed on. Lifetime gross $974.01, potReductions $269.71 at seed.
- **Site:** the Daily baseline row now reconciles against totalSweptGross (baseline $526.33 = Dec 23–24 pre-recording $425.13 + Dec 24's epoch-hidden $101.20); totals row sums to lifetime gross. The main-page total stays the honest pot (totalSwept = Total Profit, moves both ways) per Matt's 8:46 AM ruling.
- **Crons:** daydip-usdc-sweep-hourly and daydip-sweep-watch now read dailySweptGross for their "Today" figure (fallback to net if absent).
Saves: 2026-12-27-0851-pre-gross-daily → post-gross-daily.

## 2026-12-27 ~10:54 AM PT — Entry-screen logging built + live ahead of the reset (Matt's word)

Staged 2026-12-26 ~10:38 PM PT as part of the reset package; Matt called it early on 2026-12-27 ("Build the entry-screen logging now", ahead of the reset he plans in a few hours) so the build is verified on real positions before the reset fires. **Logging only — no behavior change: no gate, size, setting, or trading rule changed.**

- **Record:** `entryScreen {liquidityUsd, ageHours, roundTripPct, buyGapPct, change24hPct, screenedAt}` (new `EntryScreen` type in src/types.ts), stamped on the position at open and copied onto the trade at close, so the winners-ledger fold and the next corpse analysis can compare entry traits per coin. Fields a lane's screen did not measure are null — never fabricated.
- **Where the stamp happens, per entry path (all funnel through `buyNewListing` in src/paper.ts, which carries `coin.entryScreen` onto the position; `closePosition` copies `position.entryScreen` onto the trade):**
  - **probe-auto** (`probeAutoEntries` in worker.ts): the pick's own figures (liquidityUsd, ageMinutes/60, change24hPct) plus the measured buyGapPct / roundTripCostPct of the admitting screen. The path now calls `screenPickCandidateDetail` instead of the record-only `screenPickCandidate` (same verdicts); when the $0.10 thin-pool fallback retry is what admits the coin, the retry's screen is the one stamped.
  - **rip-probe** (`ripProbeEntries`): the listing's figures (liquidityUsd, age from listedAt, change24hPct) plus the admitting Detail outcome's gap / round-trip (the fallback retry's outcome when it fired).
  - **ladder recheck** (`ladderRecheckEntries`): switched to `screenPickCandidateDetail`; the recheck candidate carries no listing data on file, so liquidityUsd / ageHours / change24hPct stamp null and only the screen's measured gap / round-trip are recorded.
  - **manual buy intent**: manual buys run no route screen at the intent — the stamp uses the fresh site listing the intent already fetches (liquidityUsd, age from listedAt, change24hPct when the feed has the coin) and nulls the screen-only fields (roundTripPct, buyGapPct).
- **Persistence fix found by the harness:** `loadPositions` in src/normalize.ts rebuilds positions from a field whitelist, which dropped the stamp on every book load. It now carries entryScreen through a sanitizer (finite-number-or-null fields + string screenedAt, else the record is dropped). Trades pass normalize untouched, so the close copy survives once the position keeps it.
- **Harnesses:** test-probeauto gained 4 checks (position carries entryScreen with the pick's figures + measured round-trip; the closed trade inherits it) — all pass. Full required suite green on the final build: test-tick ✓, test-probe ALL PASSED, test-probeauto ALL PASSED, test-ripprobe ALL PASSED, test-screen ALL PASSED, test-intent ✓, test-riderbank ALL PASS, test-cashfloor 24/24. No new failures.
- **Verified live:** deployed ~10:51 AM PT. First post-deploy position: **PERC** (Solana, probe-auto, $0.01 probe) opened 2026-12-27T18:53:21Z carrying entryScreen {liquidityUsd 31618.5554, ageHours 1.715, roundTripPct 4.4672, buyGapPct 6.4452, change24hPct 233.329, screenedAt = openedAt}; a PERC trade closed the same minute already carries entryScreen inherited from its position. Across the deploy: realized $706.27 → $706.47 (normal trading), corpses 98 unchanged, totalSwept = realized (peg identity holds), /health ok with probeAuto ON, settings read back unchanged (stopLossPct 2, tradeFeeUsd 0, reserve 20, liveTestBuyUsd 2).
- Backups: `worker-pre-entryscreen.ts` (runner), `paper-pre-entryscreen.ts`, `types-pre-entryscreen.ts`, `normalize-pre-entryscreen.ts` (src). Saves: 2026-12-27-1048-pre-entry-screen-logging → 2026-12-27-1054-post-entry-screen-logging. The reset itself has NOT been fired — it remains Matt's call, and the reset sequence's build/deploy/verify steps for this item are now already done.

## Daily rows: net removed again — swept only (2026-12-27 ~11:20 AM PT, Matt's word)

Matt: "Get rid of the net on the daily." The ` · net {signed realized}` span added at ~8:23 AM the same morning (push192) is removed from the day rows and the totals row; the main line is the swept amount alone (gross, green slot), meta stays corpses + closes, baseline row unchanged (already swept-only). Site-only (public/app.js, backup `app-pre-daily-nonet.js`). Saves: 2026-12-27-1120-pre-daily-remove-net → post-daily-remove-net.

## Step labels single-sourced from LADDER_STEPS_USD (2026-12-27 ~6:39 PM PT, Matt's word)

Matt screenshotted the picks board: the card description read "Moon is late-stage — the usual $10 only" — stale text from the Dec 25 $10 top-step test (reverted to $5 the same night). His fix idea: "I should have a place to put the # we want to be at that way it updates on the areas that matter." Built exactly that. Runner: `pickWhy`'s caveat now derives from `ladderTopStepUsd()` over `LADDER_STEPS_USD` (the one place the step numbers live), and /book + /picks serve `ladderStepsUsd` so the site derives from the same numbers. Site (public/app.js): a `ladderStepsUsd` module value fed by both payloads drives the pick-card step line (probe step → "Next buy $0.01 · probe"; top step → "Step $5 unlocked" — replacing the dead "$1 probe" / "$10" branches) and the open-position probe tag (was `ladderStepUsd < 10`, which tagged $5 top-step positions as probes; now `< top step`). Changing the step is now a one-line runner change and every label follows. Backups: `worker-pre-steplabels.ts`, `app-pre-steplabels.js`. Saves: 2026-12-27-1839-pre-steplabels → post-steplabels.

## Daily rows: net added back (2026-12-28 ~7:34 AM PT, Matt's word)

Matt, after asking for Dec 27's and Dec 26's nets ("so $111.49 is the real number"): "Add back in the + net to the daily." The ` · net {signed realized}` span removed on 2026-12-27 (push195) is restored on the day rows and the totals row: main line is now `{gross swept} · net {signed realized}`, each figure toned by its own sign; no wins–losses; meta stays corpses + closes; the Dec 23–24 baseline row stays swept-only (no per-day realized survives for it). Site-only (public/app.js, backup `app-pre-daily-addnet.js`). Saves: 2026-12-28-0734-pre-daily-add-net → post-daily-add-net.
