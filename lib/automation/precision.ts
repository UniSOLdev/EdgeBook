import { D, Decimal } from "@/lib/risk/decimal";
import type { InstrumentMeta } from "@/lib/providers/execution";
import { AutomationError } from "@/lib/automation/errors";

export function roundToStep(value: string | number, step: string): string {
  const v = D(value);
  const s = D(step);
  if (!s.gt(0)) return v.toFixed();
  return v.div(s).toDecimalPlaces(0, Decimal.ROUND_DOWN).mul(s).toFixed();
}

/** Convert notional base-qty intent into venue size using contractValue/lot/min. */
export function toVenueSize(baseQty: string, instrument: InstrumentMeta): string {
  const contracts = D(baseQty).div(instrument.contractValue || "1");
  const size = roundToStep(contracts.toFixed(), instrument.lotSize);
  if (D(size).lt(instrument.minSize)) {
    throw new AutomationError(
      "INVALID_INSTRUMENT_PRECISION",
      `Size ${size} below minimum ${instrument.minSize}`,
    );
  }
  if (D(size).gt(instrument.maxMarketSize)) {
    throw new AutomationError(
      "INVALID_INSTRUMENT_PRECISION",
      `Size ${size} above max market size`,
    );
  }
  return size;
}

export function roundPrice(price: string, instrument: InstrumentMeta): string {
  return roundToStep(price, instrument.tickSize);
}
