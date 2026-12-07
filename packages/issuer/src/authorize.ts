import { erc20Abi, keccak256, parseEventLogs, toBytes, type Address, type Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { IssuerConfig } from "./config";
import { DRAW_CAP } from "./networks";
import { signFromFloat } from "./payload";
import { refusalFrom, type Refusal } from "./refusals";
import { chooseOffer, memoFor, readPaymentRequired, UnsupportedPayment } from "./requirements";
import { checkAgent } from "./self";
import { readStanding, type LineView } from "./line";

/** What an agent sends to /authorize after a seller answered 402. Signed with its Self Agent ID key. */
export interface AuthorizeBody {
  resource: string;
  method?: string;
  /** The seller's 402: the base64 `payment-required` header (v2) and/or the JSON body (v1). */
  paymentRequired: { header?: string | null; body?: unknown };
}

export interface HttpLikeRequest {
  method: string;
  pathWithQuery: string;
  rawBody: string;
  header: (name: string) => string | null;
}

export interface Approved {
  ok: true;
  status: 200;
  payment: { headers: Record<string, string> };
  draw: {
    id: string;
    tx: Hex;
    amount: string;
    asset: Address;
    seller: Address;
    memo: string;
    nonce: Hex;
    validBefore: string;
  };
  /** Keep this: it ties the draw to the exact request this agent signed. */
  receipt: {
    agent: Address;
    ref: Hex;
    signedRequest: { method: string; path: string; timestamp: string; signature: string; bodySha3: Hex };
  };
  line: LineView;
}

export type AuthorizeResult = Approved | ({ ok: false } & Refusal);

export async function authorize(cfg: IssuerConfig, req: HttpLikeRequest): Promise<AuthorizeResult> {
  // 1. Who is asking: a Self-signed request from a human-backed agent, or nobody.
  const who = await checkAgent(cfg, req);
  if (!who.ok) return { ok: false, status: who.status, code: who.code, message: who.message };

  // 2. What the seller wants.
  let body: AuthorizeBody;
  try {
    body = JSON.parse(req.rawBody);
  } catch {
    return { ok: false, status: 400, code: "bad_request", message: "body must be JSON" };
  }
  if (!body?.resource || !body?.paymentRequired) {
    return { ok: false, status: 400, code: "bad_request", message: "resource and paymentRequired are required" };
  }
  let doc, offer;
  try {
    doc = readPaymentRequired(body.paymentRequired);
    offer = chooseOffer(doc, cfg.net, DRAW_CAP);
  } catch (e) {
    if (e instanceof UnsupportedPayment) {
      return { ok: false, status: e.code === "over_draw_cap" ? 403 : 422, code: e.code, message: e.message };
    }
    return { ok: false, status: 400, code: "bad_request", message: "unreadable payment terms" };
  }
  if (offer.payTo.toLowerCase() === cfg.float.address.toLowerCase()) {
    return { ok: false, status: 403, code: "self_dealing", message: "Goodfor does not lend to pay Goodfor" };
  }

  // 3. Can the float cover it.
  const floatBalance = await cfg.publicClient.readContract({
    address: offer.asset,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [cfg.float.address],
  });
  if (floatBalance < offer.amount) {
    return { ok: false, status: 503, code: "float_empty", message: "Goodfor's float is empty right now" };
  }

  // 4. Sign the payment locally; it is released only after the bureau records the draw.
  const signed = await signFromFloat(cfg.float, cfg.net, doc, offer);
  const signature = req.header("x-self-agent-signature")!;
  const ref = keccak256(toBytes(signature));
  const memo = memoFor(body.method ?? "GET", body.resource);
  const args = [who.agent, offer.payTo, offer.asset, offer.amount, signed.nonce, signed.validBefore, ref, memo] as const;

  const before = await readStanding(cfg, who.agent);

  // 5. The bureau decides. A revert here is the refusal.
  try {
    await cfg.publicClient.simulateContract({
      account: cfg.operator,
      address: cfg.bureau,
      abi: bureauAbi,
      functionName: "draw",
      args,
    });
  } catch (e) {
    const r = refusalFrom(e);
    if (r) return { ok: false, ...r };
    return { ok: false, status: 503, code: "chain_unavailable", message: (e as Error).message.slice(0, 200) };
  }
  let tx: Hex;
  try {
    // standing() reads the Celo Agent Visa inside try/catch; keep headroom over a bare estimate.
    const estimate = await cfg.publicClient.estimateContractGas({
      address: cfg.bureau,
      abi: bureauAbi,
      functionName: "draw",
      args,
      account: cfg.operator,
    });
    tx = await cfg.operatorClient.writeContract({
      address: cfg.bureau,
      abi: bureauAbi,
      functionName: "draw",
      gas: estimate + 150_000n,
      args,
      chain: cfg.chain,
      account: cfg.operator,
    });
  } catch (e) {
    const r = refusalFrom(e);
    if (r) return { ok: false, ...r };
    return { ok: false, status: 503, code: "chain_unavailable", message: (e as Error).message.slice(0, 200) };
  }
  const rcpt = await cfg.publicClient.waitForTransactionReceipt({ hash: tx, timeout: 30_000 });
  if (rcpt.status !== "success") {
    // Lost a race with another agent of the same person: re-simulate for the reason.
    try {
      await cfg.publicClient.simulateContract({
        account: cfg.operator,
        address: cfg.bureau,
        abi: bureauAbi,
        functionName: "draw",
        args,
      });
    } catch (e) {
      const r = refusalFrom(e);
      if (r) return { ok: false, ...r };
    }
    return { ok: false, status: 409, code: "draw_reverted", message: `draw reverted on-chain (${tx})` };
  }
  const [ev] = parseEventLogs({ abi: bureauAbi, eventName: "Drawn", logs: rcpt.logs });
  // The line after this draw, from the state just before it (no read-after-write on a lagging RPC).
  const outstanding = BigInt(before.outstanding) + offer.amount;
  const line: LineView = {
    ...before,
    outstanding: outstanding.toString(),
    available: (BigInt(before.limit) > outstanding ? BigInt(before.limit) - outstanding : 0n).toString(),
  };
  const bodySha3 = keccak256(toBytes(req.rawBody));

  return {
    ok: true,
    status: 200,
    payment: { headers: signed.headers },
    draw: {
      id: String(ev?.args.drawId ?? 0n),
      tx,
      amount: offer.amount.toString(),
      asset: offer.asset,
      seller: offer.payTo,
      memo,
      nonce: signed.nonce,
      validBefore: signed.validBefore.toString(),
    },
    receipt: {
      agent: who.agent,
      ref,
      signedRequest: {
        method: req.method,
        path: req.pathWithQuery,
        timestamp: req.header("x-self-agent-timestamp") ?? "",
        signature,
        bodySha3,
      },
    },
    line,
  };
}
