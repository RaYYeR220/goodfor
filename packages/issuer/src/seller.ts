import { HTTPFacilitatorClient } from "@x402/core/server";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequired, PaymentRequirements } from "@x402/core/types";
import { getAddress, type Address } from "viem";
import type { NetworkInfo } from "./networks";

export interface SellOptions {
  net: NetworkInfo;
  facilitatorUrl: string;
  apiKey?: string;
  payTo: Address;
  amount: string;
  resourceUrl: string;
  description: string;
}

export type SellResult =
  | { paid: false; status: 402; headers: Record<string, string>; error?: string }
  | { paid: true; status: 200; headers: Record<string, string>; payer: string; transaction: string };

/** A minimal x402 seller: answer 402 with terms, or verify + settle a payment through the facilitator. */
export async function sellOnce(o: SellOptions, paymentHeader: string | null): Promise<SellResult> {
  const d = o.net.domains[o.net.usdt.toLowerCase()]!;
  const req: PaymentRequirements = {
    scheme: "exact",
    network: o.net.caip2,
    amount: o.amount,
    asset: o.net.usdt,
    payTo: getAddress(o.payTo),
    maxTimeoutSeconds: 120,
    extra: { name: d.name, version: d.version },
  } as PaymentRequirements;
  const terms: PaymentRequired = {
    x402Version: 2,
    error: "",
    resource: { url: o.resourceUrl, description: o.description, mimeType: "application/json" },
    accepts: [req],
  };
  const unpaid = (error?: string): SellResult => ({
    paid: false,
    status: 402,
    headers: { "PAYMENT-REQUIRED": encodePaymentRequiredHeader(terms), "Cache-Control": "no-store" },
    error,
  });
  if (!paymentHeader) return unpaid();
  let payload: PaymentPayload;
  try {
    payload = decodePaymentSignatureHeader(paymentHeader);
  } catch {
    return unpaid("unreadable payment");
  }
  const fac = new HTTPFacilitatorClient({
    url: o.facilitatorUrl,
    createAuthHeaders: async () => {
      const h: Record<string, string> = o.apiKey ? { "X-API-Key": o.apiKey } : {};
      return { verify: h, settle: h, supported: h };
    },
  } as never);
  const v = await fac.verify(payload, req);
  if (!v.isValid) return unpaid(v.invalidReason ?? "invalid payment");
  const s = await fac.settle(payload, req);
  if (!s.success) return unpaid(s.errorReason ?? "settlement failed");
  return { paid: true, status: 200, headers: { "PAYMENT-RESPONSE": encodePaymentResponseHeader(s) }, payer: s.payer ?? "", transaction: s.transaction };
}
