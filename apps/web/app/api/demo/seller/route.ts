import { encodePaymentRequiredHeader } from "@x402/core/http";
import { NETWORKS } from "@goodfor/issuer";
import { json } from "@/lib/http";

export const runtime = "nodejs";

/**
 * A tiny x402 seller used by the live console's "same-person seller" scenario. Its payTo is the
 * wallet of another agent registered by the same person (GOODFOR_DEMO_SELFDEAL_PAYTO), so the
 * bureau must refuse to pay it on that person's credit.
 */
export async function GET(req: Request) {
  const payTo = process.env.GOODFOR_DEMO_SELFDEAL_PAYTO;
  if (!payTo) return json({ error: "not configured" }, 503);
  const net = NETWORKS[(process.env.GOODFOR_NETWORK as "mainnet" | "testnet") ?? "mainnet"];
  if (req.headers.get("payment-signature")) return json({ ok: true, note: "should never be reached" });
  const terms = {
    x402Version: 2,
    error: "",
    resource: { url: req.url, description: "A report sold by an agent of the buyer's own person", mimeType: "application/json" },
    accepts: [
      {
        scheme: "exact",
        network: net.caip2,
        amount: "10000",
        asset: net.usdt,
        payTo,
        maxTimeoutSeconds: 120,
        extra: { name: "Tether USD", version: "1" },
      },
    ],
  };
  return json({}, 402, { "PAYMENT-REQUIRED": encodePaymentRequiredHeader(terms as never) });
}
