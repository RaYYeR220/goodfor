import { getAddress, isAddress, type Address } from "viem";
import type { NetworkInfo } from "./networks.js";

/** A payment option as a seller lists it, normalised across x402 v1 and v2. */
export interface Offer {
  x402Version: 1 | 2;
  raw: Record<string, unknown>;
  scheme: string;
  network: string;
  asset: Address;
  payTo: Address;
  amount: bigint;
  maxTimeoutSeconds: number;
}

export interface PaymentRequiredDoc {
  x402Version: number;
  resource?: { url?: string; description?: string; mimeType?: string };
  accepts: Record<string, unknown>[];
  error?: string;
  extensions?: Record<string, unknown>;
}

export class UnsupportedPayment extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

/** Decode what a seller answered with HTTP 402: the v2 `payment-required` header wins, else the v1 body. */
export function readPaymentRequired(input: { header?: string | null; body?: unknown }): PaymentRequiredDoc {
  if (input.header) {
    const json = JSON.parse(Buffer.from(input.header, "base64").toString("utf8"));
    if (Array.isArray(json?.accepts)) return json as PaymentRequiredDoc;
  }
  const body = input.body as PaymentRequiredDoc | undefined;
  if (body && Array.isArray(body.accepts)) return body;
  throw new UnsupportedPayment("no_payment_terms", "the seller did not answer with x402 payment terms");
}

function toOffer(doc: PaymentRequiredDoc, a: Record<string, unknown>): Offer | null {
  const version = doc.x402Version === 1 ? 1 : 2;
  const amountStr = (version === 2 ? a.amount : a.maxAmountRequired) as string | undefined;
  const asset = a.asset as string | undefined;
  const payTo = a.payTo as string | undefined;
  if (!amountStr || !asset || !payTo || !isAddress(asset) || !isAddress(payTo)) return null;
  let amount: bigint;
  try {
    amount = BigInt(amountStr);
  } catch {
    return null;
  }
  return {
    x402Version: version,
    raw: a,
    scheme: String(a.scheme ?? ""),
    network: String(a.network ?? ""),
    asset: getAddress(asset),
    payTo: getAddress(payTo),
    amount,
    maxTimeoutSeconds: Number(a.maxTimeoutSeconds ?? 60),
  };
}

/**
 * Pick the offer Goodfor can pay: exact scheme, this chain, an asset Goodfor settles in,
 * at or under the per-purchase cap. USD₮ first, then USDC.
 */
export function chooseOffer(doc: PaymentRequiredDoc, net: NetworkInfo, cap: bigint): Offer {
  const ours = new Set([net.usdt.toLowerCase(), net.usdc.toLowerCase()]);
  const offers = doc.accepts
    .map((a) => toOffer(doc, a))
    .filter((o): o is Offer => o !== null)
    .filter((o) => o.scheme === "exact")
    .filter((o) => o.network === net.caip2 || o.network === net.v1Name)
    .filter((o) => ours.has(o.asset.toLowerCase()));
  if (offers.length === 0) {
    throw new UnsupportedPayment(
      "unsupported_payment",
      `the seller accepts no exact USD₮/USDC payment on ${net.caip2}`,
    );
  }
  const affordable = offers.filter((o) => o.amount > 0n && o.amount <= cap);
  if (affordable.length === 0) {
    const cheapest = offers.reduce((m, o) => (o.amount < m.amount ? o : m));
    throw new UnsupportedPayment(
      "over_draw_cap",
      `the price ${cheapest.amount} is above the per-purchase cap ${cap} (6-decimal units)`,
    );
  }
  const usdt = affordable.find((o) => o.asset.toLowerCase() === net.usdt.toLowerCase());
  return usdt ?? affordable[0]!;
}

/** "POST host/path", bounded to what the bureau accepts. */
export function memoFor(method: string, url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return `${method.toUpperCase()} ${url}`.slice(0, 160);
  }
  return `${method.toUpperCase()} ${u.host}${u.pathname}`.slice(0, 160);
}
