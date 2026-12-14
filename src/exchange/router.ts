/**
 * Exchange seam.
 *
 * Paper mode turns a quote into a simulated fill at the supplied price.
 * A live adapter (Coinbase Advanced Trade or Kraken) would implement
 * OrderRouter and perform the HTTP order call inside quoteBuy / quoteSell.
 * This app does not ship a live adapter and never places real orders.
 */
export interface BuyQuoteRequest {
  coinId: string
  symbol: string
  quoteUsd: number
  price: number
}

export interface BuyFill {
  qty: number
  price: number
  quoteUsd: number
}

export interface SellQuoteRequest {
  coinId: string
  symbol: string
  qty: number
  price: number
}

export interface SellFill {
  proceedsUsd: number
  price: number
}

export interface OrderRouter {
  readonly mode: "paper" | "live"
  quoteBuy(request: BuyQuoteRequest): BuyFill
  quoteSell(request: SellQuoteRequest): SellFill
}

/** Shape a future live adapter would submit. Nothing in this app constructs one. */
export interface LiveOrderRequest {
  coinId: string
  symbol: string
  side: "buy" | "sell"
  type: "market"
  quoteUsd?: number
  baseQty?: number
}

export class PaperOrderRouter implements OrderRouter {
  readonly mode = "paper" as const

  quoteBuy(request: BuyQuoteRequest): BuyFill {
    if (!(request.price > 0) || !(request.quoteUsd > 0)) {
      throw new Error(`No paper price for ${request.symbol}`)
    }
    return {
      qty: request.quoteUsd / request.price,
      price: request.price,
      quoteUsd: request.quoteUsd,
    }
  }

  quoteSell(request: SellQuoteRequest): SellFill {
    if (!(request.price > 0) || !(request.qty > 0)) {
      throw new Error(`No paper price for ${request.symbol}`)
    }
    return {
      proceedsUsd: request.qty * request.price,
      price: request.price,
    }
  }
}
