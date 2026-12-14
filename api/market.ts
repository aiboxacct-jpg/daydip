import { handleMarketRequest } from "../src/marketRoute.ts"

export async function GET(request: Request): Promise<Response> {
  try {
    return await handleMarketRequest(new URL(request.url))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Market data failed"
    console.error(`[day-dip] market request failed: ${message}`)
    return Response.json({ error: message }, { status: 500, headers: { "cache-control": "no-store" } })
  }
}
