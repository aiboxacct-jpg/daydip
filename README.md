# Day Dip

Paper-trading desk for a simple rule: at the start of the day, buy the large-cap coins that look cheapest versus their recent prices. Fills are simulated at the latest public price. No real orders are sent.

**Paper trading: no real money.**

## Run it

Requires Node.js 22 or newer. From this directory:

```bash
npm start
```

Open http://localhost:3000

The first start fetches live prices, ranks the watchlist, and — because the automatic daily run is on and the day's start has already passed — simulates today's buys immediately. State is stored in `data/state.json` and survives a restart.

```bash
npm test
```

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. The server binds `0.0.0.0`. |
| `DATA_PATH` | `data/state.json` | Where the paper account is saved. |

## Default strategy

- **Account:** $10,000 of paper cash.
- **When:** once per trading day, at **00:00 UTC**. On startup, if that time has already passed and today has not run, it runs then. A later price check repeats every 20 seconds; the free price feed is cached for 60 seconds.
- **Universe:** the top **30** coins by market cap, after removing stablecoins, $1 pegs, and tokenized cash funds.
- **Cheapness:** `0.7 × (% below the 7-day average) + 0.3 × (24h drop)`. A 24h gain does not add to the score. The 7-day average is the mean of CoinGecko's 7-day sparkline. If that feed is down, CoinPaprika is used and the average is the midpoint of today's price and the price implied by the 7-day change.
- **Buys:** the top **5**, splitting **$1,000** equally (or whatever cash is left, if that's smaller). One run per trading day.
- **Exits:** take profit at **+8%** from the fill, stop loss at **−4%**, judged on the latest price. End-of-day sell is **off**, so a position stays open until one of those levels. Turn it on to sell leftovers at the next day start.
- **Marks:** cash plus open positions at the latest price. The equity chart records that total.

Change any of those from the settings panel. Starting balance applies the next time you reset the account.

## How it's put together

```
public/            dashboard
src/server.ts      HTTP API and the daily loop
src/rank.ts        watchlist and cheapness score
src/paper.ts       simulated buys, exits, equity
src/exchange/      market-data sources and the order seam
```

`OrderRouter` is the exchange seam. `PaperOrderRouter` fills at the quoted price and is the only router wired up. A live adapter (Coinbase Advanced Trade or Kraken) would implement the same interface and perform the venue request inside `quoteBuy` / `quoteSell`. `LiveOrderRequest` describes that future order. This app does not place live orders.

`MarketDataSource` is the price seam. CoinGecko is first; CoinPaprika is the fallback. Both are public and need no API key. Responses are cached, and a rate limit or outage serves the last good snapshot instead of hammering the feed.

The dashboard reads `GET /api/state`. `POST /api/run` forces today's simulated buys. `POST /api/refresh` pulls prices. `PUT /api/settings` saves the book. `POST /api/reset` clears positions back to the starting balance.
