import type { Candle } from "@/lib/automation/types";
import type {
  InstrumentMeta,
  NormalizedFill,
  NormalizedOrder,
  NormalizedPosition,
} from "@/lib/providers/execution";

export function normalizeInstrument(row: Record<string, string>): InstrumentMeta {
  return {
    symbol: row.instId,
    tickSize: row.tickSize,
    lotSize: row.lotSize,
    minSize: row.minSize,
    contractValue: row.contractValue,
    maxLeverage: row.maxLeverage,
    maxMarketSize: row.maxMarketSize,
  };
}

/** BloFin candles: [ts, open, high, low, close, volume, ..., confirm] */
export function normalizeCandles(rows: string[][], source = "blofin_demo"): Candle[] {
  return rows
    .map((r) => ({
      ts: Number(r[0]),
      open: String(r[1]),
      high: String(r[2]),
      low: String(r[3]),
      close: String(r[4]),
      volume: String(r[5] ?? "0"),
      confirmed: String(r[r.length - 1]) === "1",
      source,
    }))
    .sort((a, b) => a.ts - b.ts);
}

export function normalizeOrder(row: Record<string, unknown>): NormalizedOrder {
  const state = String(row.state ?? row.orderStatus ?? "accepted").toLowerCase();
  let status: NormalizedOrder["status"] = "accepted";
  if (state.includes("fill")) status = state.includes("partial") ? "partial" : "filled";
  else if (state.includes("cancel")) status = "canceled";
  else if (state.includes("live") || state.includes("new")) status = "live";
  else if (state.includes("reject")) status = "rejected";
  return {
    venueOrderId: String(row.orderId ?? row.tpslId ?? ""),
    clientOrderId: row.clientOrderId ? String(row.clientOrderId) : null,
    symbol: String(row.instId ?? ""),
    side: String(row.side) === "sell" ? "sell" : "buy",
    status,
    size: String(row.size ?? row.filledSize ?? "0"),
    price: row.price != null ? String(row.price) : null,
    message: row.msg != null ? String(row.msg) : undefined,
  };
}

export function normalizePosition(row: Record<string, string>): NormalizedPosition {
  const qty = Number(row.positions ?? 0);
  let side: NormalizedPosition["side"] = "flat";
  if (row.positionSide === "long" || qty > 0) side = "long";
  if (row.positionSide === "short" || qty < 0) side = "short";
  if (row.positionSide === "net") side = qty >= 0 ? (qty === 0 ? "flat" : "long") : "short";
  return {
    symbol: row.instId,
    side,
    size: String(Math.abs(qty)),
    entryPrice: row.averagePrice,
    leverage: row.leverage,
    unrealizedPnl: row.unrealizedPnl,
    marginMode: row.marginMode,
  };
}

export function normalizeFill(row: Record<string, string>): NormalizedFill {
  return {
    venueFillId: row.tradeId || row.fillId || row.billId,
    venueOrderId: row.orderId,
    symbol: row.instId,
    side: row.side === "sell" ? "sell" : "buy",
    price: row.fillPrice || row.price,
    size: row.fillSize || row.size,
    fee: row.fee || "0",
    ts: Number(row.ts || row.fillTime || Date.now()),
  };
}
