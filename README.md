# Day Dip

Paper-trading desk for a simple rule: at the start of the day, buy the large-cap coins that look cheapest versus their recent prices. Fills are simulated at the latest public price. No real orders are sent.

**Paper trading: no real money.**

Each browser keeps its own paper account in `localStorage` (balance, positions, trades, equity, settings). Ranking, buys, and take-profit / stop-loss checks run in the page. The server only publishes prices.

## Run it locally

Requires Node.js 22 or newer. From this directory:

```bash
npm start
```

Open http://localhost:3000

`npm start` builds the browser bundle, then serves the dashboard and `GET /api/market`. The first load fetches live prices, ranks the watchlist, and — because the automatic daily run is on and the day's start has already passed — simulates today's buys. Nothing is written to disk. Refresh the page and the same browser picks up the book it saved.

```bash
npm test
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. The server binds `0.0.0.0`. |

## Deploy on Vercel (Hobby)

No environment variables and no paid services. The production URL (`https://<project>.vercel.app`) stays put for the life of the project.

`vercel.json` already sets the build:

| Dashboard setting | Value |
| --- | --- |
| Framework preset | **Other** |
| Build command | `node scripts/bundle-browser.mjs` |
| Output directory | `public` |
| Install command | `npm install` (there are no dependencies) |
| Node.js version | 22 or newer |

Leave the dashboard override off if it is already blank, so `vercel.json` is used. If an override is on, copy the values above. Do not add a root directory unless this repo is not the project root.

1. Push the repo to GitHub.
2. In Vercel, **Add New → Project** and import it.
3. Confirm the framework preset is **Other**, the output directory is **`public`**, and the build command is **`node scripts/bundle-browser.mjs`**.
4. Deploy. The site is static files plus two serverless functions, `GET /api/market` and `GET /api/new`.

CoinGecko is the price source. If it fails, the function tries CoinPaprika. Successful responses send `Cache-Control: public, s-maxage=60, stale-while-revalidate=120` (and the matching Vercel CDN headers), so the CDN holds one shared snapshot for about a minute. The route always asks for the same page of coins, which keeps that cache to a single entry. Failures are `no-store`.

There is no long-running process and no project database. A visitor who never opens the desk does not trade. Opening it after the configured day start (midnight Pacific by default) runs that trading day once if it has not run yet. Pacific is `America/Los_Angeles`, so the start is PST in winter and PDT in summer. Take-profit and stop-loss are checked against the latest prices on that open, on each price refresh while the tab is visible (about every 20 seconds), and again the next time the page is opened. A day you skip is not backfilled; the next open trades the current day and marks whatever is still open.

**Reset paper account** (in Settings) clears positions, trades, and cash back to the starting balance in this browser. If the automatic daily run is on, the next price check buys today's picks again. Starting balance applies on reset; it does not move cash on its own.

## Default strategy

