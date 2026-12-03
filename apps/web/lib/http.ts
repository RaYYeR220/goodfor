import "server-only";
import type { HttpLikeRequest } from "@goodfor/issuer";

export async function toIssuerRequest(req: Request): Promise<HttpLikeRequest> {
  const url = new URL(req.url);
  const rawBody = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
  return {
    method: req.method,
    pathWithQuery: url.pathname + url.search,
    rawBody,
    header: (n) => req.headers.get(n),
  };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE",
      ...headers,
    },
  });
}

export function agentParam(req: Request): `0x${string}` | null {
  const a = new URL(req.url).searchParams.get("agent");
  return a && /^0x[0-9a-fA-F]{40}$/.test(a) ? (a as `0x${string}`) : null;
}

export const CORS_PREFLIGHT = () =>
  new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers":
        "content-type, x-self-agent-signature, x-self-agent-timestamp, x-self-agent-address, x-self-agent-keytype, x-self-agent-key, payment-signature, x-payment",
      "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE",
    },
  });
