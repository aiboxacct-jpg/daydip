import { createReadStream } from "node:fs"
import { access } from "node:fs/promises"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { CachingMarketData } from "./exchange/marketData.ts"
import { CoinGeckoSource } from "./exchange/coingecko.ts"
import { CoinPaprikaSource } from "./exchange/coinpaprika.ts"
import { PaperOrderRouter } from "./exchange/router.ts"
import { Engine } from "./engine.ts"
import { describeRun } from "./paper.ts"
import { loadState } from "./store.ts"
import { present } from "./view.ts"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const publicDir = path.join(root, "public")

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
  })
  res.end(payload)
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > 32_000) {
        reject(new Error("Body too large"))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

async function serveStatic(res: http.ServerResponse, pathname: string): Promise<void> {
  const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "")
  const file = path.resolve(publicDir, rel)
  if (file !== publicDir && !file.startsWith(publicDir + path.sep)) {
    sendJson(res, 404, { error: "Not found" })
    return
  }
  try {
    await access(file)
  } catch {
    sendJson(res, 404, { error: "Not found" })
    return
  }
  const type = TYPES[path.extname(file)] ?? "application/octet-stream"
  res.writeHead(200, { "content-type": type, "cache-control": "no-cache" })
  createReadStream(file).pipe(res)
}

export function createServer(engine: Engine): http.Server {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost")
    try {
      if (req.method === "GET" && url.pathname === "/api/health") {
        sendJson(res, 200, { ok: true, mode: "paper" })
        return
      }
      if (req.method === "GET" && url.pathname === "/api/state") {
        sendJson(res, 200, present(engine.snapshot()))
        return
      }
      if (req.method === "POST" && url.pathname === "/api/run") {
        const outcome = await engine.tick({ forceRun: true, fresh: true })
        const message = outcome.run ? describeRun(outcome.run) : outcome.warning ?? "Could not run today's picks."
        sendJson(res, outcome.run ? 200 : 502, {
          ok: outcome.run?.ok === true,
          message,
          state: present(engine.snapshot()),
        })
        return
      }
      if (req.method === "POST" && url.pathname === "/api/refresh") {
        const outcome = await engine.tick({ forceRun: false, fresh: true })
        const failed = Boolean(outcome.warning && !engine.snapshot().lastQuoteAt)
        sendJson(res, failed ? 502 : 200, {
          ok: !failed,
          message: outcome.warning,
          state: present(engine.snapshot()),
        })
        return
      }
      if (req.method === "PUT" && url.pathname === "/api/settings") {
        const raw = await readBody(req)
        const patch = raw.trim() ? JSON.parse(raw) as unknown : {}
        const saved = await engine.saveSettings(patch)
        if (saved.error) {
          sendJson(res, 400, { ok: false, message: saved.error, state: present(engine.snapshot()) })
          return
        }
        sendJson(res, 200, { ok: true, message: "Settings saved.", state: present(engine.snapshot()) })
        return
      }
      if (req.method === "POST" && url.pathname === "/api/reset") {
        await engine.reset()
        sendJson(res, 200, { ok: true, message: "Paper account reset.", state: present(engine.snapshot()) })
        return
      }
      if (req.method === "GET") {
        await serveStatic(res, url.pathname)
        return
      }
      sendJson(res, 404, { error: "Not found" })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed"
      if (!res.headersSent) sendJson(res, 400, { message })
    }
  })
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT) || 3000
  const host = "0.0.0.0"
  const file = path.resolve(process.env.DATA_PATH ?? "data/state.json")
  const state = await loadState(file)
  const market = new CachingMarketData([new CoinGeckoSource(), new CoinPaprikaSource()], 60_000)
  const engine = new Engine(state, market, new PaperOrderRouter(), file)
  const server = createServer(engine)

  console.log("[day-dip] fetching live prices…")
  const first = await engine.tick({ forceRun: false, fresh: true })
  if (first.warning) console.error(`[day-dip] ${first.warning}`)

  server.on("error", (error: Error) => {
    console.error(`[day-dip] ${error.message}`)
    process.exit(1)
  })
  server.listen(port, host, () => {
    console.log(`[day-dip] paper trading on http://${host}:${port}`)
  })

  const timer = setInterval(() => {
    engine.tick({ forceRun: false }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`[day-dip] tick failed: ${message}`)
    })
  }, 20_000)
  timer.unref()

  process.on("SIGTERM", () => {
    clearInterval(timer)
    server.close(() => process.exit(0))
  })
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[day-dip] ${message}`)
  process.exit(1)
})