- **Account:** $10,000 of paper cash, stored in this browser.
- **When:** once per trading day, at **midnight Pacific** (`America/Los_Angeles`), when the desk is open. The page shows the next buy as a Pacific time with a countdown. A price check repeats about every 20 seconds while the tab is visible, and that is also when exits are checked. The price route is cached for about 60 seconds.
- **Universe:** the top **30** coins by market cap, after removing stablecoins, $1 pegs, and tokenized cash funds.
- **Cheapness:** `0.7 × (% below the 7-day average) + 0.3 × (24h drop)`. A 24h gain does not add to the score. The 7-day average is the mean of CoinGecko's 7-day sparkline. If that feed is down, CoinPaprika is used and the average is the midpoint of today's price and the price implied by the 7-day change.
- **Buys:** the top **5**, splitting **$1,000** equally (or whatever cash is left, if that's smaller). One run per trading day.
- **Exits:** take profit at **+8%** from the fill, stop loss at **−4%**, judged on the latest price. End-of-day sell is **off**, so a position stays open until one of those levels. Turn it on to sell leftovers at the next day start.
- **Marks:** cash plus open positions at the latest price. The equity chart records that total. At the moment of a fill, open P&L is flat because the mark is the fill price; it moves on the next different quote.

Change any of those from the settings panel.

## New listings

A separate card lists pools that were just created. CoinGecko's recently-added endpoint is paid (`401` on the free API), so it is not used.

- **Main source:** [GeckoTerminal](https://api.geckoterminal.com/api/v2/networks/new_pools) new pools, plus trending pools that are still inside the age cap, including the base token and DEX. No API key. The newest pools are often minutes old and too thin for the default liquidity floor; trending pools from the last week are what usually clear it.
- **Fallback:** [DexScreener](https://api.dexscreener.com/token-profiles/latest/v1) latest token profiles, then a batch pair quote for price, volume, and liquidity. No API key.
- **Cache:** `GET /api/new` uses the same `s-maxage=60` CDN header as prices. Pools with no price or no liquidity are dropped before they reach the browser.

Default filters, editable on the card: at least **$50,000** liquidity, **$10,000** of 24h volume, and listed within **7 days**. Each row can be paper-bought for **$20** (also editable) at the quoted price, with the same take-profit and stop-loss as the day book. **Auto-buy is on** while the page is open: every 60 seconds, and on load, it buys each passing coin that is not already held and was never bought before, **$20** each, up to **10** a day, and skips when cash is under $20. A sold or stopped-out coin is not bought again. Saved books pick up these defaults once.

New listings are often scams or empty pools. The card says so. Nothing is sent to an exchange.

**My holdings**, under the account summary, lists every open position. A daily-rule buy is badged **Auto**, an automatic new-listing buy is **Auto · New**, and a Paper buy is **Mine**. Sell closes that row at the latest price. Cash, equity, and total P&L include all of them. Today's cheap picks stays the ranking table. Listing prices come from `GET /api/new` or `GET /api/quotes` (GeckoTerminal, then DexScreener). If neither returns a price, the last price stays and the row says `price stale`. Take-profit and stop-loss still run when a fresh price arrives. Older positions with no source stay on the daily book unless the coin id looks like `chain:address`, or it is in the automatic new-listing buy list.

## How it's put together

```
public/                 dashboard (account lives in localStorage)
public/lib/             generated browser bundle (npm run build)
api/market.js           price function, plain JavaScript, no local imports
api/new.js              new-listings function, same plain-JavaScript shape
src/marketRoute.ts      CoinGecko, then CoinPaprika, with cache headers
src/listings.ts         parse and filter new pools
src/listingsRoute.ts    GeckoTerminal, then DexScreener
src/clientAccount.ts    browser session: load, tick, reset
src/server.ts           local static server, /api/market, and /api/new
src/rank.ts             watchlist and cheapness score
src/paper.ts            simulated dip buys, listing buys, exits, equity
src/exchange/           market-data sources and the order seam
```

`npm run build` strips the shared TypeScript into `public/lib/` so the page and the Node tests run the same trading code. The same build writes `api/market.js` and `api/new.js`, each a single plain-JavaScript file with its sources inlined. Vercel uploads `public/` and deploys those functions as-is.

Vercel's function compiler turns a `.ts` entry into `.js` but leaves `.ts` import specifiers unchanged (`TS5097`). The Node runtime then fails with `ERR_MODULE_NOT_FOUND` for `src/marketRoute.ts`. The inlined file has no local imports, so that path is gone. `npm start` and the tests still run the TypeScript sources with Node's type stripper.

`OrderRouter` is the exchange seam. `PaperOrderRouter` fills at the quoted price and is the only router wired up. A live adapter (Coinbase Advanced Trade or Kraken) would implement the same interface and perform the venue request inside `quoteBuy` / `quoteSell`. `LiveOrderRequest` describes that future order. This app does not place live orders.

`MarketDataSource` is the price seam. CoinGecko is first; CoinPaprika is the fallback. Both are public and need no API key.

`src/engine.ts` is the older disk-backed loop (`data/state.json` plus an in-process timer). The dashboard does not start it. Vercel has nowhere to keep that process or that file.
