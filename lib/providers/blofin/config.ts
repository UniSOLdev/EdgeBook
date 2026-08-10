import { AutomationError } from "@/lib/automation/errors";

export const BLOFIN_DEMO_REST = "https://demo-trading-openapi.blofin.com";
export const BLOFIN_DEMO_WS_PUBLIC = "wss://demo-trading-openapi.blofin.com/ws/public";
export const BLOFIN_DEMO_WS_PRIVATE = "wss://demo-trading-openapi.blofin.com/ws/private";

const FORBIDDEN_HOSTS = [
  "openapi.blofin.com",
  "www.blofin.com",
];

export function assertDemoBaseUrl(url: string): string {
  const trimmed = url.replace(/\/$/, "");
  let host: string;
  try {
    host = new URL(trimmed).host;
  } catch {
    throw new AutomationError("CONFIG_REJECTED", `Invalid BloFin base URL: ${url}`);
  }
  if (FORBIDDEN_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
    throw new AutomationError(
      "LIVE_TRADING_FORBIDDEN",
      `Production BloFin host rejected: ${host}. EdgeBook allows DEMO only.`,
    );
  }
  if (!host.includes("demo-trading")) {
    throw new AutomationError(
      "LIVE_TRADING_FORBIDDEN",
      `BloFin base URL must be the official demo-trading host. Got: ${host}`,
    );
  }
  return trimmed;
}

export function getBlofinDemoConfig() {
  const baseUrl = assertDemoBaseUrl(
    process.env.BLOFIN_DEMO_BASE_URL || BLOFIN_DEMO_REST,
  );
  return {
    baseUrl,
    apiKey: process.env.BLOFIN_DEMO_API_KEY || "",
    apiSecret: process.env.BLOFIN_DEMO_API_SECRET || "",
    passphrase: process.env.BLOFIN_DEMO_API_PASSPHRASE || "",
    wsPublic: BLOFIN_DEMO_WS_PUBLIC,
    wsPrivate: BLOFIN_DEMO_WS_PRIVATE,
  };
}

export function hasBlofinDemoCredentials(): boolean {
  const c = getBlofinDemoConfig();
  return Boolean(c.apiKey && c.apiSecret && c.passphrase);
}
