import { readStanding, readStatement } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, agentParam, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Every draw, void and payment on the person behind this agent, rebuilt from Celo logs. */
export async function GET(req: Request) {
  const agent = agentParam(req);
  if (!agent) return json({ ok: false, code: "bad_request", message: "?agent=0x… required" }, 400);
  const cfg = issuer();
  const line = await readStanding(cfg, agent);
  if (line.nullifier === "0") return json({ ok: false, code: line.reason, line }, 404);
  return json({ ok: true, line, statement: await readStatement(cfg, BigInt(line.nullifier)) });
}

export const OPTIONS = CORS_PREFLIGHT;
