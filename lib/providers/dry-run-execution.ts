import type {
  AccountState,
  ExecutionProvider,
  InstrumentMeta,
  NormalizedOrder,
  PlaceOrderRequest,
} from "@/lib/providers/execution";
import { AutomationError } from "@/lib/automation/errors";

/** DRY_RUN — signals only; placeOrder refuses. */
export class DryRunExecutionProvider implements ExecutionProvider {
  readonly mode = "DRY_RUN" as const;
  readonly name = "edgebook_dry_run";

  async getAccountState(): Promise<AccountState> {
    return {
      currency: "USDT",
      equity: "0",
      available: "0",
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

  async getOpenPositions() {
    return [];
  }
  async getOpenOrders() {
    return [];
  }

  async placeOrder(_req: PlaceOrderRequest): Promise<NormalizedOrder> {
    void _req;
    throw new AutomationError(
      "CONFIG_REJECTED",
      "DRY_RUN mode does not place orders.",
    );
  }

  async cancelOrder(): Promise<void> {}
  async cancelAllStrategyOrders(): Promise<void> {}
  async getOrder() {
    return null;
  }
  async getFills() {
    return [];
  }
  async setOrPlaceStopLoss(): Promise<NormalizedOrder> {
    throw new AutomationError("CONFIG_REJECTED", "DRY_RUN has no stop placement.");
  }
  async setOrPlaceTakeProfit(): Promise<NormalizedOrder> {
    throw new AutomationError("CONFIG_REJECTED", "DRY_RUN has no TP placement.");
  }
  async closePosition(): Promise<NormalizedOrder | null> {
    return null;
  }
  health() {
    return { ok: true as const };
  }
}
