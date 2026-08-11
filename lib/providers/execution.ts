import type { ExecutionMode } from "@/lib/automation/types";

export interface InstrumentMeta {
  symbol: string;
  tickSize: string;
  lotSize: string;
  minSize: string;
  contractValue: string;
  maxLeverage: string;
  maxMarketSize: string;
}

export interface AccountState {
  currency: string;
  equity: string;
  available: string;
  asOf: string;
}

export interface NormalizedOrder {
  venueOrderId: string;
  clientOrderId?: string | null;
  symbol: string;
  side: "buy" | "sell";
  status: "accepted" | "rejected" | "live" | "filled" | "partial" | "canceled";
  size: string;
  price?: string | null;
  message?: string;
}

export interface NormalizedFill {
  venueFillId: string;
  venueOrderId: string;
  symbol: string;
  side: "buy" | "sell";
  price: string;
  size: string;
  fee: string;
  ts: number;
}

export interface NormalizedPosition {
  symbol: string;
  side: "long" | "short" | "flat";
  size: string;
  entryPrice: string;
  leverage: string;
  unrealizedPnl: string;
  marginMode: string;
}

export interface PlaceOrderRequest {
  symbol: string;
  side: "buy" | "sell";
  size: string;
  orderType: "market" | "limit";
  price?: string;
  marginMode: "isolated" | "cross";
  leverage: string;
  clientOrderId: string;
  stopLoss?: string;
  takeProfit?: string;
  positionSide?: "net" | "long" | "short";
}

export interface ExecutionProvider {
  readonly mode: ExecutionMode;
  readonly name: string;
  getAccountState(): Promise<AccountState>;
  getInstrument(symbol: string): Promise<InstrumentMeta>;
  getOpenPositions(symbol?: string): Promise<NormalizedPosition[]>;
  getOpenOrders(symbol?: string): Promise<NormalizedOrder[]>;
  placeOrder(req: PlaceOrderRequest): Promise<NormalizedOrder>;
  cancelOrder(venueOrderId: string, symbol: string): Promise<void>;
  cancelAllStrategyOrders(symbol: string): Promise<void>;
  getOrder(venueOrderId: string, symbol: string): Promise<NormalizedOrder | null>;
  getFills(symbol: string): Promise<NormalizedFill[]>;
  setOrPlaceStopLoss(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
    marginMode: "isolated" | "cross";
  }): Promise<NormalizedOrder>;
  setOrPlaceTakeProfit(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
    marginMode: "isolated" | "cross";
  }): Promise<NormalizedOrder>;
  closePosition(symbol: string): Promise<NormalizedOrder | null>;
  health(): { ok: boolean; message?: string };
}
