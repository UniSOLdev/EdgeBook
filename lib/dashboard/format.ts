export function money(value: number, currency = "USD") {
  return value.toLocaleString(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  });
}

export function pnlClass(value: number | null | undefined) {
  if (value == null || Number.isNaN(value) || value === 0) return "eb-muted";
  return value > 0 ? "eb-pos" : "eb-neg";
}

export function pct(value: string | number | null | undefined, digits = 1) {
  if (value == null || value === "") return "—";
  return `${Number(value).toFixed(digits)}%`;
}

export function num(value: string | number | null | undefined, digits = 2) {
  if (value == null || value === "") return "—";
  return Number(value).toFixed(digits);
}
