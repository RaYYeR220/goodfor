import { readStanding } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, agentParam, json } from "@/lib/http";

export const runtime = "nodejs";

/** Public: what any merchant can check about an agent before serving it on credit. */
export async function GET(req: Request) {
  const agent = agentParam(req);
  if (!agent) return json({ ok: false, code: "bad_request", message: "?agent=0x… required" }, 400);
  return json(await readStanding(issuer(), agent));
}

export const OPTIONS = CORS_PREFLIGHT;
