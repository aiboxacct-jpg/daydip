import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = path.resolve(import.meta.dirname, "..")

describe("Vercel market function", () => {
  it("is self-contained JavaScript and answers a price request under plain Node", () => {
    const source = readFileSync(path.join(root, "api/market.js"), "utf8")
    assert.equal(/\bfrom\s+["'][^"']+\.ts["']/.test(source), false)
    assert.equal(/^import\s/m.test(source), false)
    assert.match(source, /export async function GET/)

    const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import { readFileSync } from "node:fs"
      import { GET } from "./api/market.js"
      if (typeof GET !== "function") throw new Error("GET missing")
      const text = readFileSync("./api/market.js", "utf8")
      if (/\\bfrom\\s+["'][^"']+\\.ts["']/.test(text)) throw new Error("typescript import")
      const response = await GET(new Request("https://daydip.vercel.app/api/market"))
      const body = await response.json()
      const cache = response.headers.get("cache-control") || ""
      console.log(JSON.stringify({
        status: response.status,
        cache,
        coins: Array.isArray(body.coins) ? body.coins.length : 0,
        source: body.source || null,
        error: body.error || null,
      }))
      if (response.status !== 200) throw new Error("status " + response.status + " " + (body.error || ""))
      if (!cache.includes("s-maxage=60")) throw new Error("cache " + cache)
      if (!Array.isArray(body.coins) || body.coins.length < 10) throw new Error("coins")
    `], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, NODE_OPTIONS: "" },
    })
    assert.equal(child.status, 0, `${child.stderr}\n${child.stdout}`)
    const summary = JSON.parse(child.stdout.trim().split("\n").at(-1) ?? "{}")
    assert.equal(summary.status, 200)
    assert.match(summary.cache, /s-maxage=60/)
    assert.ok(summary.coins >= 10)
  })

  it("loads /api/new as plain JavaScript and returns a cached listing feed", () => {
    const source = readFileSync(path.join(root, "api/new.js"), "utf8")
    assert.equal(/\bfrom\s+["'][^"']+\.ts["']/.test(source), false)
    assert.equal(/^import\s/m.test(source), false)
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import { GET } from "./api/new.js"
      const response = await GET(new Request("https://daydip.vercel.app/api/new"))
      const body = await response.json()
      console.log(JSON.stringify({
        status: response.status,
        cache: response.headers.get("cache-control") || "",
        source: body.source || null,
        listings: Array.isArray(body.listings) ? body.listings.length : -1,
        error: body.error || null,
      }))
      if (response.status !== 200) throw new Error("status " + response.status + " " + (body.error || ""))
      if (!(body.listings.length > 0)) throw new Error("no listings")
      if (!String(response.headers.get("cache-control")).includes("s-maxage=60")) throw new Error("cache")
    `], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, NODE_OPTIONS: "" },
    })
    assert.equal(child.status, 0, `${child.stderr}\n${child.stdout}`)
    const summary = JSON.parse(child.stdout.trim().split("\n").at(-1) ?? "{}")
    assert.equal(summary.status, 200)
    assert.ok(summary.listings > 0)
    assert.match(summary.cache, /s-maxage=60/)
  })
})
