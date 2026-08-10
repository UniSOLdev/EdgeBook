import { createHmac, randomUUID } from "node:crypto";

/** Official BloFin signing: HMAC-SHA256(prehash) → hex → Base64(hex utf8 bytes). */
export function signBlofinRequest(input: {
  secret: string;
  method: string;
  pathWithQuery: string;
  body?: string;
  timestamp?: string;
  nonce?: string;
}): { signature: string; timestamp: string; nonce: string } {
  const timestamp = input.timestamp ?? String(Date.now());
  const nonce = input.nonce ?? randomUUID();
  const body = input.body ?? "";
  const prehash = `${input.pathWithQuery}${input.method.toUpperCase()}${timestamp}${nonce}${body}`;
  const hex = createHmac("sha256", input.secret).update(prehash).digest("hex");
  const signature = Buffer.from(hex, "utf8").toString("base64");
  return { signature, timestamp, nonce };
}

export function signBlofinWsLogin(secret: string): {
  sign: string;
  timestamp: string;
  nonce: string;
} {
  const timestamp = String(Date.now());
  const nonce = timestamp;
  const path = "/users/self/verify";
  const method = "GET";
  const prehash = `${path}${method}${timestamp}${nonce}`;
  const hex = createHmac("sha256", secret).update(prehash).digest("hex");
  return {
    sign: Buffer.from(hex, "utf8").toString("base64"),
    timestamp,
    nonce,
  };
}
