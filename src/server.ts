import { createReadStream } from "node:fs"
import { access } from "node:fs/promises"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { MarketData } from "./exchange/marketData.ts"
import { handleMarketRequest } from "./marketRoute.ts"
import { handleNewListingsRequest } from "./listingsRoute.ts"
import { handleQuotesRequest } from "./quotesRoute.ts"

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

async function sendUpstream(res: http.ServerResponse, response: Response): Promise<void> {
  const payload = Buffer.from(await response.arrayBuffer())
  const headers: Record<string, string | number> = {
    "content-type": response.headers.get("content-type") ?? "application/json; charset=utf-8",
    "cache-control": response.headers.get("cache-control") ?? "no-store",
    "content-length": payload.length,
  }
  const cdn = response.headers.get("cdn-cache-control")
  const vercelCdn = response.headers.get("vercel-cdn-cache-control")
  if (cdn) headers["cdn-cache-control"] = cdn
  if (vercelCdn) headers["vercel-cdn-cache-control"] = vercelCdn
  res.writeHead(response.status, headers)
  res.end(payload)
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

export function createServer(options?: { market?: MarketData }): http.Server {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost")
    try {
      if (req.method === "GET" && url.pathname === "/api/health") {
        sendJson(res, 200, { ok: true, mode: "paper", storage: "browser" })
        return
      }
      if (req.method === "GET" && url.pathname === "/api/market") {
        await sendUpstream(res, await handleMarketRequest(url, options?.market))
        return
      }
      if (req.method === "GET" && url.pathname === "/api/new") {
        await sendUpstream(res, await handleNewListingsRequest(url))
        return
      }
      if (req.method === "GET" && url.pathname === "/api/quotes") {
        await sendUpstream(res, await handleQuotesRequest(url))
        return
      }
      if (req.method === "GET") {
        await serveStatic(res, url.pathname)
        return
      }
      sendJson(res, 404, { error: "Not found" })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed"
      console.error(`[day-dip] ${message}`)
      if (!res.headersSent) sendJson(res, 500, { error: message })
    }
  })
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  return fileURLToPath(import.meta.url) === path.resolve(entry)
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT) || 3000
  const host = "0.0.0.0"
  const server = createServer()
  server.on("error", (error: Error) => {
    console.error(`[day-dip] ${error.message}`)
    process.exit(1)
  })
  server.listen(port, host, () => {
    console.log(`[day-dip] paper desk on http://${host}:${port}`)
  })
  process.on("SIGTERM", () => {
    server.close(() => process.exit(0))
  })
}

if (isDirectRun()) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[day-dip] ${message}`)
    process.exit(1)
  })
}
