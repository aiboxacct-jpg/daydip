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
  **Cap raised + target 25 (2026-12-21, Matt's word: "Raise holdings
  to 25 and scale re-buys to $3"):** the settings validation cap on
  `newListingHoldingsTarget` is now **1–50** (was 1–20; the "Number of
  picks" cap stays 20), and the live book's target is set to **25** —
  with $2 first buys that's $50 max deployed across 25 slots, paired
  with the re-buy rescale to $3 the same evening. Shipped as push108
  (src/settings.ts) + runner redeploy; verified live on /book.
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

## Max-hold exit — 4 hours (2026-12-17, Matt's word; shortened from 12h the same evening; cut to 2h on 2026-12-22 — see the last section)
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

## Vertical layout for My holdings + New listings (2026-12-18, Matt's word)

- Both sections render as stacked per-coin blocks instead of wide
  tables: a head line (symbol, name, badges, Sell / Paper buy button)
  over label/value rows (holdings: Timestamp, Chain, Qty, Entry, Last,
  Value, P&L, Stop, Target; listings: Chain, Listed, Price, 24h,
  Liquidity, Volume). Same data, same order.
- Holdings sorting is unchanged in behavior — the table headers became
  a pill sort bar with the same keys (Coin, Timestamp, Chain, Qty,
  Entry, Last, Value, P&L, Stop, Target) and the same saved sort.
- Commit d181e16, verified live on daydip.vercel.app.

## Official equity curve (2026-12-18, Matt's word)

- The Equity chart used to plot the raw paper curve (its line read
  $481.74 when official equity was ~$311 — the gap was exactly the
  NO EXIT holdout sitting in raw cash). The runner's view layer now
  rebuilds the curve: each raw point is reduced by the NO EXIT P&L
  that had already closed by that point (suspects excluded — counted
  once, in the quarantine), for both the equity and cash fields.
- The chart line now reads "Official equity" and its last point
  equals the headline official equity to the cent (verified live:
  $306.20 = $306.20, cash $243.88 = $243.88, curve starts at $100).
- test-exitverify covers the curve (21/21). Commit 32993c7 (site
  label), runner redeployed same day.

## Rollback point (2026-12-18 4:35 PM PT, Matt's word)

- Snapshot saved at
  `~/workspace/goals/daydip-paper-trading-site/hidden_files/rollback-2026-12-18-1635pt/`
  (MANIFEST.md + book.json + worker.ts copy). If Matt says
  "roll back" in the DayDip chat, restore: (1) book settings from
  the snapshot via the runner settings intent, (2) site to commit
  c01452e, (3) runner from the snapshot worker.ts. The book itself
  is not rewound — the snapshot's book.json is the reference record.

## 2026-12-18 ~9:52 PM PT — $ bubbles stay 30s, stack 8 deep (Matt's word)
Matt hadn't been seeing the buy/sell $ bubble pops (they lived only 4.2s, max 4 stacked, and only fire for trades while the page is open on the new code). At his word: bubble lifetime 4.2s → 30s (JS removal timer + `tradefloat` animation stretched to 30s, fade-out in the last ~4%), stack cap 4 → 8, per-poll pop batch 4 → 8. Commit `d8dd844` (push59), tests 103/103, verified on the served app.js/styles.css. Note: this landed after the 4:35 PM rollback point — a roll back returns bubbles to the 4.2s / max-4 behavior.

## 2026-12-19 ~11:11 AM PT — Equity chart phantom spikes fixed + chart made more informative (Matt's word)
Matt screenshotted the Equity card reading "Official equity $443,534.02" with two tall spikes. Cause: the engine records equity-curve points from RAW marks, so a phantom feed print on an open position (the AGENC pattern) baked huge spikes into the stored curve — 246 points over $5,000, max $233,067,903 — while cash stayed sane. The Dec 18 curve fix only adjusted closed NO EXIT trades; open-mark spikes were never guarded in the curve. Fix (runner view layer only, stored state untouched): in `applyExitVerification`, each curve point's implied positions value (equity − cash) is clamped to the +500% mark-suspect ceiling × the total cost of positions open at that moment (6× cost); real rider peaks under +500% pass through; the final point is pinned to the headline official equity/cash exactly. Verified live after deploy: curve max $1,193.37, zero points over $5,000, last point = official equity $740.57. test-exitverify 26/26 (5 new clamp checks), all other harnesses pass. Site (commit `adfc4ec`, push60): the chart now draws y-axis value labels + faint gridlines at the period high/low (and the starting-balance label when clear), the meta line reads "Official equity $X · started at $100.00 · +$change (+%) all-time · High $H · Low $L", and the time axis shows start → mid → end dates. Repo tests 103/103, verified on the served app.js. Note: both changes landed after the Dec 18 4:35 PM rollback point.

## 2026-12-19 ~1:03 PM PT — Paper / Live Test mode toggle (Matt's word)
Matt asked for a toggle switch between the fake paper trading and the real-time flip engine so we can ease into testing real live trades on the SOL chain. The site header now carries a two-position segmented control — "Paper" / "Live Test" — next to Refresh and the theme toggle.

- Modes: **paper** (the book exactly as it has always run) and **live** (Live Test — a small-size real-SOL test lane on Solana only, while the paper book keeps running as the control).
- Switching to Live Test shows a slim amber banner directly under the header: "LIVE TEST MODE — real SOL trades at $2 test size. Paper book keeps running as the control." — the $2 test size is Matt's pick (2026-12-19), hardcoded in the banner for now; it becomes a settings field with the runner live module.
- Live mode also reveals a collapsible **Live test** section after the Scorecard that reads the runner's `GET /livebook`: live cash (SOL/USD) when present, open live positions, closed live trades with real P&L, and a summary line. In paper mode there is no banner and the section is hidden entirely.
- Persistence is **site-side until the runner live module lands**: the runner's settings intent whitelists fields and silently drops unknown ones (verified live 2026-12-19 — a patch with `mode` returns ok but does not persist), so the toggle persists per-browser in localStorage (`daydip-mode`) and that is the site's source of truth for now. The default comes from the /book view's `mode` field when present, else "paper". The settings intent (`{type: "settings", patch: {mode}}`) is still sent on every switch — harmless today, and it starts working the moment the runner learns the field; if the intent fails, the toggle reverts and the standard error message shows.
- Until the runner is armed, /livebook 404s or returns a not-armed shape and the section reads exactly: "Live test not armed yet — wallet key not connected." A failed fetch lands on the same line and never breaks the rest of the page.
- **The site toggle alone does not arm live trading.** The runner executes live trades only when armed with a wallet key (the runner live module, a separate build); flipping this switch by itself moves no money.
- Guarded by `test/modeToggle.test.ts` (static checks over the shipped HTML/JS/CSS); repo tests 109/109.

## 2026-12-19 ~1:10 PM PT — Flip-test engine, Stage 1 (Matt's word: "start the process of create the real time flip engine testing")

TEST ONLY — a quote-only fill simulator inside the server runner. It books NO real trades: no /swap or transaction endpoint is ever called, there is no wallet, keypair, or secret anywhere in it, and the paper book's state and trading are untouched (the layer derives everything from stored events + shadow quotes, view-layer discipline like exit verification).

- **What it books:** a parallel test book in D1 key `fliptest`, updated in the same post-trade pass that records shadow quotes (both the tick and intent paths). For each Solana paper event with a quote on file:
  - **Buy** opens a test position only if the buy quote passed the live entry screen's gate: status ok, roundTripStatus ok, round-trip cost ≤ 25%, usable implied price + gap. A quoted buy that fails counts in `refusedBuys`; a buy with no quote on file is skipped uncounted. Test entry price = the quote's implied price (jupImpliedPriceUsd); test qty = costUsd / implied price (the shadow jupOutAmount in human units); cost = the paper event's costUsd.
  - **Sell** closes the oldest open test position for the coin (FIFO). Proceeds use the shadow repricing identity: `cost × (1 + paperPnlPct/100) × (1 + sellGapPct/100) / (1 + buyGapPct/100)` — the real entry was the paper entry moved by the buy gap, the real exit is the paper exit moved by the sell gap. A paper sell whose buy was refused is skipped.
- **$0 stuck-exit rule:** a sell quote of no_route, or a sell gap ≤ −90%, means there was no real buyer — proceeds book as **$0** and the trade counts IN the headline totals as a full loss (exitStatus `no_route` / `stuck`, tallied in `stuckExits`). It is not held out like a NO EXIT paper trade; in a real flip that money is gone.
- **Unmeasured exclusion:** a sell with no usable quote (none on file, status error, or no gap) closes at paper proceeds, is flagged `unmeasured: true`, and is EXCLUDED from the headline summary (closedCount / wins / losses / netPnlUsd); it is reported separately as `unmeasuredCount`. Unmeasured is not false.
- **Endpoint:** GET /fliptest on the runner returns {positions, trades (most recent last, capped at 300), summary {closedCount, wins, losses, netPnlUsd, refusedBuys, stuckExits, unmeasuredCount, openCount}, startedAt}. No site display yet — that's a later step.
- **Tests:** new harness test-fliptest.mjs (27 checks: repriced profit, no_route $0 loss, gap ≤ −90 stuck, round-trip refusal + skipped sell, unmeasured exclusion, FIFO) — all pass; existing harnesses (shadow, screen, stops, exitverify 26/26, intent, tick) still pass. Verified live after deploy: /fliptest serves the new shape, /book and /health normal.

## 2026-12-19 ~1:14 PM PT — LIVE TEST execution module in the runner (Matt's word: "$2 per live test trade")

The runner now carries the real-money twin of the flip-test layer: a LIVE TEST lane that mirrors the paper book's Solana trades with real Jupiter swaps at the $2 test size. It ships DISARMED — it cannot trade until every armed condition below holds at runtime.

- **Armed conditions (all three, checked on every pass):** (1) settings `mode` is "live" (the site's Paper | Live Test toggle — the settings schema now persists `mode` and `liveTestBuyUsd`, default 2, so the toggle's intent finally sticks server-side); (2) the `WALLET_KEY` secret is present in the worker env AND parses as a Solana secret key; (3) the caps allow the specific trade. There is no wallet key yet — see below — so the lane is inert and GET /livebook reports `armed: false`.
- **What it does when armed:** in the same post-trade pass as the flip-test layer, each Solana paper event is mirrored. A BUY executes only when the paper buy's shadow quote passes the flip-test gate (status ok, round-trip ok, round-trip cost ≤ 25%), then swaps exactly `liveTestBuyUsd` ($2) of SOL into the token via Jupiter (quote → /swap → sign → send → confirm) and records the live position from the quote's outAmount with its buy transaction signature. A SELL fires when the paper book sells a coin the live book holds: the full token amount swaps back to SOL and proceeds book from the quote's outAmount at the current SOL price, with the sell transaction signature.
- **Caps:** at most **3 open live positions**; buys stop while today's (Pacific) realized live P&L is at or below **−$10**. A blocked or failed buy records an entry in `livebook.attempts` (capped at 100) and opens nothing — failures never throw into the tick and never touch the paper book.
- **Stuck positions:** if a sell cannot land (no route, swap failure), the position stays open, is marked `stuck` with the error and a retry count, and the sell is retried on every subsequent tick (each pass reconciles live positions the paper book no longer holds; one attempt per position per tick). A stuck live position never blocks the paper book.
- **Kill switch:** flipping the toggle back to **Paper** stops all new live activity immediately. Open live positions are NOT auto-sold in paper mode — they stay listed in /livebook for Matt to see and handle.
- **Endpoint:** GET /livebook returns {armed, mode, wallet (public key or null), solBalance (lamports + USD when fetchable), positions, trades (capped at 300), attempts, summary {openCount, closedCount, wins, losses, netPnlUsd, todayRealizedPnlUsd}}. No secret material is ever returned — only the public key.
- **Signing:** Ed25519 via WebCrypto (`crypto.subtle`, PKCS8-wrapped seed). WALLET_KEY is accepted in base58, base64, or JSON byte-array form (64-byte seed‖public key, or a 32-byte seed). Jupiter's base64 versioned transaction is signed at the slot found by locating the wallet's public key in the message's account keys (aborted if the wallet is not a required signer) — never assumed to be index 0. Verified in the harness: the submitted signature verifies against the message bytes with `crypto.subtle.verify`.
- **The wallet key is Matt's to add:** he sets WALLET_KEY himself as a Cloudflare secret on the daydip-runner worker. The key never passes through chat, the codebase, D1, or any payload. (Deploy note: deploy.py's binding list must gain the WALLET_KEY secret before the next runner deploy after Matt adds it, or the deploy would drop the binding.)
- **Scope held:** Solana only, $2 test size, mirror-of-paper signals only. The nightly USDC sweep, Koinly, and the rest of the flip roadmap are NOT in this module.
- **Tests:** new harness test-live.mjs (27 checks: paper mode + key = zero swap calls; live mode + no key = disarmed; armed buy executes with a verifying signature and a $2 position; sell books P&L from the quote; no-route sell stays open/stuck and retries next tick; both caps block buys) — all pass, using a throwaway in-process keypair and fully mocked Jupiter/RPC. Existing harnesses all pass (exitverify 26/26, fliptest 27/27, shadow, screen, stops, intent, tick); repo tests 109/109.

## 2026-12-19 ~5:27 PM PT — Phantom-mark tightening: first-mark confirmation + curve one-tick spike suppression (Matt's word: "tighten to make sure we don't have those kind of issues")

The incident: at 2026-12-20T01:17:22Z, the tick SAMSUNG and LIPREADER were bought, their first feed marks printed hot — the equity curve recorded $149.37 (positions marked $59.77 on $30 of open cost) and the live Total P&L flashed about +$49. It sat UNDER both existing guards: per-position roughly +250–400% (below the +500% suspect line) and under the curve clamp's 6× open-cost cap ($180). The marks settled within a tick or two (SAMSUNG +$1.97 real). Two view-layer fixes, neither touches engine trading, stored state, or the paper book's decisions:

- **(a) Equity curve one-tick spike suppression (runner, `applyExitVerification`):** after the NO-EXIT adjustment and the 6× clamp, before the final-point pin — a curve point that exceeds BOTH of its neighbors by more than **$5** is pulled down to the higher neighbor's value. That is the signature of a one-tick print: the following point does not corroborate it. Real rider peaks persist across several points (staircase up, plateau, glide down), so no point of a sustained move exceeds both neighbors at once and peaks pass through untouched. Comparisons use pre-suppression values (no cascade); the first point answers to its single neighbor; the final point is still pinned to the headline official equity/cash exactly. Cash is never judged — marks don't move it. Harness: test-exitverify Scenario C/C2 (one-tick phantom → higher neighbor; sustained 3-point peak preserved; first-point spike; pin intact) — 36/36.
- **(b) Live headline first-mark confirmation (engine view layer, `guardedMark` in src/scorecard.ts):** a position whose mark has not yet been confirmed by a second mark is valued at **cost** in the headline view (equity / positionsValue / unrealized / totalPnl), flagged `markUnconfirmed` on the position view (not markSuspect — it is not an accusation, just an unconfirmed first print; a suspect first print still flags suspect as before). The confirmation signal is the position's `recentMarks` trail length: the trail seeds with the entry-side mark and gains one entry per later tick mark, so length < 2 means no second independent mark exists since entry — the view-layer twin of the book's own 2-tick spike guard. Once a second mark exists, the position values normally under the existing suspect rules. State recording is unchanged (the engine still stores raw marks; the curve repair in (a) covers the recorded points). Repo tests: new "first-mark confirmation" block in test/view.test.ts (hot first print held at cost, entry-only trail still at cost, second mark confirms, crashed first print held at cost too, suspect first print still suspect) — 114/114.
- **Net effect on the incident shape:** a fresh position's hot first print now contributes $0 to the headline until the next tick confirms it, and a one-tick curve spike — even one that slips under the 6× clamp — no longer sticks as the chart's high.

## 2026-12-19 ~5:36 PM PT — Paper auto-buy widened to five chains (Matt's word)
newListingAutoBuyChains: ["solana"] → ["solana","robinhood","eth","bsc","base"] via the settings intent (no code change; the site explainer renders the chain list dynamically). Reason, Matt: "We are missing trades if its just SOL." Standing caveats: the live entry screen and exit verification remain Solana-only (Jupiter), so EVM-chain paper trades are unscreened and unmeasured until the Paraswap-based screen in ~/workspace/daydip-runner/EVM-PLAN.md is built; the live-test lane remains Solana-only.

## 2026-12-19 ~6:11 PM PT — Scorecard UNMEASURED chain split (Matt's word: "Add an UNMEASURED chain split to DayDip")

Site Scorecard only — no change to the headline tiles, the runner, the engine, or any trading behavior. The cash pot is shared, so the Cash/Equity/Total P&L/Riders P&L tiles keep reading the runner's pooled view fields (book truth, EVM sells included); only the Scorecard's record lines split.

- **The split (`splitRecord` in src/scorecard.ts, bundled to /lib/scorecard.js):** closed trades partition into four disjoint buckets that cover every trade exactly once. Suspect prints quarantine first, on ANY chain (the same bucket the headline quarantine and the runner's suspectCount/quarantinedUsd use). The rest splits by network (coinId prefix before ":"): Solana trades divide into the **official record** and the **NO EXIT holdout** exactly as before (flipReal === false); every other chain lands in **UNMEASURED** — real paper closes, but the entry screen, shadow quotes, exit verification, and flip-test are Solana/Jupiter-only, so nothing off Solana is measured yet.
- **Official record line:** computed over Solana trades only (was: all chains pooled). It now also appears whenever unmeasured trades exist, with "unmeasured off-Solana trades" named among the exclusions.
- **UNMEASURED line** (its own line under the scorecard summary): "UNMEASURED — {chains present, BSC/ETH/Base/Robinhood order}: N closed · ±$X.XX · not in the official record (no exit verification off Solana yet)", plus "· including N rider(s) ±$X.XX" when off-Solana riders are in the bucket.
- **Ride lane strip:** recomputed client-side from view.trades over the official (Solana, exit-verified) bucket, so the official ride line is Solana-only — a NO EXIT rider no longer counts there either, matching the runner's exit-verified ride lane. Off-Solana riders fold into the UNMEASURED line's figures. The Riders P&L headline TILE still reads view.rideLane pooled (book truth) — the tile and the Scorecard strip can therefore differ, by design: the tile is the book, the strip is the verified record.
- **Tests:** new "record split" block in test/scorecard.test.ts (network/label reads; bucket counts and sums on a mixed fixture — Solana verified, Solana NO EXIT rider, Solana + BSC suspects, BSC rider, ETH close; exact-once reconciliation of counts and P&L; official ride line excludes the NO EXIT rider and the BSC rider; all-Solana book splits like the old pooled record) — repo 119/119.

## 2026-12-19 ~6:32 PM PT — "Take profit → USDC" button for the live lane (Matt's word)

A manual profit sweep for the live-test lane: one button converts ONLY realized live profit from SOL to USDC on demand. Built and deployed while the lane is still DISARMED (mode paper, wallet unfunded) — the button renders only when /livebook reports armed, and the runner refuses the intent otherwise.

- **Runner — new intent `sweep-usdc`** (POST /intent, book-key gated like every intent). Acts ONLY when armed (settings mode "live" AND WALLET_KEY present and parses — the same test as the live module); otherwise it returns "Live test not armed" with zero side effects. It never touches the paper book: the intent returns its own result plus the fresh /livebook payload.
- **Sweepable amount** = max(0, lifetime realized net P&L over closed live trades − total already swept). Sweeps are tracked in the livebook doc's `sweeps` array (capped at 100) as {at, solAmount, usdcAmount, usdValueUsd, txSig, status}; `totalSweptUsd` derives from successful sweeps only. Sweepable ≤ 0 → clean no-op ("No realized profit to sweep yet"), nothing signed. Principal is never swept — only realized profit above prior sweeps.
- **Execution:** sweepable USD converts to SOL at the current Jupiter SOL price, capped at (actual wallet SOL balance − 0.02 SOL gas reserve); a capped sweep takes what fits and says so in the result. The swap runs the live module's existing path — Jupiter quote SOL→USDC (mint EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v, slippageBps 100) → /swap → sign → send → confirm — and the USDC booked comes from the quote's outAmount. Failures land in `attempts` (kind "sweep", plus a failed sweep row once amounts are known) and are returned as the intent result — they never throw into the tick or the intent path. The −$10/day trading cap does NOT gate sweeps.
- **Endpoint:** GET /livebook gains top-level `sweepableUsd` (computed at read time), `totalSweptUsd`, and `sweeps`. No secret material, as always.
- **Site — Live test section:** a "Take profit → USDC" button, with the current sweepable appended when > 0 (e.g. "Take profit → USDC ($12.01)"). Click → confirm() dialog naming the amount → POST the sweep-usdc intent with the stored book key → re-fetch /livebook and show the outcome in the section (swept message + short tx note, or the refusal/failure message). The summary line also appends "· Swept to USDC: $Y total" when totalSweptUsd > 0. Disarmed payloads keep the existing "Live test not armed yet" behavior with no button.
- **Tests:** test-live.mjs extended with sweep scenarios (g)–(j) — 41 checks total: disarmed refused with zero side effects (paper mode, and live mode without a key); armed with no profit no-ops; armed with $12.01 profit executes exactly one swap of 0.2402 SOL → 12.01 USDC, records the sweep, and a second sweep no-ops; a $30 profit against a 0.2 SOL balance sweeps only the capped $9.00 (balance minus reserve) and leaves $21 sweepable. All other runner harnesses green (exitverify 36/36, fliptest, shadow, screen, stops, intent, tick); repo tests 119/119.

## 2026-12-19 ~6:52 PM PT — Paper-mode "Take profit → USDC" rehearsal tile (Matt's word)

A paper-only simulation of the live sweep, so Matt can walk the flow before the live lane is ever armed. Site-only (public/index.html, public/app.js, public/styles.css, src/scorecard.ts) — the runner is untouched, and the paper book is never touched either: this is a composition overlay, not a transfer.

- **The strip:** directly under the headline stats, paper mode only (paintMode hides it in Live Test mode, where the real button lives in the Live test section). A dashed-border strip: a USDC tile (balance + the sublabel "paper sim — not real money"), the sweep button, a last-move note, and a tiny "reset sim" text-link (shown once anything has been swept).
- **Sweepable** = max(0, official realized P&L − already sim-swept), where official realized P&L is the /book view's `realizedPnl` — the same exit-verification-adjusted figure the Total P&L tile splits out. The math is the pure `paperSweepableUsd(realizedPnlUsd, alreadySweptUsd)` in src/scorecard.ts (bundled to /lib/scorecard.js): cent-rounded, non-finite inputs read as 0, and it clamps at $0 — if a book reset drops realized P&L below the sim's swept total, the button just disables, never a negative or an error.
- **Click flow mirrors the real one:** the button carries the amount when > 0 ("Take profit → USDC (sim) ($12.01)"), is disabled at $0.00, and a click opens a confirm() naming the amount ("…Paper sim — no real money moves."). On confirm, the tile balance grows by the swept amount and the note updates ("Swept +$12.01 · Dec 19, 6:52 PM PT — rehearsal only…"). Cash, equity, positions, and trading are untouched — in live, a sweep converts SOL→USDC inside the same wallet and total value doesn't change either; the sim teaches exactly that shape.
- **State:** per-browser localStorage key `daydip-paper-usdc` — {totalSwept, last {amount, at}}. Survives reloads; "reset sim" zeroes it. Nothing is sent to the runner.
- **The real thing:** the armed-only runner intent `sweep-usdc` and its button in the Live test section (previous section) are unchanged and remain the only sweep that moves money.
- **Tests:** new "paper USDC sim sweepable" block in test/scorecard.test.ts (full-profit, partial, fully-swept, clamp-after-reset, zero/negative, cent-rounding + non-finite cases) — repo 125/125.

## 2026-12-19 ~7:06 PM PT — Headline stats condensed to one line (Matt's word)

The five headline stat tiles (Cash / Equity / Total P&L / Riders P&L / Trading day) are now a single compact stats bar — one horizontal line of label + value segments separated by middots. Site-only (public/index.html, public/app.js, public/styles.css); the runner is untouched.

- **The line, as rendered:** "Cash $37.46 · Equity $171.59 · Total P&L ▲ +$71.59 (+71.59%) · Realized +$37.46 · Open +$34.13 · Riders +$32.26 (4 riders · flat +$3.20) · Day 2026-12-19 · Listings only · next day Dec 20, 12:00 AM PT". Nothing the tiles carried was dropped: cash, equity, total P&L with arrow, tone, and % of starting balance, the realized/open split (now its own two segments), riders P&L with tone plus rider count and the flat-+8% comparison as a parenthetical, the trading-day date, "Listings only", and the next-day rollover time (the run-meta span keeps its other variants — "Ran … · next …" / "Not run yet · next …" — when daily picks are on).
- **Markup:** `<section class="stats-bar">` of `.sb-item` spans (`.sb-label` small lime uppercase, `.sb-val` bold serif value, `.sb-note` muted) with middot separators via `.sb-item:not(:last-child)::after`. Flex with wrap: genuinely one line at desktop widths, wraps gracefully to two lines on narrow screens — never clipped, never shrunk. Card background/border/shadow match the old tiles; both themes ride the existing CSS variables.
- **Bindings preserved:** the ids are unchanged (cash, equity, pnl, riders-pnl, riders-meta, trading-day, run-meta) and app.js writes the same values on every poll; the only writes that changed shape are the realized/open split — the old single `pnl-split` element is gone, replaced by `pnl-realized` and `pnl-open` spans written separately — and riders-meta, which now writes the parenthetical "(N riders · flat ±$X)" instead of the tile's longer "vs … at the flat +8% line" sentence. Total P&L keeps its arrow + tone classes; the Riders figure keeps its tone.
- **Untouched:** the paper USDC sim strip sits directly under the bar exactly as before (its own `.stat` tile styling is unchanged), and every other section is as it was.
- **Tests:** repo 125/125 — no test asserted the old tile markup, so no test changes were needed.

## 2026-12-19 ~7:09 PM PT — CORRECTION: tiles restored, one-line text INSIDE the tiles (Matt's word)

Matt's correction, verbatim: "keep the tiles but the text inside them put them on one line". The 7:06 PM stats bar above was a misread and is reverted: the five stat tiles are restored exactly as they were at the pre-bar commit (8db1fae) — same markup (five `.stat` articles in the `.stats` grid, single `pnl-split` sub-line, the riders-meta "vs … at the flat +8% line" sentence, Trading day + run-meta), same tile CSS, same app.js bindings. `public/app.js` and `public/index.html` are byte-identical to 8db1fae again; the UNMEASURED split, the live sweep button, and the paper USDC sim strip (which sits under the tiles as before) are untouched.

What the correction actually asks for, now in place (`public/styles.css` only, on top of the restored tiles):

- **Every text row inside a tile renders on one line:** `.stats .stat, .stats .meta { white-space: nowrap; }` — value lines (cash, equity, P&L, riders, trading-day date) and all sub-lines (pnl-split, riders-meta, run-meta). The P&L value's own nowrap (2026-12-17) is unchanged.
- **Fit, measured not guessed** (HarfBuzz-shaped widths in the real Outfit font; desktop tile content box ≈ 200px at the full 1180px layout): sub-lines drop to 10.5px with `letter-spacing: -0.02em`, and tile side padding goes 18px → 12px. The longest sub-line, "Listings only · next day Dec 20, 12:00 AM PT", shapes to ~192px — fits with ~8px to spare. Big-number variants also fit: "12 riders · vs +$128.40 at the flat +8% line" ~176px, "Realized +$1,234.56 · open -$1,234.56" ~164px. No ellipsis, no clipping.
- **Stacking widened where nowrap physically cannot fit five-across:** at 981–1211px viewport the stats go two-up, and at ≤640px they go one-up (pre-bar phones were two-up — a two-up phone tile is only ~153px of content, too narrow for the longest sub-line at any readable size). The ≤980px one-column rule is unchanged.
- One edge left as-is: if daily picks are ever re-enabled, the run-meta's "Ran … · next …" variant shapes ~206px and would kiss the tile edge at desktop — picks are retired (standing config), and the named line Matt asked about fits.
- **Tests:** repo 125/125 — no test asserted the bar markup, so no test changes were needed.

## 2026-12-19 ~7:25 PM PT — Stat-tile sub-lines bigger and stronger (Matt's word)

Matt screenshotted the two tile sub-lines ("Realized +$41.19 · open +$59.83" and "5 riders · vs +$4.00 at the flat +8% line") and asked: "make this text a bit bigger make it stand out". Site-only (`public/styles.css`); the runner and app.js are untouched.

- **The change:** `.stats .meta` (pnl-split, riders-meta, run-meta) goes from 10.5px / regular / muted to **12.5px / weight 600 / `var(--ink-soft)`** (near the primary text color), so the sub-lines read as real information instead of fine print. The one-line rule from the 7:09 PM correction stands: `white-space: nowrap` stays, no wrapping, no ellipsis, no clipped numbers. app.js writes these lines as plain text (no tone spans inside them), so nothing else had to move.
- **Fit, measured with HarfBuzz in the real Outfit SemiBold** (method calibrated against the correction build's known figure: the listings line shapes to 192.3px at the old 10.5px settings, matching its reported ~192px): at 12.5px / 600 / `letter-spacing: -0.06em`, "Listings only · next day Dec 20, 12:00 AM PT" measures **210.9px**; "Realized +$1,234.56 · open -$1,234.56" **181.1px**; "12 riders · vs +$128.40 at the flat +8% line" **192.4px**.
- **Where the room came from:** a desktop-only `@media (min-width: 1212px)` rule (exactly the five-across zone) tightens the stats grid gap 12px → 6px and tile side padding 12px → 8px, widening the tile content box from 202.4px to **215.2px** — the longest sub-line fits with ~4.3px to spare, the other two with 20px+. The nowrap stat values still fit too (worst case #pnl "▲ +$1,234.56 (+1,234.56%)" ~202px in Fraunces). Stacked layouts under 1212px (two-up 981–1211px, one-up ≤980px, from the correction build) keep the original gap/padding — their tiles are far wider than the sub-lines.
- **Known edge, unchanged:** the picks-on "Ran … · next …" run-meta variant never fit one line even at 10.5px (~221px then, 242px now); daily picks are retired in the standing config, so that variant never renders.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~7:32 PM PT — Stat tiles in Georgia serif (Matt's word)

Matt sent a screenshot of the five tiles rendered in a serif face (big bold serif numerals, serif sub-lines) and said: "actually I like this font for the text in the tile so return it with that and try to fit in the box". Site-only (`public/styles.css`); the runner, app.js and index.html are untouched.

- **The change:** tile VALUES and tile META sub-lines switch to `Georgia, "Times New Roman", Times, serif`, scoped to the headline tiles only: `.stats .stat { font-family: Georgia, ...; font-weight: 700; }` and the Georgia stack added to `.stats .meta`. Values keep their sizes (34px, #pnl 24px, trading-day 30px) and go bold 700 (they were Fraunces at weight 560). Tile LABELS (`.kicker` — CASH / EQUITY / TOTAL P&L / RIDERS P&L / TRADING DAY) stay exactly as they are: sans, letterspaced, lime — in his screenshot the labels are sans and only the numbers/sub-lines are serif. Nothing else on the page changes font: the USDC sim strip's `.stat` sits outside `.stats`, so it keeps Fraunces, and holdings/listings/scorecard are untouched.
- **Fit — his "try to fit in the box", measured with HarfBuzz in Gelasio** (Georgia's metric clone; Georgia itself isn't on this VM, and Gelasio is metric-identical). Georgia has no 600, so the meta's declared weight 600 renders as Georgia Bold on real systems — the meta is measured in the bold face, the conservative case. Serif runs wide, so the meta comes down 12.5px → **11.5px** with tracking tightened `-0.06em` → **`-0.10em`** (still clearly bigger than the old 10.5px fine print), and the desktop-only `@media (min-width: 1212px)` rule widens the five-across tile content box 215.2px → **218.8px** (grid gap 6px → 4px, tile side padding 8px → 6px).
- **Measured fits against the 218.8px box:** value worst "+$1,234.56" @34px bold = **182.5px**; trading-day "2026-12-19" @30px = **160.3px**; #pnl composite worst "+$1,234.56 (+1234.56%)" @24px = **214.7px** (arrow span measured in its fallback face; the screenshot's actual "+$726.98 (+726.98%)" = 191.8px); meta worst "Listings only · next day Dec 20, 12:00 AM PT" @11.5px = **211.0px** (7.8px spare), "62 riders · vs +$49.60 at the flat +8% line" 194.3px, "Realized +$734.95 · open -$7.97" 165.4px, worst pnl-split "Realized +$1,234.56 · open -$1,234.56" 180.3px. The one-line rule stands throughout: nowrap, no ellipsis, no clipped numbers. Stacked layouts under 1212px (two-up 981–1211px, one-up ≤640px) are unchanged — their tiles are far wider.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~7:38 PM PT — Meta regular + bigger, tiles bigger (Matt's word)

Matt, adjusting the sub-lines he just had enlarged: "don't make the text bold below and maybe make it bigger but make the tiles bigger?" Site-only (`public/styles.css`); the runner, app.js and index.html are untouched.

- **Meta sub-lines:** `.stats .meta` drops the bold — **weight 400 (regular Georgia)**, size up 11.5px → **13px**, tracking `-0.10em` → `-0.08em`, color stays `var(--ink-soft)` so the lines still read clearly at regular weight.
- **Tiles bigger (his alternative to squeezing):** base tile padding rises to **20px 16px 18px** (from 16px 12px 14px), so tiles are visibly roomier at every width. In the five-across zone (`@media (min-width: 1212px)`) the `.stats` row breaks out of the 1180px main column: `width: min(1400px, calc(100vw - 32px))`, centered via `margin-left: 50%` + `transform: translateX(-50%)`. Grid gap and tile side padding scale fluidly with viewport width (`clamp()`), so the tile content box starts at exactly today's 218.8px at a 1212px viewport (gap 4px / sides 6px — the old squeeze) and grows to **236.4px** once the row reaches its 1400px cap at a ≥1432px viewport (gap 12px / sides 16px). Sample points: 224.2px at 1280px viewport, 231.1px at 1366px.
- **Fit, measured with HarfBuzz in Gelasio-400 (regular face), calibrated against the 7:32 PM build's known figure** (listings line at 11.5px bold shapes to 211.0px, matching): at 13px / 400 / `-0.08em`, "Listings only · next day Dec 20, 12:00 AM PT" = **212.1px**, "62 riders · vs +$49.60 at the flat +8% line" = **193.8px**, "Realized +$1,234.56 · open -$1,234.56" = **181.4px** — 6.7px spare against the narrowest box (218.8px), 24.3px at full width. Values unchanged (bold Georgia); the #pnl composite worst (214.7px) still fits the 218.8px floor. One-line rule stands: nowrap, no ellipsis, no clipped numbers.
- **Unchanged:** labels stay sans/lime; mobile stacking stays (two-up 981–1211px, one-up ≤980px / ≤640px) — at those widths the bigger base padding just makes the stacked tiles roomier.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~7:41 PM PT — SOL added to the market ticker strip (Matt's word)

Matt screenshotted the market ticker strip (BTC $46,455.00 ▼ -0.79% 24h · ETH $1,546.20 ▼ -0.56% 24h, verdict on the right) and said: "Add the SOL price as well." Site-only (`public/index.html`, `public/app.js`); the runner and styles.css are untouched.

- **The change:** a third ticker item sits after ETH — lime "SOL" label, price, and the 24h move with the same ▲/▼ arrow and green/red tone — using the identical markup shape and classes as the BTC/ETH items (`ticker-sol-price` / `ticker-sol-change`). In `renderTicker`, SOL is painted by the same `paint()` helper from the same `find("SOL")` watchlist lookup; if SOL ever fell out of the watchlist it would show the same "—" fallback BTC/ETH get. No CSS change was needed: the strip is flex-wrap with shared item classes, so the new entry inherits the typography/spacing and wraps on mobile the same way the strip does today.
- **Data source (unchanged):** the strip is render-only over `state.watchlist` — the top-30 non-stable coins by market cap from the /api/market feed (CoinGecko, CoinPaprika fallback) that the runner ranks each tick. SOL was already in that watchlist (checked live at build time: rank 22, $59.23, −0.29% 24h), so no coin id or request list had to change anywhere; the price is the live feed value, never hardcoded.
- **Verdict unchanged:** the right-side "Market today" line is computed from BTC only in `renderTicker` — that code is untouched, and adding SOL does not feed into it.
- **Tests:** repo 125/125 — no test asserts ticker markup, so no test changes were needed.

## 2026-12-19 ~7:48 PM PT — Correction: stat tiles back to Fraunces, Georgia was a misread (Matt's word)

Matt compared a Dec 18 screenshot of the tiles against the live page and said: "this font looks different then". He was right — the serif he liked and asked to "return" was the tiles' original serif, **Fraunces** (the same face as the "Day Dip" title), not the Georgia the 7:32 PM build switched to. Georgia is reverted. Site-only (`public/styles.css`, `public/index.html`); the runner and app.js are untouched.

- **Values:** `.stats .stat` returns to the pre-Georgia treatment — `"Fraunces", Georgia, serif` at **weight 560** with the base rule's `-0.03em` tracking, i.e. exactly what the tiles rendered before push70 (the base `h1, h2, .stat, .clock` rule was never changed; push70's scoped Georgia/700 override is what moved them). Sizes unchanged (34px, #pnl 24px, trading-day 30px).
- **Meta sub-lines:** Fraunces too, keeping the 7:38 PM spec — **regular weight 400**, near-primary `var(--ink-soft)`, nowrap — at **12.5px** with `-0.10em` tracking (see fit below for why not 13px).
- **Font loading:** the Google Fonts URL in `index.html` gains the Fraunces 400 instance (`9..144,400`). With only the 560/650 faces loaded, a `font-weight: 400` request would have matched the 560 face — the meta would still have rendered semi-bold. One preservation pin: `.stats .pnl-pct { font-weight: 560; }`, because font matching would otherwise drop the P&L percent span from the 560 face it renders today to the new 400 face.
- **Everything else from the 7:38 PM build stays:** bigger tiles (base padding 20px 16px 18px), the ≥1212px breakout row (cap 1400px, centered), labels sans/lime, one-line rule, mobile stacking.
- **Fit, measured by real shaping (HarfBuzz) in the actual Fraunces woff2 the site serves** (variable font, wght set per use, opsz = font size): Fraunces runs wider than Georgia — the meta at 13px measured **241.3px** for the listings line, past even the 236.4px full-width box. Levers first, per the standing order: the five-across clamps are nudged (row margin `100vw − 32px` → `100vw − 16px`; gap floor 4px → 2px; side-padding floor 6px → 4px; caps unchanged), lifting the narrow-end content box 218.8px → **227.6px** (236.4px at the cap, unchanged; 231.3px at 1280px, 236.0px at 1366px). That still left 13px ~14px over, so the meta lands at **12.5px** (≥ the 12px floor) with tracking back to `-0.10em`. Measured fits at the landed spec: listings worst "Listings only · next day Dec 20, 12:00 AM PT" = **221.3px** (6.3px spare at the narrow end, 15.1px at full width), riders worst **216.3px**, pnl-split worst **186.3px**. Values in Fraunces 560: "+$1,234.56" @34px = **160.8px**, "2026-12-19" @30px = **141.9px**, #pnl composite worst = **205.0px** (arrow in its DejaVu fallback face — Fraunces has no ▲ glyph, same as before). One-line rule intact: nowrap, no ellipsis, no clipped numbers.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~8:01 PM PT — Meta to 15px, tiles grow to fit (Matt's word)

Matt on the 12.5px Fraunces meta: "Still looks so small make it bigger please and still doesn't look like the right font but ok." Offered a fork (15px with the longest lines wrapping vs 14px staying one-line), he answered: "Do the 15 px bigger make the tiles bigger to fit." Site-only (`public/styles.css`); the runner, app.js and index.html are untouched.

- **Meta sub-lines:** `.stats .meta` goes 12.5px → **15px** — Fraunces, regular weight 400, `-0.10em` tracking, `var(--ink-soft)`, nowrap, all unchanged but the size. No wrapping is the solution anywhere: the one-line rule stands at every width (nowrap, no ellipsis, no clipped numbers).
- **Tiles bigger (the lever he named):** the stats row's 1400px cap is **gone** — in the five-across zone the row now runs to `calc(100vw - 16px)`, centered as before. And five-across only applies where it can hold the bigger text: the breakpoint moves 1212px → **1660px**, the first width where each tile's content box reaches ~285px at the base gap (12px) and side padding (16px) — content is **285.2px** at 1660px and grows ~0.2px per extra viewport px (337.2px at 1920px).
- **New middle tier:** 981–1659px now runs the stats **three-across (3 + 2)** inside the 1180px main column (replacing the two-up tier), with tile side padding trimmed to 10px — content **286.3px** at a 981px viewport, **363.3px** once the column caps. Tiles in a row stay equal height (grid stretch). One-up tiers are unchanged (≤980px, ≤640px), plus a new ≤400px side-padding trim (10px) so small phones keep the fit: **278px** content at a 320px viewport.
- **Fit, measured by real shaping (HarfBuzz) in the actual Fraunces woff2 the site serves** (wght 400, opsz = 15, conservative letter-spacing count — same method that reproduced the last build's figures to 0.1px): at 15px, "Listings only · next day Dec 20, 12:00 AM PT" = **265.5px**, "62 riders · vs +$49.60 at the flat +8% line" = **259.5px**, "Realized +$1,234.56 · open -$1,234.56" = **223.5px**. Every tier's content box clears the longest line with margin — the tightest point on the whole page is five-across at exactly 1660px (285.2px box vs the 265.5px line, 19.7px spare). Values unchanged (Fraunces 560, 34px / #pnl 24px / day 30px); their worst case, the #pnl composite at **205.0px**, fits every tier.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~8:08 PM PT — Tiles back to the smaller size, 15px meta kept, clipping accepted (Matt's word)

Matt on the grown-tile layout from the 8:01 PM build: "you are right the tiles are too big go ahead and return it back to the other size tiles and if the wording cuts off that is fine then." Site-only (`public/styles.css`); the runner, app.js and index.html are untouched.

- **Geometry reverted to exactly the push73 state:** base tile padding 20px 16px 18px; the ≥1212px breakout row `min(1400px, calc(100vw - 16px))` with its fluid gap/padding clamps (content box ~227.6px at a 1212px viewport, 236.4px at ≥1432px); two-across at 981–1211px; one-across below. The 15px build's wide-viewport five-across block, its three-across (3 + 2) middle tier and the small-phone padding trim are removed. Verified by diff against the styles.css at commit 9c31050: geometry is byte-identical to that state.
- **Meta stays 15px:** `.stats .meta` keeps Fraunces, regular weight 400, `var(--ink-soft)`, `-0.10em` tracking, nowrap — Matt still wants it big. At the restored geometry the longest sub-lines (listings 265.5px, riders 259.5px at 15px) exceed the ~227.6–236.4px content box and **clip at the tile edge** — explicitly accepted by Matt in the words above.
- **Clean cut:** `.stats article` gains `overflow: hidden` so an over-long line slices straight at the tile's inner edge — no ellipsis, no spill over the border, no layout push. Values (Fraunces 560 at 34px / #pnl 24px / day 30px) and the sans/lime labels are unchanged, and the Fraunces 400 font instance in index.html stays.
- **Tests:** repo 125/125 — no test asserts tile typography or geometry, so no test changes were needed.

## 2026-12-19 ~8:11 PM PT — Meta lines go sans, 16px, wrapping allowed (Matt's word)

Matt on the 15px Fraunces meta: "No its fine to wrap now make it bigger I can't read that font." The serif sub-lines were hard for him to read, so legibility wins over the one-line rule. Site-only (`public/styles.css`); the runner, app.js and index.html are untouched.

- **Meta sub-lines:** `.stats .meta` switches from Fraunces to the page's **Outfit sans stack** (`"Outfit", "Avenir Next", "Segoe UI", sans-serif` — the same stack the rest of the UI uses) at **16px**, regular weight **400** (his standing "don't make the text below bold"), full-strength **`var(--ink)`** (up from `--ink-soft`), line-height **1.35**, and `white-space: normal` — wrapping inside the tile is allowed again, so nothing clips. The `-0.10em` serif tracking goes with the serif. The combined nowrap rule now covers `.stats .stat` values only.
- **Untouched:** tile geometry stays exactly the push73/75 layout (base padding 20px 16px 18px; ≥1212px breakout row; two-across 981–1211px; one-across below) — no layout, padding, or breakpoint changes in this build. Tile values stay Fraunces 560 (he likes those big); labels stay sans/lime.
- **Tests:** repo 125/125 — no test asserts tile typography, so no test changes were needed.

## 2026-12-19 ~8:15 PM PT — Trading Day tile gains a Today / era line (Matt's word)

Matt screenshotted the TRADING DAY tile and said: "Keep the date. Can we have a way to either show per day profit here and the date range we've been trading before a reset or something?" Site-only (`src/tradingDay.ts`, `public/app.js`, `public/index.html`); the runner is untouched.

- **New line:** a third meta line in the Trading Day tile (`#era-meta`, under `#run-meta`), same `.meta` styling (Outfit 16px, regular, wrapping allowed). The big date value and the "Listings only · next day …" line are unchanged. Rendered shape: `Today +$106.10 · Since Dec 19 · Day 1`.
- **Today's profit:** current official equity (view.equity) minus the official equity at day start, computed from the ADJUSTED equity curve the chart already uses — the baseline is the last curve point at or before today's 00:00 PT. When the book started today there is no pre-midnight point, so the era's first point is the baseline and Today equals the total P&L — correct for a fresh book (verified live at ship: Today +$106.10 = official totalPnl, to the cent).
- **Era range:** "Since {Mon D} · Day {N}" — the era starts at the first equity-curve point's Pacific date (the reset/start moment; the curve keeps its first point when trimmed) and N counts calendar days from that date to today inclusive (start day = Day 1). The view payload carries no explicit book-start field (checked live 2026-12-19); the raw state's `createdAt` exists in the /book payload and exactly matches the first curve point's timestamp, so the curve is the same moment read from the official surface.
- **Implementation:** pure `eraSummary(curve, currentEquity, now)` in `src/tradingDay.ts` (bundled to `/lib/tradingDay.js`, imported by app.js), rendered in a try/catch so it can never take down the stats render. Empty curve renders the placeholder `Today — · Since {today} · Day 1`.
- **Tests:** repo 130/130 — new `test/tradingDay.test.ts` (5 cases: empty curve, fresh-book baseline, midnight-boundary baseline, pre-midnight fallback, month-boundary day count with a negative today), registered in package.json.

## 2026-12-19 ~8:28 PM PT — Banked realized: a trade counts only once its exit check lands (Matt's word)

Matt watched the realized number jump and then give money back (NIKUMARU's +$22.84 appeared, then vanished when its exit quote landed no_route) and asked for "a number that I know won't move and is like what I earned." Runner view layer + site; the paper book, its state and its trading are never touched.

- **PENDING classification (runner `applyExitVerification`):** a closed Solana trade now resolves three ways. FAILED — its quotes show buy no_route, sell no_route, or sell gap ≤ −90%: flagged `flipReal: false`, held out, exactly as before. CONFIRMED — a sell-quote record exists and the trade is not failed (status ok, or status error = a landed verdict of unmeasured, counted per the standing unmeasured-is-not-false semantics): counts in the official numbers permanently. PENDING — no sell-quote record exists yet: held out of realized / cash / equity / totalPnl, the ride-lane summary, and the equity curve (same cumulative step-down mechanism as failed closes) — but flagged `verifyPending: true`, NOT `flipReal: false`, and totalled in the new view fields `pendingVerifyCount` / `pendingVerifyUsd`. Suspect trades keep quarantine precedence and are never counted as pending. EVM-chain trades have no quotes by design and are out of the system entirely: they count at close, never pending.
- **The flicker is gone by construction:** realized can no longer count a gain and take it back — a trade enters it only when its check has resolved, and a confirmed trade never un-confirms. Realized still moves down when a confirmed trade closes at a real loss; that is earnings truth, not flicker.
- **Site:** the realized figure reads `view.realizedPnl` as before (banked automatically). The footer raw line appends "· {signed $} in {n} trade(s) still being checked" when pendingVerifyCount > 0, and the raw "including everything" sums add the pending amount back so the raw book still reconciles. The Scorecard's `splitRecord` gains a `pending` bucket: pending trades are excluded from its official tallies and the official-record line enumerates "trades still being checked" among the exclusions (the scorecard ride-lane line, computed from the official bucket, excludes them too).
- **Tests:** runner `test-exitverify.mjs` 54/54 (scenario A re-based: the no-quote Solana trade is now the pending case; new scenario D covers events-booked-but-quote-unlanded, error-quote confirmation, the pending rider, the EVM never-pending case, and suspect precedence) and every other runner harness green. Repo 131/131 (new splitRecord pending case in `test/scorecard.test.ts`).
- **Live at ship:** /book official realized +$55.11 with unroutable 17 / +$58.29 — unchanged from before the deploy, pending 0 (every closed trade in the current book already has its sell quote; pending appears only in the seconds between a sell booking and its quote landing). /livebook verified untouched: wallet connected, armed false, mode paper.

## 2026-12-19 ~11:27 PM PT — Partial sweep amounts: enter how much profit to take (Matt's word)

Matt on the USDC sim strip: "I'm going to have to be able to enter an amount because I don't want to take it all as I need it to trade." Both sweep buttons (paper sim + real live lane) now take a USD amount; the unswept rest of the realized profit stays in the wallet as trading funds. Runner + site.

- **Runner (`sweep-usdc` intent):** accepts an optional `amountUsd`. Missing/invalid (not a finite number > 0) → the previous behavior, sweep the full sweepable. A valid amount → target = min(amount, sweepable), still capped by the wallet's SOL balance minus the 0.02 SOL gas reserve; a capped or clamped sweep takes what fits and the result message states the amount actually swept (a requested partial reads "partial amount — $Y of realized profit stays in the wallet to trade with"; a balance cap keeps the existing "partial — the wallet balance limited the sweep" wording). Principal is never swept — sweepable is still realized-profit-only. Bookkeeping already accumulated partials (`sweeps[]`, `totalSweptUsd`); /livebook `sweepableUsd` drops by exactly the swept amount.
- **Site — paper sim strip:** a USD amount input beside the "Take profit → USDC (sim)" button, prefilled with the current sweepable and re-prefilled whenever the sweepable changes (never while Matt is typing in it). Empty/invalid/≤ 0 → the input flashes a red outline and nothing sweeps — no silent sweep-all. Amount > sweepable → clamped. The confirm names the actual amount; partial sweeps accumulate in the existing localStorage sim state and the input re-prefills to the remaining sweepable. Button still disabled at $0.00 sweepable.
- **Site — live test section (armed branch only):** the same amount input beside the real button, prefilled with the live sweepable; the click sends `sweep-usdc` with `amountUsd` set to the entered (clamped) amount and the outcome line shows what the runner actually swept. Disarmed rendering unchanged.
- **Shared math:** pure `clampSweepAmountUsd(requested, sweepable)` in `src/scorecard.ts` (valid → min(requested, sweepable) rounded to cents; invalid or nothing sweepable → 0 = "no sweep, flag the input"), used by both site flows; the runner applies the same rule server-side.
- **Tests:** runner `test-live.mjs` 55/55 (new scenario K: exact partial, sweepable drops by the swept amount, over-amount clamps, zero/negative/non-number/null all fall back to the full sweep, disarmed partial refused with zero side effects); all other runner harnesses green. Repo 137/137 (6 new clamp cases in `test/scorecard.test.ts`).
- **Live at ship:** runner deployed with WALLET_KEY preserved — /livebook wallet connected, armed false, mode paper, sweepable $0; /book sane (equity $216.77, realized +$116.27, pending 0).

## 2026-12-20 ~12:34 AM PT — Sim sweep drops the Cash tile (Matt's word)

Matt swept $25 in the USDC sim and asked: "If I take money out shouldn't the cash go down or?" — the sim was display-only, so his Cash tile still read $116.76. He tapped "Make the sim drop the cash tile when I sweep." Site-only (`src/scorecard.ts`, `public/app.js`, `public/index.html`); the runner, the paper engine, its state and its trading are untouched.

- **Adjusted tiles (paper mode only):** when the sim's `totalSwept` > 0, the headline tiles show the book AS IF the swept profit had already left it. Cash = view.cash − sweptShown; Equity = view.equity − sweptShown; Total P&L is recomputed from the adjusted equity (adjusted equity − startingBalance, $ and % both) so the row reconciles — equity = $100 start + total P&L. One clamp, applied identically to both tiles: **sweptShown = min(totalSwept, view.cash)** — the equity − cash identity (open positions' value) never changes and no tile can go negative.
- **What does NOT move:** the Total P&L meta line ("Realized +$X · open +$Y") stays the historical record — realized is what was earned; sweeping doesn't un-earn it. The equity CHART and the footer raw line keep the official un-swept book record, unadjusted.
- **Era line:** the Trading Day tile's `eraSummary` now receives the ADJUSTED current equity, so its "Today" figure matches the tiles.
- **Implementation:** pure `simAdjustedFigures({cash, equity, startingBalance}, totalSwept)` in `src/scorecard.ts` (bundled to `/lib/scorecard.js`) returns {cash, equity, totalPnl, sweptShown}; zero/negative/non-finite swept totals are the identity. `render()` in app.js applies it in paper mode only (mode resolved exactly as `paintMode` resolves it); in Live Test mode the raw view figures render and the sim strip is hidden anyway. A sim sweep or reset-sim now re-renders the whole account (`showAccount()`), not just the strip, so the tiles move the moment he sweeps.
- **Copy:** the sim strip note no longer claims a sweep "never moves cash, equity, or positions" — it now reads "Rehearsal only: the paper engine is untouched — the Cash and Equity tiles show the book as if the swept profit had already left it." (both the static index.html line and the dynamic note in app.js, including the "Swept …" variant).
- **Tests:** repo 143/143 — 6 new `simAdjustedFigures` cases in `test/scorecard.test.ts` (identity at zero, equal cash/equity drop with P&L following, tile identity preserved, clamp at cash, negative/NaN/Infinity swept = no sweep, cent rounding).

## SOL readings on the Cash and Equity tiles (2026-12-20, Matt's word ~9:25 AM PT)

Matt: "attach my amount in cash and equity to the SOL price as well so get a fair assessment." Site-only change: the Cash and Equity tiles each gained a meta line reading "≈ X.XX SOL @ $YY.YY" — the displayed dollar figure converted at the current SOL price (the watchlist quote the ticker strip already paints). Rationale, in Matt's own Dec 19 framing: a live bankroll sits in SOL, so the dollar tiles drift with SOL's price even when nothing trades; the SOL figure strips that drift out — if the SOL amount grows, the book actually earned. Computed from the DISPLAYED figures (sim-adjusted in paper mode, raw in Live Test mode) so the line always agrees with the tile above it; no usable SOL price → the line stays blank, never a made-up number. Pure helper `solEquivalent(usd, solPriceUsd)` in `src/scorecard.ts` (null on missing/non-finite/non-positive price); painted in app.js `render()` via `paintSol`. No runner, engine, or trading change.

## Potential total on the Total P&L split line (2026-12-20, Matt's word ~9:30 AM PT)

Matt screenshotted the Total P&L tile ("Realized +$202.61 · open +$43.00") and asked for a Potential Total amount. The split line now reads "Realized +$X · open +$Y · Potential total +$Z", where the potential total is realized + open from the official state figures — what the book would stand at if every open position closed at its current mark. The tile figure above the line stays the sim-adjusted one in paper mode; the split line (including the new sum) stays the official record, consistent with how the line already behaved. Site-only (app.js render + index.html placeholder); no tests cover the split-line string; suite still 146/146.

## Daily record section (2026-12-20, Matt's word ~9:48 AM PT)

Matt screenshotted the Trading Day tile and asked: "please make a tab that records each days data like P/L and whatever else you want to do by dates." New collapsible "Daily record" section after the Equity card (same Hide/Show pattern, key `daily`): one row per Pacific calendar day, newest first — date + era Day N, the day's official P&L (large, colored), then "End equity $X · N closed · W–L · realized $Y" plus a riders segment when the day had official rider closes. Day P&L and end equity come from the official (adjusted) equity curve — each day measured from the previous day's last point, the first day from the curve's first point (the starting balance) — so the rows sum to the era's total move; point-less days carry equity forward at $0. Trade counts/realized include ONLY official trades (suspects, NO EXIT, and still-being-checked excluded), matching the Scorecard. Pure `dailyLedger(curve, trades, now)` in `src/tradingDay.ts`, 4 cases in `test/tradingDay.test.ts`; the caller (app.js `renderDaily`) does the official filtering. Site-only; no runner or engine change.

## USDC sim state moved to the server (2026-12-20, Matt's word ~1:52 PM PT)

Matt swept $25 in the sim on his computer, then asked from his phone "What happened to my usdc?" — the sim state lived in each browser's localStorage, so the phone showed $0. He approved: "Move the sim USDC to the server so it follows me."

- **Runner:** new D1 key `papersim` = {totalSwept, last: {amountUsd, at} | null} (default {0, null}). GET /book now carries a top-level `paperSim` field alongside view/state (neither altered). Two new book-key-gated intents, both touching ONLY the papersim key: `sim-sweep` {amountUsd?} — sweepable = max(0, official realized (present() + exit verification, exactly as /book computes it) − totalSwept); a valid amount > 0 sweeps min(amount, sweepable), missing/invalid sweeps the full sweepable; nothing sweepable → clean no-op result; a real sweep rounds to cents and stamps `last`. `sim-reset` zeroes it. A book `reset` also clears papersim — a fresh book starts with nothing swept (the same outcome the old localStorage clamp produced).
- **Site:** all localStorage `daydip-paper-usdc` reads/writes removed. The strip renders from the latest /book payload's `paperSim` (module-level `paperUsdc`, refreshed in applyBookPayload); the sweep button POSTs `sim-sweep` with the entered amount through the existing sendIntent/book-key flow (amount input, clampSweepAmountUsd validation, and the confirm naming the exact amount all unchanged), and reset-sim POSTs `sim-reset`; both re-render the whole account from the response payload. Everything else about the strip is unchanged — paper-mode only, simAdjustedFigures still adjusts the displayed Cash/Equity tiles from totalSwept, sweepable still paperSweepableUsd(realized, totalSwept).
- **Seed:** papersim was seeded with Matt's real sim state at ship time — he clarified he had swept $25 AND another $5, so totalSwept = 30, last = null (no verified timestamp for the $5 sweep, so no last-move note until his next sweep).
- **Tests:** repo 150/150 (scorecard helpers untouched). All runner harnesses green (tick, exitverify 78/78, live 55/55, fliptest, screen, stops, intent, shadow) plus a harness-only papersim check: default served on /book, wrong key 401 on both intents, no-profit sweep is a clean no-op, seeded state served back, sim-reset clears without touching the book, book reset clears papersim. The live lane's real sweep is untouched; /livebook verified unchanged after deploy (armed false, mode paper, wallet intact).

## Exit watchdog: sell while a real exit still exists (2026-12-20, Matt's word ~3:57 PM PT)

Matt asked why the flip-test loses money, got the breakdown, and said "Wire the exit watchdog." The flip-test record at real Jupiter quotes: **take-profit exits were 28 trades / 0 stuck / +$200.75, but stop-loss exits were 73 trades / 59 stuck (81%) / −$651.33** — by the time the feed price falls to the −4% stop, the pool is already dead and the real exit quote is $0, so a live flip would lose the whole $10 where the paper book books −$0.40. The watchdog sells a position EARLY, while a real exit route still exists but is dying.

- **Scope:** open positions on **Solana only** (coinId prefix `solana:`), **non-riders only** — riders keep their trailing-line exits untouched.
- **Trigger:** the runner re-quotes the real token→SOL exit for the position's full qty (the existing shadow-quote helpers, slippageBps 100, same decimals handling). Quote status **ok AND gapPct ≤ −50%** against the position's current paper mark → the position sells immediately at market through the engine's normal sell path with the new reason **`exit_watchdog`** (site label "Exit watchdog"). A **no_route or errored quote is NOT a watchdog sell** — a dead route stays for the normal rules and the NO EXIT accounting. Quote failures never throw into the tick.
- **Placement:** a new runner pass `exitWatchdog` inside the tick, **after** applySnapshot's risk exits and **before** the entry screen / auto-buy, so watchdog proceeds are in cash before refill buys. At most **6 positions quoted per tick**, in book order. Tick-only, like the other exit rules: the intent path's post-trade pass is read-only accounting over stored events, and a state-mutating pass there would sell positions an intent opened seconds earlier and swallow their buy events in the diff — the 60-second tick gives full coverage.
- **Log:** each watchdog action appends {at, coinId, symbol, gapPct, pnlUsd, proceedsUsd} to the new D1 key `watchdog` (capped at 200). Public **GET /watchdog** returns {items, summary: {count, totalPnlUsd}}.
- **Engine/site:** `ExitReason` gains `exit_watchdog` (src/types.ts); `sellPosition` gains an optional reason parameter (default `manual`, so the manual sell path is byte-identical); app.js REASONS gains "Exit watchdog" so closed-trade rows and cards label the reason.
- **Tests:** new runner harness `test-watchdog.mjs` — 25 checks (gap −60 sells + logs, gap −30 holds, no_route holds, Jupiter down holds and the tick completes clean, rider at −60 held and never quoted, BSC position held and never quoted, 8 in-scope positions → exactly 6 quoted/sold per pass). All other runner harnesses green (exitverify 78/78, fliptest 42/42, live, screen, stops, shadow, tick, intent); repo suite 150/150. The entry screen, flip-test, live module, and settings are untouched.

## Stuck-loss accounting: NO EXIT trades count −$10 in the official record (2026-12-20, Matt's word ~3:59 PM PT)

Matt, after the flip-test explainer: "make sure we take into consideration any losses because I was wondering why I had none." Shown the mechanism — a closed Solana trade whose exit verification FAILED (no route back to SOL, or sell gap ≤ −90) was held OUT of the official record entirely, contributing $0, so its real loss vanished — he tapped **"Count stuck exits as full −$10 losses in the official record."**

- **Rule (runner view layer only — stored state and engine trading untouched):** a FAILED ∧ ¬suspect trade now contributes **−costUsd** to official cash / equity / realizedPnl / totalPnl. The per-trade headline adjustment in `applyExitVerification` changed from −pnlUsd to −(pnlUsd + costUsd); the equity curve steps down by pnl + cost at each failed close. New view field **`unroutableLossUsd`** = Σ costUsd over failed ∧ ¬suspect trades; `unroutableUsd` keeps its old meaning (the failed trades' paper P&L sum) for the raw-line math.
- **Unchanged:** suspects keep quarantine precedence (counted once, there); PENDING trades still sit at $0 until their verdict lands (then confirmed as before, or −costUsd when the verdict is FAILED); EVM-chain trades still count at close (UNMEASURED split untouched); the ride-lane summary is still computed over unfailed trades — no −stakes in that line, on either the runner or the site.
- **Site:** `splitRecord()`'s official bucket now INCLUDES failed Solana trades as copies tallied at pnlUsd = −costUsd / pnlPct = −100 (a loss); the `noExit` bucket keeps them at raw paper figures for the explanatory lines. The Scorecard official line no longer lists no-exit trades as excluded — it appends "including N no-exit trades counted at full stake (−$X)". The NO EXIT card note now says the trades count at full stake. `renderDaily`'s official filter includes failed trades with the same −costUsd override, so the Daily record matches the headline. The footer raw line adds `unroutableLossUsd` back in its "including everything the paper book booked" reconstruction and words the no-exit part as full-stake losses (paper figure shown for contrast).
- **Live before/after (2026-12-20 ~4:06 PM PT, same failed set in both reads — 88 trades, unroutableUsd +$171.12, pending 0):** cash $294.81 → **−$585.19** · equity $381.20 → **−$498.80** · realized +$274.81 → **−$605.19** · totalPnl +$281.20 → **−$598.80**. The drop is exactly **$880.00 = 88 × $10 stakes** (unroutableLossUsd), and the after-payload reconciles to the cent: raw cash $465.93 − (171.12 + 880.00) = −$585.19; raw non-suspect realized $445.93 − $1,051.12 = −$605.19. The official record is now the live-equivalent truth: at real fills this book would be underwater — which is the number the fine-tuning now works against.
- **Tests:** runner `test-exitverify.mjs` **93/93** — new Scenario G (failed +$0.80-on-$10 trade contributes −$10; curve point steps down by pnl + cost; failed rider takes −$10 in the headline but stays out of the ride lane; pending still $0) plus recomputed expectations in scenarios A/E/F and one in A where the steeper step-down trips the first-point spike suppression (stored curve untouched). Repo suite **151/151** — new splitRecord case (failed trade at −costUsd/−100% in official, counted as a loss) and updated partition/reconciliation expectations. All other runner harnesses green (tick, intent, shadow, stops, screen, fliptest, live, watchdog).

## Era line: "Today" hides when it just repeats the Total P&L tile (2026-12-20, Matt's word ~4:45 PM PT)

Matt, looking at the $200 book on Day 1: "I see a double $34" — the era line's "Today +$X" was the same figure as the Total P&L tile, because on Day 1 of an era today IS the whole era. He tapped "Hide the era line's 'Today' when it matches the tile."

- **Rule (site only):** `eraSummary` (src/tradingDay.ts) takes an optional 4th argument, the displayed total P&L, and returns `todayEchoesTotal` — true when today's P&L matches that total to the cent (same rounded cent). app.js passes `fig.totalPnl` (the tile figure, sim-adjusted in paper mode) and renders the era line as "Since {date} · Day {n}" with no Today segment when the flag is set; the null-today placeholder and the normal "Today +$X · Since … · Day n" forms are unchanged. The Daily record row and the Equity chart's all-time line still show their figures — Matt named only the era line.
- **Tests:** repo suite gains one eraSummary case (match to the cent incl. same-cent rounding, mismatch, no total passed, empty curve). Display-only; no book, runner, or settings change.

## Watchdog tightened to the −50%..−90% band (2026-12-20, Matt's word ~4:48 PM PT)

The watchdog's first three live fires were all quoted already past the point of no return — DOOMCAT −99.95%, MISANTHROPIC −99.99%, X −96.30% — so their paper sells (+$5.16 / +$0.42 / $0.00) all verified NO EXIT and count −$10 each under the stuck-loss accounting. Matt: "Tighten the watchdog to −50% to −90% only."

- **Runner change (worker.ts):** new constant `WATCHDOG_GAP_DEAD_PCT = -90` — the same floor exit verification uses. The watchdog now fires only when the exit quote's gap is in **(−90, −50]**: deep enough to be dying, alive enough to pay. At or below −90 it no longer sells; the position stays for the normal rules (stop / max-hold) and the NO EXIT accounting, instead of booking a paper gain verification reverses. Everything else unchanged (Solana non-riders only, 6 quotes/tick, tick-only, log at GET /watchdog).
- **Accounting cross-check (Matt asked ~4:49 PM PT, "did we account for this somewhere? It needs to minus when there is a loss"):** yes — the three dead watchdog trades already minus in the official record: at the post-deploy check the book showed unroutable 3 trades, paper +$5.58, counted loss $30.00, official realized +$62.91 (i.e. the headline carries them at −$30, not +$5.58). The watchdog log's own summary still shows raw paper figures — it is an action log; the official record is the /book view.
- **Tests:** test-watchdog 31 checks (new Scenario H: gap −95 held + nothing logged; Scenario I: gap −85 sold + logged). All other runner harnesses green (exitverify 93/93, fliptest, live, screen, stops, tick, intent, shadow). Deployed and verified live ~4:51 PM PT: health ok, tick advancing, watchdog log intact (3 historical items), /livebook still disarmed with the wallet intact.

## EVM verification — Paraswap measurement for the EVM chains (2026-12-20, Matt's word ~5:53 PM PT)

Matt, offered Solana-only vs keep-five vs keep-five-and-build: "Keep five chains, build the EVM verification." The EVM chains (eth, bsc, base, robinhood) now get the same measurement stack as Solana, through Paraswap (Velora) /prices — quotes only, no /transactions, no wallet, no secret (EVM-PLAN.md). Base re-probed live before the build: the Dec 19 "allowed types" rejection is gone, Base routes normally, so all four EVM chains are measured.

- **Measured set:** solana + eth/bsc/base/robinhood. A new runner section mirrors the Jupiter shadow layer: Paraswap buy/sell quotes land in the same `quotes` doc in the same record shape (status, gapPct, roundTripCostPct/Status, plus a resolved `decimals`), so every downstream system consumes them unchanged.
- **Decimals handling:** Paraswap needs decimals up front and fresh tokens are rarely in its token list, so buy quotes calibrate decimals against the paper price (the quote's own destUSD must imply a price near the feed price — wrong decimals are off by 10x steps); the resolved value is stored on the record and reused by the sell quote. A sell quote implying a price >100x from the paper exit price is marked untrusted (status error), never believed.
- **Entry screen:** EVM candidates get the same round-trip screen (no route in / no route back / round-trip > 25% → refuse for the tick; error → defer; own budget of 6/tick; unreached candidates dropped for the tick). Refusals log to the same screen doc (GET /screen).
- **Exit verification + verdicts + banked realized:** measured-EVM trades enter settleExitVerdicts (flipVerified stamps), the pending holdout, and the −$10 stuck-loss accounting exactly like Solana. **Measurement-era gate:** EVM trades that closed BEFORE the layer deployed (cutoff 2026-12-21T02:01:00Z) were never quoted and keep the legacy treatment (count at close, never pending, shown UNMEASURED) — the runner gates on `isMeasuredTradeAt(coinId, closedAt)` and the site mirrors it in `splitRecord` (`isMeasuredTrade`, same cutoff constant in src/scorecard.ts).
- **Flip-test:** EVM events now open test positions from their Paraswap quotes (gate identical: ok + round-trip ok + ≤25%); dead EVM exits go exit-pending and the retry sweep re-quotes through Paraswap (position carries its resolved decimals). **Watchdog:** EVM non-rider positions are quoted through Paraswap in the same (−90, −50] band.
- **Site:** splitRecord partitions by measurement, not by chain — official/noExit/pending over measured trades; the UNMEASURED line now holds only pre-era EVM closes and unmeasured chains, with matching copy. Repo tests 153/153 (new measured-era split case).
- **Tests:** new test-evm.mjs (15 checks: BSC no_route stamps false + −$10, BSC ok stamps true, ETH no-quote pending, polygon counts/never pending); test-shadow gains a Paraswap stub (ETHCOIN record + EVM screen refusal; down-case error record + 4 defers); test-fliptest Scenario J (EVM position → dead exit pending → Paraswap retry recovery at +$0.91); test-watchdog Scenarios K/L (BSC gap −85 sold, −95 held; Scenario F re-scoped to no-route). Full runner suite green (10 harnesses).
- **Live verification at ship:** deployed ~6:01 PM PT (cutoff above); book reconciled after the era gate (realized back to +$48.40, pending 0 — the brief pre-gate dip was pre-era EVM trades entering pending, fixed by the gate before any of them could strand); /livebook disarmed, wallet intact; screen/quotes EVM records land with the next EVM trades (feed was in a thin stretch at ship time).

## Entry stamps — liquidity / volume / age on every buy (2026-12-20, Matt's word ~6:56 PM PT)

Matt, after watching realized bleed on NO EXIT corpses: "Stamp liquidity on every buy, then decide the floor from data." The entry-pattern analysis (~4:57 PM PT) had found no entry-time signal in the recorded data — but listing liquidity / 24h volume / age at buy time were never recorded per trade, so the one testable hypothesis (thin pools die more) couldn't be measured. Now it can.

- **Fields (position + closing trade):** `entryLiquidityUsd`, `entryVolume24hUsd`, `entryAgeMinutes` — the listing's liquidityUsd / volume24hUsd at buy time, and its age in minutes derived from `listedAt` against the buy time (one decimal). Stamped in `buyNewListing` (src/paper.ts `entryStamp`) from the `ListingBuy` payload; copied onto the trade in `closePosition`; carried through `normalizeState` (loadPositions) so the stamps survive the runner's per-tick reload; `present()` spreads positions, so they surface on /book automatically.
- **Paths covered:** auto-buys (runner `asBuys` passes the listing fields through the screen into the engine) and manual buys (intent path prefers the fresh server-side listing's values, falls back to the client-sent listing). **Not covered:** run-picks / daily-pick buys — MarketCoin carries no liquidity/volume/listedAt, so those positions simply have no stamp (picks are retired; manual run-picks remains a one-off).
- **Never fabricated:** a field is stamped only when the value is actually known and sane (finite, ≥ 0; a `listedAt` in the future yields no age stamp). Missing data stays absent, not zero.
- **Measurement only:** no trading rule, floor, screen threshold, or setting reads these fields. The dataset they build is what the fresh-catch floor decision gets made from.
- **Tests:** repo suite 159/159 — new test/entryStamp.test.ts (6 tests: stamp lands on position, carries onto the closing trade, absent without listing data, unusable values stamp nothing, auto-buy path stamps, normalize round-trip). Runner harnesses all green (tick, intent, shadow, stops, screen, exitverify 93/93, fliptest, live, watchdog, evm 15/15).

## Survivor rule — fresh lane buys only listings aged 30+ minutes (2026-12-20, Matt's word ~6:58 PM PT)

Matt: "Buy survivors only — fresh lane buys listings aged 30 min+." Rationale: pools that die do so in their first minutes; a listing still alive and liquid at 30+ minutes has survived the kill window. The entry stamps (previous section) will measure whether it works.

- **Setting:** `newListingFreshMinAgeMinutes` (Settings, following the newListingFresh* family). **Code default 0 = no minimum** (tests and other books unaffected); **the live book is set to 30** via settings intent after the deploy, verified in /book.
- **Enforcement:** `passesFreshLane` in src/listings.ts — fresh-lane eligibility now requires age ≥ minimum AND age ≤ the existing 2h max. With a minimum set, a listing whose listedAt is still in the future (age unconfirmable) is not eligible. The runner's `listingFilters()` maps the setting through. **Standard lane untouched; manual buys untouched (never gated); entry screen and one-shot rule unchanged.**
- **Expected effect:** eligible fresh coins thin out — the refill to the 10-holdings floor may slow or pause while the book waits for listings to cross 30 minutes. That is the rule working, not a stall.
- **Tests:** repo suite 164/164 — five new boundary cases in test/listings.test.ts (29 min excluded, exactly 30 min included, above-max still excluded, minimum 0 = old behavior byte-for-byte, standard lane unaffected). Runner harnesses all green (tick, intent, shadow, stops, screen, exitverify, fliptest, live, watchdog, evm).
- **Live verification at ship:** deployed ~7:04 PM PT; /book settings show newListingFreshMinAgeMinutes 30; /livebook disarmed, wallet intact; health ok, lastError null, tick advancing.

## Watchdog widened to bail at −25% + reset to $200 (2026-12-21, Matt's word ~5:16 AM PT)

Matt, seeing the survivor era in the negative: "Widen the watchdog to bail at -25%" and "Reset the numbers as well after this change."

- **Survivor era final (closed by this reset):** started $200 on 2026-12-20 ~7:05 PM PT; closed at equity $138.40, realized −$61.60, 16 closed trades. Breakdown: 6 NO EXIT corpses counted −$60.00 (paper +$7.82); verified trading itself was 2 wins +$1.60 and 8 stops −$3.20 = −$1.60 net. Corpse rate 6/16 = 37.5% — worse than the prior era's ~1-in-4, so the survivor rule alone did not drop it. CHCAM (standard lane, $82K liquidity at 2.1 min old, paper rider +50.2%) was a NO EXIT −$10.
- **Runner change (worker.ts):** `WATCHDOG_GAP_FLOOR_PCT` −50 → **−25**. The watchdog now fires when the exit quote's gap is in **(−90, −25]** — sell into a weakening pool while a route still exists, taking a small real loss instead of risking the full $10. At or below −90 the position still stays for the normal rules and NO EXIT accounting. Riders still exempt; measured chains (Solana + EVM) both covered; 6 quotes/tick, tick-only, log at GET /watchdog — all unchanged.
- **Tests:** test-watchdog updated — new Scenario M (gap −30 now sells + logs, previously held), Scenario B re-based to gap −20 held; all other scenarios unchanged. Full runner suite green (watchdog, tick, intent, shadow, stops, exitverify 93/93, screen, fliptest, live, evm 15/15). Build 24 modules, node --check clean.
- **Live verification at deploy (~5:17 AM PT):** deploy success; /health ok, lastError null, tick advancing; /watchdog log intact (3 historical fires); /livebook armed false, mode paper, wallet intact, 0 positions/trades.
- **Reset (Matt's word, after the change):** pre-reset snapshot saved (book + fliptest) to the goal hidden_files pre-reset-snapshot-2026-12-21-watchdog25/. Survivor-era book archived there: cash $118.40, equity $138.40, realized −$61.60, unroutable 6 / $60.00. Flip-test NOT reset (163 closed, 48W–115L, −$503.32, 96 stuck at snapshot). Reset intent executed ~5:18 AM PT: cash $200, equity $200, realized 0, 0 closed, paper USDC sim cleared to $0, settings carried exactly (startingBalance 200, fresh min age 30, five chains, $10 buys, target 10, $20 reserve, mode paper, liveTestBuyUsd 2). **First trades of the new era: seq 2034–2040 at 2026-12-21 5:18 AM PT — first buy SI (Solana)**, then CHEESE, PEPEMAS, CHEESE, WORK, SURPLUS, O — 7 buys on the first tick, cash $130 after.
- **What we're watching:** whether watchdog sells at −25..−90 gaps actually land verified (not NO EXIT), and whether the corpse rate finally drops below the survivor era's 37.5%.

## Re-buys of verified winners (2026-12-21, Matt's word ~6:02 AM PT)

The one-shot rule gains one exception. A coin whose single prior trade in the book closed as a **verified winner** — pnlUsd > 0 with the runner's `flipVerified` stamp true (a real exit route existed) — becomes eligible for **exactly one re-buy**, after a **30-minute cooldown** from that close, and only by passing the lane filters and the live entry screen again like any new buy ($10, same size). A NO EXIT winner (flipVerified false) or an unmeasured winner (no stamp) can never be re-bought; a re-buy that has closed bars a third buy. Re-buy positions and their closing trades carry `rebuy: true` so the lane can be judged separately. Settings: `newListingRebuyVerifiedWinners` (code default off; live book ON) and `newListingRebuyCooldownMinutes` (30). Engine: `rebuyEligible()` in `src/paper.ts`, read by both `autoBuyNewListings` and `buyNewListing`; tests in `test/rebuy.test.ts` (repo 173/173). First live candidate: PEPEMAS (eth), verified +$0.80 close 2026-12-21 5:53 AM PT, eligible from 6:23 AM PT if it reappears in the listings feed.

## Standard-lane 30-minute age floor + fresh $200 reset (2026-12-21, Matt's word ~7:09 AM PT)

The standard lane gains the survivor floor. Setting `newListingMinAgeMinutes` (code default 0; live book 30): a standard-lane listing younger than 30 minutes — including a listedAt still in the future — is not eligible; it must also still pass the $50K liquidity / $10K volume / ≤7-day rules and the entry screen. This reverses Matt's 2026-12-20 "keep it as is" after two identical corpses through the un-floored standard lane: CHCAM (2.1 min old, NO EXIT −$10, 2026-12-20) and RAILGHO (3.1 min old, $57.6K liq / $10.5K vol, paper TP then NO EXIT −$10, 2026-12-21). Engine: `minAgeMinutes` on ListingFilters, applied in `filterListings`' standard branch (`src/listings.ts`); the runner's `listingFilters` maps the setting through; the strategy line on the site now states the floor. Tests: 4 new cases in `test/listings.test.ts` (repo 177/177).

Same instruction, the book was reset to a fresh $200: the Watchdog-25 era closed at equity $205.74, realized −$6.00, 13 closed, 1 NO EXIT (RAILGHO) — carried by DOOMSDAY's still-open rider (+103% mark, never banked). Snapshot: `pre-reset-snapshot-2026-12-21-stdfloor/`. Settings carried exactly (both age floors 30, re-buys on with 30-min cooldown, five chains, $20 reserve, paper mode); paper sim $0; flip-test NOT reset. First buy of the new era: CHEESE (solana), 1,264 min old at entry.

## Held coins priced by live quotes — frozen-marks fix (2026-12-21, Matt's word ~7:52 AM PT)

Matt: "these buys seem quiet." Diagnosis, verified live: every open position showed the exact same price as 40 minutes earlier while the engine ticked and new buys fired. The snapshot priced held coins from the new-listings feed whenever the coin was still listed — and the feed carries the price from when the coin first appeared. The live quotes endpoint (`/api/quotes`) was only consulted for held coins that had dropped OUT of the feed. Proof case: SOLC sat in the book at $0.000727 (+4.57%) while live it was $0.000800–0.000833 (+15–18%, above its +8% take-profit line) — no exit could ever fire. PEPEMAS was the mirror: book −3.79%, live −0.9%.

Fix (runner `loadSnapshot` only; no rule changes): quotes are now fetched for ALL held coins, and because applySnapshot builds its price map in order with quote entries appended after listing entries, the live quote wins for held coins; a missing quote falls back to the listing price. All 10 harnesses pass. Verified live within two ticks of deploy: SOLC closed +$0.80 take-profit, QUE +$0.80, DAUGHTER +$0.80, and three stops that had been frozen (SURPLUS, both CHEESE) closed −$0.40 each — realized −$0.80 → +$0.40, equity $201.08.

## Re-buys stake $15 (2026-12-21, Matt's word ~8:41 AM PT)

At Matt's ask for a recommendation (verdict given: $15, one notch — re-buys are the best-filtered entries in the book, but the record was 4 closes and re-entries pay up +25-40%), re-buys now stake their own size. Setting `newListingRebuyBuyUsd` (code default 10; live book 15): in `autoBuyNewListings` a candidate already in seenListingIds (i.e. the one allowed re-buy of a verified winner) stakes $15; first buys keep `newListingBuyUsd` ($10). The cash-reserve check is now per-candidate with that candidate's stake and skips rather than breaks, so an unaffordable $15 re-buy never blocks an affordable $10 first buy later in the same list. TP on a re-buy is +$1.20, stop −$0.60, NO EXIT tail −$15. The strategy line on the site states the re-buy stake and cooldown. Tests: 3 new in `test/rebuy.test.ts` (repo 180/180). The three re-buys open at ship time (DAUGHTER, SOLC, SI) were bought at $10 before the change and stay $10 — stake is set at buy time. Revisit at ~20 re-buy closes; $20 is the next notch if the record holds.

## Watchlist — the fresh lane can see its own window (2026-12-21, Matt's word ~11:14 AM PT)

Problem found the same morning: the new-listings feed only shows pools a few minutes old, and the trending side's youngest pool is 9+ hours old — so with the 30-minute survivor floor on BOTH lanes, almost nothing aged 30 min–2h was ever visible. No buys between PEPEMAS's re-buy (8:45 AM) and the fix; the book sat at 1 open position with $194.80 idle. Matt picked the fix: "Build the watchlist — remember young $5K+ listings and re-check them at 30 minutes old."

- **Runner-only change (worker.ts `applyWatchlist`, called in runTick right after loadSiteListings):** every tick, feed listings younger than the fresh window (2h) with liquidity ≥ the fresh floor ($5K) are remembered in a D1 doc `watchlist` (cap 400, newest first). Entries past 2h are pruned. Entries that have reached the floor age (30 min) and scrolled off the feed are re-checked via DexScreener's token endpoint (batched ≤30 addresses per chain per call; chains solana/eth/bsc/base/robinhood) and merged back into the tick's listings with current price/liquidity/volume and their ORIGINAL listedAt.
- **Rules unchanged:** merged listings flow through the same lane filters, entry screen, one-shot and re-buy logic as feed listings. The survivor rule is untouched — the watchlist only gives the lane eyes. Inert when the fresh lane is off or the floor age is 0.
- **Visibility:** GET /watchlist returns the remembered entries with computed ageMinutes.
- **Tests:** new harness test-watchlist.mjs 9/9 (underage remembered-not-bought; matured off-feed listing bought at the DexScreener price; stale 3h entry pruned and never bought; no double-buy; /watchlist reports). Full runner suite green (tick, intent, shadow, stops, exitverify, screen, fliptest, live, watchdog, evm, watchlist). No repo/engine changes — repo suite untouched at 180/180.

## Buy-gap refusal at −50% in the entry screen (2026-12-21, Matt's word ~12:48 PM PT)

Trigger: SANTA CLAU (Solana, watchlist buy at 30.6 min old, $10.3K liquidity) stopped out on paper in 2 minutes and verified NO EXIT — counted −$10. Its entry data held the tell: round-trip cost was a clean 4.23%, but the buy quote's gap was −96.28% — the real market priced the coin at ~4% of the feed price from the first second. The screen never compared real price to feed price; it only checked that a round-trip exists at real prices. Matt: "Add the buy-gap refusal at −50% to the entry screen."

- **Data check first:** of 154 buy quotes on file, every ordinary trade sat at −36% gap or better; only three printed below −85% (OSTR −99.5, SANTA CLAU −96.3, $BWIZ −85.9). The −50% line sits in an empty band.
- **Runner change (worker.ts screenListings, `SCREEN_BUY_GAP_FLOOR_PCT = -50`):** after a candidate's in-quote lands OK and before the round-trip quote, the screen computes the buy gap exactly like the shadow layer (implied real price from the in-quote vs the listing's feed price) and refuses at gap ≤ −50% with reason "buy gap X% at or below the −50% line — real entry price far under the feed price" (logged at GET /screen). Solana: gap from the screen's own Jupiter in-quote; no trustworthy decimals = no gap verdict (falls through to the round-trip, like the shadow layer's approx). EVM: gap computed only when the token's listed decimals are known — calibrated decimals can mask a deep gap by construction.
- **Tests:** test-screen gains the DEADGAP case (feed $0.002, real implied $0.00004, clean round-trip — refused on the gap alone at −98%; only GOOD buys). All 11 runner harnesses green. No engine/repo changes (repo stays 182/182).
- **Live at deploy (~12:50 PM PT):** health ok, tick advancing; no buy-gap refusals in the first minutes (the gate fires only when a deep-gap candidate reaches the screen — the harness is the proof it fires).

## Watchlist intake widened to $2K (2026-12-21, Matt's word ~1:06 PM PT)

Matt, after CHEESE banked +$11.01: "we need more Cheese! whatever that looks like" — then picked the widening from the options. CHEESE's entry profile: fresh catch at 30.3 min old, $24K liquidity, only $202 volume, buy gap +118.6% (real price running ahead of the feed — the mirror image of SANTA CLAU's −96%).

- **Change (runner-only):** `WATCHLIST_INTAKE_MIN_LIQUIDITY_USD = 2000` in worker.ts — applyWatchlist's remember filter now uses the intake constant instead of the fresh lane's $5K setting. **Buy side unchanged:** a remembered coin is bought only if its CURRENT liquidity at the DexScreener re-check clears the fresh floor ($5K) in filterListings; the entry screen, buy-gap refusal, one-shot and re-buy rules all apply as before.
- **Tests:** test-watchlist 12/12 — THIN ($3K) is remembered but matures and is NOT bought at $3K re-check liquidity; DUST ($1.5K) is never remembered; YOUNG still bought off-feed at the DexScreener price. All 11 runner harnesses green. No repo changes (182/182 stands).
- **Live at deploy (~1:05 PM PT):** watchlist count jumped to 60 entries within ~2 minutes (9 under the $5K intake earlier that day) — the wider net is catching. Book flat at deploy: equity $206.04, realized +$6.04.
- Also live from the same hour: CHEESE (Solana) is a verified winner closed 12:52 PM PT, so it is re-buy eligible once at $15 from ~1:22 PM PT if the listing resurfaces and passes the screen.

## Pipeline strip in My holdings (2026-12-21, Matt's word ~1:27 PM PT)

Matt, with the book flat: "can we get an area so I know how many are being prescreened? like pending... maybe in the My holdings area." Built as a one-line strip at the top of My holdings (public/index.html `#pipeline-note` + public/app.js `fetchPipeline`/`renderPipeline`, refreshed on the same 20s book poll):

"Pipeline: watching N young listings · A still aging to the 30-min floor · M matured and in the re-check pool · screen last hour: R refused · D deferred"

- Data: the runner's public GET /watchlist (items carry ageMinutes) and GET /screen (last-hour verdicts counted client-side by `at`). Floor age read from the book's own settings. Hidden when the fresh lane is off or a fetch fails — best-effort, never blocks the book render.
- No runner or engine changes. Repo tests 182/182.
- Live at ship: watchlist count was 118 and climbing under the $2K intake.

## Pipeline "alive" count (2026-12-21, Matt's word ~1:39 PM PT)

The Pipeline strip's first version counted "matured" (past the 30-min floor, in the window) — a same-hour live check showed that overstates pending badly: of 42 matured, only 5 still held $5K+, and none was buyable (OOZE on Ink, DECLAUDE just bought, three Base coins refused every tick for no Paraswap route; the real CHEESE's liquidity had hit $0, so its re-buy will not fire). Matt approved adding an alive count.

- **Runner:** watchlist entries now carry `lastLiquidityUsd` + `lastCheckedAt`, stamped in applyWatchlist's merge step from the DexScreener re-check the tick already fetches (0 when the batch answered but has no pair for the token; stamps untouched when a whole batch comes back empty, i.e. the lookup itself failed). Exposed via GET /watchlist (entries are spread into items). test-watchlist asserts the stamps (YOUNG 7000 / THIN 3000). All 11 harnesses green.
- **Site:** the strip now reads "… · M matured · A alive at $5,000+" where alive = matured AND lastLiquidityUsd ≥ the fresh buy floor AND not already bought (open or closed in the book) AND not refused by the entry screen in the last hour — all computed client-side from /watchlist + /book + /screen, which the strip already fetches.
- **Verified live ~1:57 PM PT:** stamps flowing (67 of 137 entries carry lastLiquidityUsd) and the strip's alive count computes to **0** at that moment — of 68 matured, every re-checked one was under the $5K floor, already bought, or screen-refused within the hour. The line now reads honest: matured is the funnel, alive is what's actually buyable. (Deploy-verification note: the stamps took several ticks to appear after the runner deploy — a tick was mid-flight holding the lock when probed; check /watchlist for lastLiquidityUsd keys, not just deploy success.)

## Watchdog covers riders (2026-12-21, Matt's word ~3:27 PM PT)

Matt, after Declaude: "Watchdog covers riders too — sell the moment a rider's real exit sags." Declaude (Solana) converted to a rider at ~1:41 PM PT, peaked **+351.59%**, and closed 3:24 PM PT booking paper **+$30.64** — but its sell quote gap was **−100%**, so it verified **NO EXIT** and counts **−$10**. Riders were exempt from the exit watchdog, so for 1h43m nobody quoted its real exit while the pool drained. It was the era's third corpse (after SANTA CLAU, dead on arrival, and SOLC, dead in 2 minutes), taking realized to −$14.36.

- **Runner change (worker.ts, `exitWatchdog`):** the `!p.riding` filter is gone — riders are now watchdog candidates on all measured chains, in the same **(−90, −25]** band, sold at market with reason `exit_watchdog`; the closing trade keeps its rider identity (ride flag + peak). Candidates are sorted **riders first** (stable sort; non-riders keep book order) before the 6-per-pass quote cap, so the positions carrying the most paper profit are never crowded out of the pass. A rider whose real exit is healthy (gap above −25) is never touched — its trailing line still owns the exit. At or below −90 the rider stays for the normal rules and NO EXIT accounting, same as everyone.
- **Tests:** test-watchdog rewritten/extended — Scenario E flipped (rider at gap −60 now sells + logs, trade carries ride + peak), new Scenario N (rider at gap −20 held, nothing logged), new Scenario O (rider last in book order still makes the 6-quote cut ahead of the 6th non-rider). All 11 runner harnesses green.
- **Live verification at deploy (~3:29 PM PT):** health ok, lastError null, tick advancing; the only open position, **YOKAI (Solana) riding at +177.9%**, was quoted by the new pass and NOT sold — its real exit is healthy, which is the no-false-fire half of the proof. Watchdog log unchanged (4 historical fires).
- **Limit (unchanged):** 1-minute cadence, 6 quotes/pass — a pool that cliff-dives from healthy to −100 inside one tick still beats it. What changed is that a *sagging* rider exit is now seen and sold, instead of never being looked at.
- **Open question it creates:** whether watchdog-sold riders land verified (their sell quotes are in-band by construction, so they should) — first live fire will tell.

## Reset — fresh $200 under the full guard set (2026-12-21, Matt's word ~3:38 PM PT)

Matt, after the YOKAI verified sell turned the day green: "reset the #'s this looks better bank is $200 reset the rest."

- **Era closed (Standard-floor $200 era, 2026-12-21 ~7:10 AM → ~3:38 PM PT):** FINAL realized **+$2.48**, equity $202.48, 28 closes, unroutable 3 / $30. Snapshot (book + fliptest + NOTE) in goal hidden_files `pre-reset-snapshot-2026-12-21-riderwatchdog/`. The book was FLAT at reset (0 open) — nothing wiped mid-hold.
- **Reset executed ~3:38 PM PT:** cash $200, realized $0, settings carried exactly (both age floors 30, re-buys on at $15, five chains, $20 reserve, paper mode, startingBalance 200); paper sim $0; **flip-test NOT reset** (188 closed, 59W–129L, −$534.09, 100 stuck at snapshot); live lane still disarmed. First post-reset tick refilled immediately (6 open, equity $200 within ~1 min).
- **What this era measures:** the fully-guarded system end to end — 30-min floors on both lanes, buy-gap refusal, entry screen, exit watchdog covering riders, banked-realized accounting — with no inherited numbers.

## Split line drops swept profit too (2026-12-21, Matt's word ~4:06 PM PT)

Matt swept the new era's full realized (+$1.20 at 3:46 PM, +$0.80 at 3:53 PM — total swept $2.00 = all of realized) and caught the P&L tile's split line still reading "Realized +$2.00 · Potential total +$3.21": the Cash/Equity/Total-P&L tiles already drop sim-swept profit (simAdjustedFigures), but the split line used the raw official figures, double-counting swept money on the same tile. Matt: "you need to remove the $2.00 right? since I took it."

- **Site change (public/app.js, split-line render):** in paper mode the line now shows realized **net of the sim's sweptShown** (the same capped figure the tiles use) and the Potential total follows it — currently "Realized +$0.00 · open +$1.21 · Potential total +$1.21". Tone color follows the net figure. Live Test mode unchanged (no sim). The official un-swept record still lives in the footer raw line, the equity curve, and the sim strip's own swept total.

## Standard-lane memory (2026-12-21, Matt's word ~6:43 PM PT)

Matt: "we are going to need to figure out how to make more chances" — funnel diagnosis first (live, ~6:41 PM PT): the fresh lane starves because pools drain before 30 min (26 of 27 matured watchlist entries under $2K, 0 at $5K+), and the screen's refusals are nearly all correct corpse kills. The standard lane is the producing lane (era buys at median age ~19h, median liquidity ~$78K) but it only ever saw the current ~60-listing feed snapshot — ~7 pass its gates at any moment, and loosening the gates buys nothing (the same 7 pass at $25K/$5K as at $50K/$10K). Matt picked the structural fix: "do build standard-lane memory now."

- **Runner-only change (worker.ts `applyStdWatchlist`, called in runTick immediately after `applyWatchlist`; the raw pre-merge feed is passed in as the remember source):** a feed listing is remembered in a SEPARATE D1 doc `stdwatchlist` (cap 300, newest first by listedAt) when its chain is an auto-buy chain, its age is inside the standard window (30 min – 7 days, from settings), liquidity ≥ **$25K** (near-pass buffer under the $50K buy floor) and 24h volume ≥ **$5K** (half the $10K buy floor). Entries keep the ORIGINAL listedAt.
- **Re-check + merge:** entries no longer in the tick's listings are re-checked via DexScreener tokens/v1 (batched ≤30 addresses/chain, same code path as the fresh watchlist) and merged back with current price/liquidity/volume + original listedAt; the stored entry is stamped `lastLiquidityUsd` / `lastCheckedAt` (0 when the batch answered but has no pair; stamps untouched when a whole batch returns empty). Feed-present entries are never duplicated or merged (the feed copy wins).
- **Prune:** age past the standard max (7 days), or latest known liquidity < **$10K** (the re-check stamp once one exists, intake liquidity until then).
- **Buy side unchanged:** a merged candidate is bought only if it passes the full standard gates at buy time ($50K / $10K / age window) plus entry screen, one-shot, reserve and holdings rules. Inert when `newListingAutoBuy` is false. The fresh watchlist doc, GET /watchlist shape and the pipeline strip are untouched — standard entries never leak into /watchlist.
- **Visibility:** GET /stdwatchlist returns the entries with computed `ageMinutes` + `lastLiquidityUsd`/`lastCheckedAt` (same computed-field style as /watchlist).
- **Tests:** new harness test-stdwatchlist.mjs, 22/22 — near-pass remembered-not-bought; below-intake rejects ($20K liq, $4K vol, 10 min old, 8 days old); no feed-present duplicates; off-feed merge-back bought at the DexScreener price with the original listedAt (entry age stamp ~180 min); over-age prune; drained re-check ($5K) prune; cap 300 newest-first; /stdwatchlist shape. All 12 runner harnesses green.
- **Live at deploy (~6:47 PM PT):** /stdwatchlist went 0 → **7 entries within the first tick** (CSM, DAUGHTER, SI, CHEESE ×2, PEPEMAS, SOLC across Robinhood/Ethereum/Solana — the era's traded coins still on the feed, remembered at intake $68K–$286K). All 7 still feed-present at verify time, so no re-check stamps yet — stamps and merge-backs start as entries scroll off the feed. /health ok, lastError null, tick fresh; /watchlist unchanged (47 entries, fresh fields only); /book normal.

## Size-up $5 / re-buy $7.50 + max-hold cut to 2h (2026-12-22, Matt's word ~6:20 AM PT)

Matt, with the $2 era at realized −$10.92 (verified closes +$9.08 on 49, NO EXIT closes 8 / −$20 — 3 of the 8 corpses were 4h max-hold closes whose pools died during the long hold): "we need to be a bit riskier being -10 dollars down doesn't work." He picked the combo from the options card: **size up + cut max-hold to 2h**.

- **Buy size $2 → $5** (`newListingBuyUsd`, settings intent, no code change). New first-buy math: TP **+$0.40** / stop **−$0.20** / NO EXIT **−$5**.
- **Re-buy stake $3 → $7.50** (`newListingRebuyBuyUsd`, same intent; keeps the 1.5× press ratio). New re-buy math: TP **+$0.60** / stop **−$0.30** / NO EXIT **−$7.50**.
- **Max-hold 4h → 2h** (code change): `MAX_HOLD_MS = 2 * 3_600_000` in `src/paper.ts` — non-rider positions only; riders keep their separate 2h cap from ride start. Shipped as **push109** (main head `4e55f5b8e4050279085bf13d9b0fe72c5aa886de`; files: src/paper.ts + the three test files below). Runner rebuilt + redeployed the same morning; served site bundle verified carrying the 2h constant.
- **Test-expectation changes (repo 182/182 after):** the 2h cap pre-empts scenarios the suites used to stage at +3h or at 2h05m, so their timelines moved inside the window — assertions, prices and P&L expectations unchanged. `test/ride.test.ts`: ride-arming ticks T1–T5 moved +3h → +1h after the open, the ride-cap test's absolute times shifted with them, and the max-hold block now stages before/at the 2h cap (rider-exemption scenario converts at +1h and holds past the position's own 2h cap). `test/paper.test.ts`: the TP/stop, spike-guard and suspect-print scenarios moved 15:00Z → 13:00Z (+1h), and both overnight end-of-day scenarios moved their evening buy 06:00Z → 06:30Z so the 08:05Z rollover lands inside the 2h window. `test/picks.test.ts`: the manual-pick rollover scenario got the same 06:00Z → 06:30Z shift. All 12 runner harnesses green with no changes (none asserted the 4h value).
- **Live verification (~6:25 AM PT):** /book settings buyUsd 5, rebuyBuyUsd 7.5, holdings target still 25, five chains, $20 reserve, mode paper; /health ok, lastError null, tick fresh; /livebook armed false, mode paper, wallet unchanged, 0 live positions/trades.
- **Book reset to a $100 bank (Matt's word ~6:24 AM PT, executed by the parent right after the settings landed):** startingBalance patched to 100 and a reset intent applied — the $2 era's record (equity $189.21, realized −$10.92 at the settings verify) is closed and off the face. Verified after: cash $100, equity $100, realized $0, 0 open, 0 trades, buy $5 / re-buy $7.50 carried, target 25, five chains, paper sim $0; **flip-test NOT reset** (245 closed, −$532); live lane disarmed. The book began refilling at $5 per buy on the next ticks (3 open, $15 deployed, cash $85 at the final verify).
- **Deployment ceiling now:** target is 25 holdings, but the $100 bank with the $20 per-candidate reserve binds first — at $5 a first buy, at most ~16 first buys ($80) can be open before the reserve blocks further buys; re-buys at $7.50 draw from the same cash.

## Automatic take-profit sweep (2026-12-22, Matt's word ~7:24 AM PT)

Matt: "automatic sweep when there is any take profit add that in!"

- **Paper sim (runner `autoSweepTakeProfits` in worker.ts):** after exit-verdict settlement on every tick and every intent, closed trades with reason `take_profit` and pnlUsd > 0 that have not been auto-swept yet are swept into the paper USDC sim (`papersim` D1 doc). A measured trade must carry a settled `flipVerified === true` stamp; a trade with `flipVerified === false` (NO EXIT) never sweeps; suspect prints never sweep; pending trades (measured, no verdict yet) never sweep — they become eligible once their verdict lands confirmed. Unmeasured trades count at face, exactly like the manual sim sweep. Each trade's swept amount is capped at the book's net sweepable — official realized P&L (present() + exit verification) minus what the sim already swept — allocated in closedAt order, so verified stops and NO EXIT losses net against take-profits first; a trade is marked processed (`autoSweptTradeIds`, capped at the last 500) only for the amount actually swept, and processing stops when the sweepable runs out. `papersim.last` carries `auto: true` for these sweeps, and the site note reads "Auto-swept $X · <time> (take profit) — rehearsal only: …"; manual sweeps keep the existing wording. Book reset and sim-reset both clear the processed list. This is a display overlay only — it never touches the paper book's cash, positions or trading, same as the manual sim sweep.
- **Live lane (runner `liveTick`):** the same trigger is wired for real money — when a stored sell event has reason `take_profit`, `liveSweepUsdc` is called for the lane's full sweepable amount. It self-gates on armed (mode "live" + a parseable WALLET_KEY) and never throws, so while the lane is disarmed (as it is today: mode paper) the hook is a complete no-op.
- **Tests:** new runner harness test-autosweep.mjs — verified TP sweeps exactly its profit with `last.auto` true; a repeat pass sweeps nothing more; NO EXIT TP sweeps nothing; pending TP sweeps nothing; a TP netted against a verified stop sweeps only the net. All runner harnesses green; repo suite unchanged.
