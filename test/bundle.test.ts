import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"
import { pathToFileURL } from "node:url"
import { GET } from "../api/market.ts"

describe("browser bundle", () => {
  it("runs the same buy as the TypeScript engine and stays free of Node APIs", async () => {
    const bundled = await import(pathToFileURL(path.resolve("public/lib/clientAccount.js")).href) as typeof import("../src/clientAccount.ts")
    const paper = readFileSync(path.resolve("public/lib/paper.js"), "utf8")
    assert.equal(paper.includes("node:"), false)
    const now = new Date("2026-12-14T12:00:00Z")
    const state = bundled.accountFromStorage(null, now)
    const coins = ["AAA", "BBB", "CCC", "DDD", "EEE"].map((symbol, index) => ({
      coinId: symbol.toLowerCase(),
      symbol,
      name: symbol,
      price: 100 - index,
      marketCap: 100 - index,
      change24hPct: -1,
      avg7d: 120 - index,
      historyPoints: 3,
    }))
    const bought = bundled.applySnapshot(state, {
      source: "bundle",
      fetchedAt: now.toISOString(),
      coins,
      stale: false,
    }, now, { id: () => "bundle-id" })
    assert.equal(bought.run?.reason, "filled")
    assert.equal(bought.state.positions.length, 5)
    assert.equal(bought.state.cash, 9000)
    assert.equal(typeof GET, "function")
  })
})
