import { AutomationError } from "@/lib/automation/errors";
import type {
  AccountState,
  ExecutionProvider,
  InstrumentMeta,
  NormalizedFill,
  NormalizedOrder,
  NormalizedPosition,
  PlaceOrderRequest,
} from "@/lib/providers/execution";
import { hasBlofinDemoCredentials } from "@/lib/providers/blofin/config";
import { blofinDemoRequest, blofinPublicGet } from "@/lib/providers/blofin/rest";
import {
  normalizeFill,
  normalizeInstrument,
  normalizeOrder,
  normalizePosition,
} from "@/lib/providers/blofin/normalize";

export class BlofinDemoExecutionProvider implements ExecutionProvider {
  readonly mode = "BLOFIN_DEMO" as const;
  readonly name = "blofin_demo_execution";
  private healthy = true;
  private lastError?: string;

  private ensureCreds() {
    if (!hasBlofinDemoCredentials()) {
      throw new AutomationError(
        "CONFIG_REJECTED",
        "BloFin DEMO credentials not configured.",
      );
    }
  }

  async getAccountState(): Promise<AccountState> {
    this.ensureCreds();
    try {
      const data = await blofinDemoRequest<Record<string, string> | Record<string, string>[]>({
        method: "GET",
        path: "/api/v1/account/balance",
      });
      const row = Array.isArray(data) ? data[0] : data;
      this.healthy = true;
      return {
        currency: String(row?.currency ?? "USDT"),
        equity: String(row?.equity ?? row?.balance ?? "0"),
        available: String(row?.available ?? row?.availableBalance ?? row?.equity ?? "0"),
        asOf: new Date().toISOString(),
      };
    } catch (e) {
      this.healthy = false;
      this.lastError = e instanceof Error ? e.message : "balance failed";
      throw e;
    }
  }

  async getInstrument(symbol: string): Promise<InstrumentMeta> {
    const data = await blofinPublicGet<Array<Record<string, string>>>(
      "/api/v1/market/instruments",
      { instId: symbol },
    );
    const row = data[0];
    if (!row) throw new AutomationError("INVALID_INSTRUMENT_PRECISION", `Unknown ${symbol}`);
    return normalizeInstrument(row);
  }

  async getOpenPositions(symbol?: string): Promise<NormalizedPosition[]> {
    this.ensureCreds();
    const data = await blofinDemoRequest<Array<Record<string, string>>>({
      method: "GET",
      path: "/api/v1/account/positions",
      query: symbol ? { instId: symbol } : undefined,
    });
    return (data || []).map(normalizePosition);
  }

  async getOpenOrders(symbol?: string): Promise<NormalizedOrder[]> {
    this.ensureCreds();
    try {
      const data = await blofinDemoRequest<Array<Record<string, unknown>>>({
        method: "GET",
        path: "/api/v1/trade/orders-pending",
        query: symbol ? { instId: symbol } : undefined,
      });
      return (data || []).map(normalizeOrder);
    } catch {
      return [];
    }
  }

  async placeOrder(req: PlaceOrderRequest): Promise<NormalizedOrder> {
    this.ensureCreds();
    await blofinDemoRequest({
      method: "POST",
      path: "/api/v1/account/set-leverage",
      body: {
        instId: req.symbol,
        leverage: req.leverage,
        marginMode: req.marginMode,
        positionSide: req.positionSide || "net",
      },
    }).catch(() => {
      /* leverage may already be set */
    });

    const body: Record<string, unknown> = {
      instId: req.symbol,
      marginMode: req.marginMode,
      positionSide: req.positionSide || "net",
      side: req.side,
      orderType: req.orderType,
      size: req.size,
      clientOrderId: req.clientOrderId,
    };
    if (req.orderType === "limit" && req.price) body.price = req.price;
    if (req.stopLoss) {
      body.slTriggerPrice = req.stopLoss;
      body.slOrderPrice = "-1";
      body.slTriggerPriceType = "last";
    }
    if (req.takeProfit) {
      body.tpTriggerPrice = req.takeProfit;
      body.tpOrderPrice = "-1";
      body.tpTriggerPriceType = "last";
    }

    const data = await blofinDemoRequest<Record<string, unknown>>({
      method: "POST",
      path: "/api/v1/trade/order",
      body,
    });
    this.healthy = true;
    return normalizeOrder({ ...data, instId: req.symbol, side: req.side, size: req.size, state: "live" });
  }

