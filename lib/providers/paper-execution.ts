import { randomUUID } from "node:crypto";
import type {
  AccountState,
  ExecutionProvider,
  InstrumentMeta,
  NormalizedFill,
  NormalizedOrder,
  NormalizedPosition,
  PlaceOrderRequest,
} from "@/lib/providers/execution";

/** Internal PAPER simulator — no exchange calls. */
export class PaperExecutionProvider implements ExecutionProvider {
  readonly mode = "PAPER" as const;
  readonly name = "edgebook_paper";
  private equity: string;
  private orders: NormalizedOrder[] = [];
  private fills: NormalizedFill[] = [];
  private positions = new Map<string, NormalizedPosition>();

  constructor(equity = "10000") {
    this.equity = equity;
  }

  async getAccountState(): Promise<AccountState> {
    return {
      currency: "USDT",
      equity: this.equity,
      available: this.equity,
      asOf: new Date().toISOString(),
    };
  }

  async getInstrument(symbol: string): Promise<InstrumentMeta> {
    return {
      symbol,
      tickSize: "0.01",
      lotSize: "0.001",
      minSize: "0.001",
      contractValue: "1",
      maxLeverage: "125",
      maxMarketSize: "1000000",
    };
  }

  async getOpenPositions(symbol?: string) {
    const all = [...this.positions.values()];
    return symbol ? all.filter((p) => p.symbol === symbol) : all;
  }

  async getOpenOrders(symbol?: string) {
    return this.orders.filter(
      (o) =>
        (o.status === "live" || o.status === "accepted") &&
        (!symbol || o.symbol === symbol),
    );
  }

  async placeOrder(req: PlaceOrderRequest): Promise<NormalizedOrder> {
    const id = randomUUID();
    const order: NormalizedOrder = {
      venueOrderId: id,
      clientOrderId: req.clientOrderId,
      symbol: req.symbol,
      side: req.side,
      status: "filled",
      size: req.size,
      price: req.price || "market",
    };
    this.orders.push(order);
    this.fills.push({
      venueFillId: randomUUID(),
      venueOrderId: id,
      symbol: req.symbol,
      side: req.side,
      price: req.price || "0",
      size: req.size,
      fee: "0",
      ts: Date.now(),
    });
    const side = req.side === "buy" ? "long" : "short";
    this.positions.set(req.symbol, {
      symbol: req.symbol,
      side,
      size: req.size,
      entryPrice: req.price || "0",
      leverage: req.leverage,
      unrealizedPnl: "0",
      marginMode: req.marginMode,
    });
    return order;
  }

  async cancelOrder(venueOrderId: string): Promise<void> {
    const o = this.orders.find((x) => x.venueOrderId === venueOrderId);
    if (o) o.status = "canceled";
  }

  async cancelAllStrategyOrders(symbol: string): Promise<void> {
    for (const o of this.orders) {
      if (o.symbol === symbol && (o.status === "live" || o.status === "accepted")) {
        o.status = "canceled";
      }
    }
  }

  async getOrder(venueOrderId: string) {
    return this.orders.find((o) => o.venueOrderId === venueOrderId) ?? null;
  }

  async getFills(symbol: string) {
    return this.fills.filter((f) => f.symbol === symbol);
  }

  async setOrPlaceStopLoss(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
  }): Promise<NormalizedOrder> {
    return {
      venueOrderId: randomUUID(),
      symbol: input.symbol,
      side: input.side,
      status: "live",
      size: input.size,
      price: input.triggerPrice,
      message: "paper-sl",
    };
  }

  async setOrPlaceTakeProfit(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
  }): Promise<NormalizedOrder> {
    return {
      venueOrderId: randomUUID(),
      symbol: input.symbol,
      side: input.side,
      status: "live",
      size: input.size,
      price: input.triggerPrice,
      message: "paper-tp",
    };
  }

  async closePosition(symbol: string): Promise<NormalizedOrder | null> {
    const pos = this.positions.get(symbol);
    if (!pos || pos.side === "flat") return null;
    this.positions.delete(symbol);
    const side: "buy" | "sell" = pos.side === "long" ? "sell" : "buy";
    return {
      venueOrderId: randomUUID(),
      symbol,
      side,
      status: "filled",
      size: pos.size,
    };
  }

  health() {
    return { ok: true as const };
  }
}
