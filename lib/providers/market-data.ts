import type { Candle } from "@/lib/automation/types";
import type { MarketQuote } from "@/lib/paper/types";

export interface MarketDataHealth {
  ok: boolean;
  lastTickTs: number | null;
  message?: string;
}

export interface MarketDataProviderV2 {
  readonly name: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribeTicker(symbol: string): Promise<void>;
  subscribeCandles(symbol: string, timeframe: string): Promise<void>;
  unsubscribe(symbol: string): Promise<void>;
  getLatestPrice(symbol: string): Promise<string | null>;
  getQuote(symbol: string): Promise<MarketQuote>;
  getRecentCandles(symbol: string, timeframe: string, limit?: number): Promise<Candle[]>;
  health(): MarketDataHealth;
}
