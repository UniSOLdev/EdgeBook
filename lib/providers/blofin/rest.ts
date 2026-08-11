import { AutomationError } from "@/lib/automation/errors";
import { assertDemoBaseUrl, getBlofinDemoConfig } from "@/lib/providers/blofin/config";
import { signBlofinRequest } from "@/lib/providers/blofin/sign";
import { logger } from "@/lib/logger";

type BlofinResponse<T> = { code: string; msg: string; data: T };

export async function blofinDemoRequest<T>(input: {
  method: "GET" | "POST";
  path: string; // begins with /api/v1...
  query?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
  auth?: boolean;
}): Promise<T> {
  const cfg = getBlofinDemoConfig();
  const baseUrl = assertDemoBaseUrl(cfg.baseUrl);
  const qs = input.query
    ? "?" +
      Object.entries(input.query)
        .filter(([, v]) => v != null && v !== "")
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
        .join("&")
    : "";
  const pathWithQuery = `${input.path}${qs}`;
  const bodyStr =
    input.method === "POST" && input.body ? JSON.stringify(input.body) : "";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (input.auth !== false) {
    if (!cfg.apiKey || !cfg.apiSecret || !cfg.passphrase) {
      throw new AutomationError(
        "CONFIG_REJECTED",
        "Missing BLOFIN_DEMO_API_KEY / SECRET / PASSPHRASE.",
      );
    }
    const { signature, timestamp, nonce } = signBlofinRequest({
      secret: cfg.apiSecret,
      method: input.method,
      pathWithQuery,
      body: bodyStr,
    });
    headers["ACCESS-KEY"] = cfg.apiKey;
    headers["ACCESS-SIGN"] = signature;
    headers["ACCESS-TIMESTAMP"] = timestamp;
    headers["ACCESS-NONCE"] = nonce;
    headers["ACCESS-PASSPHRASE"] = cfg.passphrase;
  }

  const url = `${baseUrl}${pathWithQuery}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: input.method,
      headers,
      body: bodyStr || undefined,
    });
  } catch (e) {
    logger.error("blofin demo request network error", {
      path: input.path,
      message: e instanceof Error ? e.message : "unknown",
    });
    throw new AutomationError("PROVIDER_OFFLINE", "BloFin DEMO network error", true);
  }

  if (res.status === 429) {
    throw new AutomationError("PROVIDER_OFFLINE", "BloFin DEMO rate limited", true);
  }

  const json = (await res.json()) as BlofinResponse<T>;
  if (String(json.code) !== "0") {
    logger.warn("blofin demo API rejection", {
      path: input.path,
      code: json.code,
      msg: json.msg,
    });
    throw new AutomationError(
      "ORDER_REJECTED",
      json.msg || `BloFin DEMO error code ${json.code}`,
    );
  }
  return json.data;
}

/** Public market endpoints — auth optional */
export async function blofinPublicGet<T>(
  path: string,
  query?: Record<string, string | undefined>,
): Promise<T> {
  return blofinDemoRequest<T>({ method: "GET", path, query, auth: false });
}
