import { NETWORKS, sellOnce } from "@goodfor/issuer";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Demo stall: an ordinary x402 seller at $0.05 whose wallet is Goodfor's own demo wallet. The live
 * console uses it to bring a line to its edge in a few clicks; real purchases go to buy (usebuy.ai).
 */
async function handle(req: Request) {
  const payTo = process.env.GOODFOR_DEMO_STALL_ADDRESS as `0x${string}` | undefined;
  if (!payTo) return json({ error: "not configured" }, 503);
  const net = NETWORKS[(process.env.GOODFOR_NETWORK as "mainnet" | "testnet") ?? "mainnet"];
  const r = await sellOnce(
    {
      net,
      facilitatorUrl: net.facilitator,
      apiKey: process.env.X402_API_KEY,
      payTo,
      amount: "50000",
      resourceUrl: new URL(req.url).origin + "/api/demo/stall",
      description: "Goodfor demo stall: one $0.05 item",
    },
    req.headers.get("payment-signature"),
  );
  if (!r.paid) return json({ error: r.error ?? "payment required" }, 402, r.headers);
  return json({ item: "one demo item", paidBy: r.payer, settlement: r.transaction }, 200, r.headers);
}

export const GET = handle;
export const POST = handle;
