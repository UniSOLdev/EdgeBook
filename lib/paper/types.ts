/**
 * Paper-trading adapter interfaces (extended, not replaced).
 *
 * Automation execution lives in `lib/providers/execution.ts` (DRY_RUN / PAPER / BLOFIN_DEMO).
 * These types remain the planning-era paper stubs and shared quote shape.
 * Do not add LIVE venues here.
 */

export type PaperVenue = "blofin_demo" | "alpaca_paper" | "generic";

/** @see lib/providers/execution.ts — preferred for strategy automation */
export type AutomationExecutionMode = "DRY_RUN" | "PAPER" | "BLOFIN_DEMO";

export interface PaperAccountBalance {
  currency: string;
  equity: string;
  available: string;
  asOf: string;
}

export interface PaperOrderRequest {
  symbol: string;
  side: "buy" | "sell";
  quantity: string;
  type: "market" | "limit";
  limitPrice?: string;
  clientPlanId?: string;
}

export interface PaperOrderResult {
  venueOrderId: string;
  status: "accepted" | "rejected" | "filled" | "partial";
  message?: string;
}

export interface MarketQuote {
  symbol: string;
  bid?: string;
  ask?: string;
  last?: string;
  asOf: string;
}

export interface PaperTradingAdapter {
  readonly venue: PaperVenue;
  getBalance(): Promise<PaperAccountBalance>;
  placeOrder(order: PaperOrderRequest): Promise<PaperOrderResult>;
  cancelOrder(venueOrderId: string): Promise<void>;
}

export interface MarketDataProvider {
  getQuote(symbol: string): Promise<MarketQuote>;
}

/** Placeholder — throws until a venue is approved and implemented. */
export class UnimplementedPaperAdapter implements PaperTradingAdapter {
  constructor(public readonly venue: PaperVenue) {}
  async getBalance(): Promise<PaperAccountBalance> {
    throw new Error(`Paper adapter ${this.venue} is not implemented in V1`);
  }
  async placeOrder(): Promise<PaperOrderResult> {
    throw new Error(`Paper adapter ${this.venue} is not implemented in V1`);
  }
  async cancelOrder(): Promise<void> {
    throw new Error(`Paper adapter ${this.venue} is not implemented in V1`);
  }
}
