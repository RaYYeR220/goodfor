import { SelfAgent } from "@selfxyz/agent-sdk";
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

export const DEFAULT_ISSUER = "https://goodfor-credit.vercel.app";

export interface GoodforOptions {
  /** The agent's Self Agent ID key (secp256k1). It signs requests; it never needs a balance. */
  privateKey: Hex;
  /** Goodfor issuer base URL. */
  issuer?: string;
  network?: "mainnet" | "testnet";
  /** Overrides for custom registries (tests). */
  registryAddress?: string;
  rpcUrl?: string;
  /** fetch implementation (defaults to global fetch). */
  fetch?: typeof fetch;
}

export interface CreditPurchase {
  draw: { id: string; tx: Hex; amount: string; asset: string; seller: string; memo: string };
  receipt: unknown;
  line: { limit: string; outstanding: string; available: string; agentId: string; nullifier: string };
}

export class CreditRefused extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly available?: string,
  ) {
    super(`${code}: ${message}`);
    this.name = "CreditRefused";
  }
}

export type CreditResponse = Response & { goodfor?: CreditPurchase };

/**
 * A fetch that signs every request with the agent's Self Agent ID key and, when a seller asks for
 * an x402 payment, gets it paid by Goodfor on the person's credit line instead of from the agent.
 */
export function createGoodfor(opts: GoodforOptions) {
  const issuer = (opts.issuer ?? DEFAULT_ISSUER).replace(/\/$/, "");
  const baseFetch = opts.fetch ?? fetch;
  const self = new SelfAgent({
    privateKey: opts.privateKey,
    network: opts.network ?? "mainnet",
    ...(opts.registryAddress ? { registryAddress: opts.registryAddress } : {}),
    ...(opts.rpcUrl ? { rpcUrl: opts.rpcUrl } : {}),
  } as never);
  const address = privateKeyToAccount(opts.privateKey).address;

  /** Sign every attempt afresh: x402 retries reuse the request, and a reused signature is a replay. */
  const signedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req = new Request(input, init);
    const body = ["GET", "HEAD"].includes(req.method) ? undefined : await req.clone().text();
    const headers = new Headers(req.headers);
    const sig = await self.signRequest(req.method, req.url, body);
    for (const [k, v] of Object.entries(sig)) headers.set(k, v);
    if (body && !headers.has("content-type")) headers.set("content-type", "application/json");
    return baseFetch(req.url, { method: req.method, headers, body });
  };

  async function fetchOnCredit(input: string | URL, init: RequestInit = {}): Promise<CreditResponse> {
    const url = String(input);
    const method = (init.method ?? "GET").toUpperCase();
    const first = await signedFetch(url, init);
    if (first.status !== 402) return first;

    const header = first.headers.get("payment-required");
    let body: unknown;
    try {
      body = await first.clone().json();
    } catch {
      body = undefined;
    }
    const auth = await signedFetch(`${issuer}/api/v1/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resource: url, method, paymentRequired: { header, body } }),
    });
    const text = await auth.text();
    let verdict: Record<string, unknown>;
    try {
      verdict = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new CreditRefused(auth.status, "issuer_unavailable", text.slice(0, 200) || `issuer answered HTTP ${auth.status}`);
    }
    if (!verdict.ok) {
      throw new CreditRefused(
        auth.status,
        String(verdict.code ?? "refused"),
        String(verdict.message ?? ""),
        verdict.available as string | undefined,
      );
    }
    const pay = (verdict.payment as { headers: Record<string, string> }).headers;
    const retryHeaders = new Headers(init.headers);
    for (const [k, v] of Object.entries(pay)) retryHeaders.set(k, v);
    const paid = (await signedFetch(url, { ...init, method, headers: retryHeaders })) as CreditResponse;
    paid.goodfor = {
      draw: verdict.draw as CreditPurchase["draw"],
      receipt: verdict.receipt,
      line: verdict.line as CreditPurchase["line"],
    };
    return paid;
  }

  async function getJson(path: string) {
    const r = await baseFetch(`${issuer}${path}`);
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.json();
  }

  return {
    address,
    issuer,
    /** fetch that pays x402 sellers on credit. */
    fetch: fetchOnCredit,
    /** fetch that only adds the Self signature. */
    signedFetch,
    /** The person's line as this agent sees it (limit, outstanding, available, due date). */
    line: () => getJson(`/api/v1/line?agent=${address}`),
    /** Every draw, void and payment on the person's line, rebuilt from the chain. */
    statement: () => getJson(`/api/v1/statement?agent=${address}`),
    /**
     * Pay the statement over x402 from a wallet that holds USD₮ or USDC on Celo
     * (the person's wallet, or this agent's key if the person funded it for the moment).
     */
    async settle(payerKey: Hex = opts.privateKey) {
      const client = new x402Client();
      client.register("eip155:*", new ExactEvmScheme(privateKeyToAccount(payerKey)));
      client.setSpendControls({ maxAmountPerPayment: "$5" } as never);
      const pay = wrapFetchWithPayment(baseFetch, client);
      const r = await pay(`${issuer}/api/v1/settle?agent=${address}`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(`settle: ${j.code ?? r.status} ${j.message ?? ""}`);
      return j;
    },
    /** Freeze (or unfreeze) the person's line from any of their agents. Gas is on Goodfor. */
    async freeze(on = true) {
      const r = await signedFetch(`${issuer}/api/v1/freeze`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ on }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(`freeze: ${j.code ?? r.status} ${j.message ?? ""}`);
      return j;
    },
  };
}

export type Goodfor = ReturnType<typeof createGoodfor>;
