import Decimal from "decimal.js";

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -21,
  toExpPos: 21,
});

export { Decimal };

export function D(value: string | number | Decimal): Decimal {
  if (value instanceof Decimal) return value;
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("Non-finite number is not allowed in risk math");
  }
  const d = new Decimal(value);
  if (!d.isFinite()) throw new Error("Non-finite decimal");
  return d;
}

export function isPositive(d: Decimal): boolean {
  return d.isFinite() && d.gt(0);
}

export function formatMoney(d: Decimal, dp = 2): string {
  return d.toFixed(dp);
}

export function formatQty(d: Decimal, dp = 8): string {
  return d.toFixed(dp).replace(/\.?0+$/, (m) => (m.includes(".") ? "" : m));
}
