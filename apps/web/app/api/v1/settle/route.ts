import { settleStatement } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, agentParam, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

/** The statement is an x402 resource: 402 with the amount owed, then pay it like any other API. */
async function handle(req: Request) {
  const agent = agentParam(req);
  if (!agent) return json({ ok: false, code: "bad_request", message: "?agent=0x… required" }, 400);
  const payment = req.headers.get("payment-signature") ?? req.headers.get("x-payment");
  const r = await settleStatement(issuer(), agent, payment, req.url);
  return json(r, r.status, r.headers ?? {});
}

export const GET = handle;
export const POST = handle;
export const OPTIONS = CORS_PREFLIGHT;
