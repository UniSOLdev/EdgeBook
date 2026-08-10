import { AutomationError } from "@/lib/automation/errors";
import type { Candle } from "@/lib/automation/types";
import type { MarketDataHealth, MarketDataProviderV2 } from "@/lib/providers/market-data";
import { blofinPublicGet } from "@/lib/providers/blofin/rest";
import { normalizeCandles } from "@/lib/providers/blofin/normalize";
import type { MarketQuote } from "@/lib/paper/types";

const TF_MAP: Record<string, string> = {
  "1m": "1m",
  "3m": "3m",
  "5m": "5m",
  "15m": "15m",
  "1H": "1H",
  "4H": "4H",
};

export class BlofinDemoMarketDataProvider implements MarketDataProviderV2 {
  readonly name = "blofin_demo_market";
  private lastTickTs: number | null = null;
  private prices = new Map<string, string>();
  private connected = false;
  private freshnessMs: number;

  constructor(freshnessMs = 15_000) {
    this.freshnessMs = freshnessMs;
  }

  async connect(): Promise<void> {
    this.connected = true;
  }
  async disconnect(): Promise<void> {
    this.connected = false;
  }
  async subscribeTicker(symbol: string): Promise<void> {
    await this.getQuote(symbol);
  }
  async subscribeCandles(symbol: string, timeframe: string): Promise<void> {
    await this.getRecentCandles(symbol, timeframe, 5);
  }
  async unsubscribe(symbol?: string): Promise<void> {
    void symbol;
  }

  async getLatestPrice(symbol: string): Promise<string | null> {
    const q = await this.getQuote(symbol);
    return q.last ?? null;
  }

  async getQuote(symbol: string): Promise<MarketQuote> {
    const data = await blofinPublicGet<Array<Record<string, string>>>(
      "/api/v1/market/tickers",
      { instId: symbol },
    );
    const row = data[0];
    if (!row) throw new AutomationError("STALE_MARKET_DATA", `No ticker for ${symbol}`);
    // Prefer exchange ticker ts when fresh; always record fetch time for health.
    const exchangeTs = Number(row.ts || 0);
    this.lastTickTs = exchangeTs > 0 ? exchangeTs : Date.now();
    this.prices.set(symbol, row.last);
    return {
      symbol,
      bid: row.bidPrice,
      ask: row.askPrice,
      last: row.last,
      asOf: new Date(this.lastTickTs).toISOString(),
    };
  }

  async getRecentCandles(symbol: string, timeframe: string, limit = 100): Promise<Candle[]> {
    const bar = TF_MAP[timeframe] || timeframe;
    const data = await blofinPublicGet<string[][]>("/api/v1/market/candles", {
      instId: symbol,
      bar,
      limit: String(limit),
    });
    const candles = normalizeCandles(data);
    // Candle open time can be older than freshness window — mark successful fetch time.
    this.lastTickTs = Date.now();
    return candles;
  }

  health(): MarketDataHealth {
    if (!this.connected) return { ok: false, lastTickTs: this.lastTickTs, message: "Disconnected" };
    if (this.lastTickTs == null) return { ok: false, lastTickTs: null, message: "No ticks yet" };
    const age = Date.now() - this.lastTickTs;
    if (age > this.freshnessMs) {
      return { ok: false, lastTickTs: this.lastTickTs, message: `Stale ticker (${age}ms)` };
    }
    return { ok: true, lastTickTs: this.lastTickTs };
  }
}
