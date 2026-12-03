import { createGoodfor, CreditRefused } from "@goodfor/agent";
import { generatePrivateKey } from "viem/accounts";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Judge console. Each scenario runs a real agent against the live issuer on Celo mainnet. The demo
 * agents' Self keys stay on the server; a visitor needs no wallet, key or funds.
 */
type Scenario = "unverified" | "buy" | "sibling" | "selfdeal" | "line" | "fill" | "settle" | "freeze" | "unfreeze";

const lastRun = new Map<string, number>();

function origin(req: Request) {
  return process.env.GOODFOR_PUBLIC_URL ?? new URL(req.url).origin;
}

function agent(key: string | undefined, issuer: string) {
  if (!key) throw new Error("demo agent not configured");
  return createGoodfor({ privateKey: key as `0x${string}`, issuer });
}

export async function POST(req: Request) {
  const scenario = new URL(req.url).searchParams.get("scenario") as Scenario | null;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  const now = Date.now();
  if (scenario !== "line" && now - (lastRun.get(ip) ?? 0) < 4000) {
    return json({ ok: false, code: "slow_down", message: "one scenario every few seconds" }, 429);
  }
  lastRun.set(ip, now);
  const issuer = origin(req);
  const started = Date.now();
  const buyUrl = process.env.GOODFOR_DEMO_BUY_URL ?? "https://gateway.usebuy.ai/v1/browser/sessions";
  const buyBody = process.env.GOODFOR_DEMO_BUY_BODY ?? JSON.stringify({ durationMinutes: 1 });
  try {
    switch (scenario) {
      case "unverified": {
        const stranger = createGoodfor({ privateKey: generatePrivateKey(), issuer });
        await stranger.fetch(buyUrl, { method: "POST", body: buyBody });
        return json({ ok: false, scenario, unexpected: "the stranger was served" }, 500);
      }
      case "buy": {
        const a = agent(process.env.GOODFOR_AGENT_A_PK, issuer);
        const res = await a.fetch(buyUrl, { method: "POST", body: buyBody });
        const body = await res.text();
        return json({ ok: res.ok, scenario, agent: a.address, sellerStatus: res.status, seller: new URL(buyUrl).host, sellerReply: body.slice(0, 400), draw: res.goodfor?.draw, line: res.goodfor?.line, ms: Date.now() - started });
      }
      case "sibling": {
        const b = agent(process.env.GOODFOR_AGENT_B_PK, issuer);
        const res = await b.fetch(buyUrl, { method: "POST", body: buyBody });
        return json({ ok: res.ok, scenario, agent: b.address, sellerStatus: res.status, draw: res.goodfor?.draw, line: res.goodfor?.line, ms: Date.now() - started });
      }
      case "selfdeal": {
        const a = agent(process.env.GOODFOR_AGENT_A_PK, issuer);
        await a.fetch(`${issuer}/api/demo/seller`);
        return json({ ok: false, scenario, unexpected: "a same-person seller was paid" }, 500);
      }
      case "fill": {
        // bring the shared line close to the edge at the demo stall ($0.05 per item)
        const a = agent(process.env.GOODFOR_AGENT_A_PK, issuer);
        const res = await a.fetch(`${issuer}/api/demo/stall`, { method: "POST" });
        return json({ ok: res.ok, scenario, agent: a.address, sellerStatus: res.status, draw: res.goodfor?.draw, line: res.goodfor?.line, ms: Date.now() - started });
      }
      case "settle": {
        // the demo stall's wallet pays the person's statement back over x402
        const a = agent(process.env.GOODFOR_AGENT_A_PK, issuer);
        const out = await a.settle(process.env.GOODFOR_DEMO_STALL_PK as `0x${string}`);
        return json({ ok: true, scenario, settlement: out, ms: Date.now() - started });
      }
      case "freeze":
      case "unfreeze": {
        const b = agent(process.env.GOODFOR_AGENT_B_PK, issuer);
        const out = await b.freeze(scenario === "freeze");
        return json({ ok: true, scenario, result: out, ms: Date.now() - started });
      }
      case "line": {
        const a = agent(process.env.GOODFOR_AGENT_A_PK, issuer);
        const b = agent(process.env.GOODFOR_AGENT_B_PK, issuer);
        const [la, lb] = await Promise.all([a.line(), b.line()]);
        return json({ ok: true, scenario, agents: [la, lb] });
      }
      default:
        return json({ ok: false, code: "bad_request", message: "scenario = unverified | buy | sibling | selfdeal | fill | settle | freeze | unfreeze | line" }, 400);
    }
  } catch (e) {
    if (e instanceof CreditRefused) {
      return json({ ok: true, scenario, refused: true, status: e.status, code: e.code, message: e.message, available: e.available, ms: Date.now() - started });
    }
    return json({ ok: false, scenario, code: "error", message: (e as Error).message.slice(0, 300) }, 500);
  }
}