  async cancelOrder(venueOrderId: string, symbol: string): Promise<void> {
    this.ensureCreds();
    await blofinDemoRequest({
      method: "POST",
      path: "/api/v1/trade/cancel-order",
      body: { instId: symbol, orderId: venueOrderId },
    });
  }

  async cancelAllStrategyOrders(symbol: string): Promise<void> {
    const open = await this.getOpenOrders(symbol);
    for (const o of open) {
      if (o.venueOrderId) await this.cancelOrder(o.venueOrderId, symbol);
    }
  }

  async getOrder(venueOrderId: string, symbol: string): Promise<NormalizedOrder | null> {
    this.ensureCreds();
    try {
      const data = await blofinDemoRequest<Record<string, unknown> | Array<Record<string, unknown>>>({
        method: "GET",
        path: "/api/v1/trade/orders",
        query: { instId: symbol, orderId: venueOrderId },
      });
      const row = Array.isArray(data) ? data[0] : data;
      return row ? normalizeOrder(row) : null;
    } catch {
      return null;
    }
  }

  async getFills(symbol: string): Promise<NormalizedFill[]> {
    this.ensureCreds();
    try {
      const data = await blofinDemoRequest<Array<Record<string, string>>>({
        method: "GET",
        path: "/api/v1/trade/fills",
        query: { instId: symbol },
      });
      return (data || []).map(normalizeFill);
    } catch {
      return [];
    }
  }

  async setOrPlaceStopLoss(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
    marginMode: "isolated" | "cross";
  }): Promise<NormalizedOrder> {
    this.ensureCreds();
    const data = await blofinDemoRequest<Record<string, unknown>>({
      method: "POST",
      path: "/api/v1/trade/order-tpsl",
      body: {
        instId: input.symbol,
        marginMode: input.marginMode,
        positionSide: "net",
        side: input.side,
        slTriggerPrice: input.triggerPrice,
        slOrderPrice: "-1",
        slTriggerPriceType: "last",
        size: input.size,
        reduceOnly: "true",
      },
    });
    return normalizeOrder({ ...data, instId: input.symbol, side: input.side, size: input.size, state: "live" });
  }

  async setOrPlaceTakeProfit(input: {
    symbol: string;
    side: "buy" | "sell";
    size: string;
    triggerPrice: string;
    marginMode: "isolated" | "cross";
  }): Promise<NormalizedOrder> {
    this.ensureCreds();
    const data = await blofinDemoRequest<Record<string, unknown>>({
      method: "POST",
      path: "/api/v1/trade/order-tpsl",
      body: {
        instId: input.symbol,
        marginMode: input.marginMode,
        positionSide: "net",
        side: input.side,
        tpTriggerPrice: input.triggerPrice,
        tpOrderPrice: "-1",
        tpTriggerPriceType: "last",
        size: input.size,
        reduceOnly: "true",
      },
    });
    return normalizeOrder({ ...data, instId: input.symbol, side: input.side, size: input.size, state: "live" });
  }

  async closePosition(symbol: string): Promise<NormalizedOrder | null> {
    const positions = await this.getOpenPositions(symbol);
    const pos = positions.find((p) => p.side !== "flat" && Number(p.size) > 0);
    if (!pos) return null;
    const side = pos.side === "long" ? "sell" : "buy";
    return this.placeOrder({
      symbol,
      side,
      size: pos.size,
      orderType: "market",
      marginMode: (pos.marginMode as "isolated" | "cross") || "isolated",
      leverage: pos.leverage || "1",
      clientOrderId: `close-${Date.now()}`,
      positionSide: "net",
    });
  }

  health() {
    return { ok: this.healthy, message: this.lastError };
  }
}
