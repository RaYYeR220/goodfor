import { HTTPFacilitatorClient } from "@x402/core/server";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequired, PaymentRequirements } from "@x402/core/types";
import { getAddress, parseEventLogs, type Address, type Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { IssuerConfig } from "./config";
import { readStanding, readStandingAfter, type LineView } from "./line";
import { sweepUncollected } from "./sweep";

export function statementTerms(cfg: IssuerConfig, line: LineView, resourceUrl: string): PaymentRequired {
  const amount = line.outstanding;
  const accepts = [cfg.net.usdt, cfg.net.usdc]
    .filter((a, i, all) => all.indexOf(a) === i)
    .map((asset) => {
      const d = cfg.net.domains[asset.toLowerCase()]!;
      return {
        scheme: "exact",
        network: cfg.net.caip2,
        amount,
        asset,
        payTo: cfg.float.address,
        maxTimeoutSeconds: 300,
        extra: { name: d.name, version: d.version },
      } as PaymentRequirements;
    });
  return {
    x402Version: 2,
    error: "",
    resource: {
      url: resourceUrl,
      description: `Goodfor statement for agent #${line.agentId}: ${amount} (6 decimals) owed on a shared line`,
      mimeType: "application/json",
    },
    accepts,
  };
}

export function paymentRequiredHeaders(pr: PaymentRequired): Record<string, string> {
  return { "PAYMENT-REQUIRED": encodePaymentRequiredHeader(pr), "Cache-Control": "no-store" };
}

function facilitator(cfg: IssuerConfig) {
  return new HTTPFacilitatorClient({
    url: cfg.facilitatorUrl,
    createAuthHeaders: async () => {
      const h: Record<string, string> = cfg.x402ApiKey ? { "X-API-Key": cfg.x402ApiKey } : {};
      return { verify: h, settle: h, supported: h };
    },
  } as never);
}

export type SettleOutcome =
  | {
      ok: true;
      status: 200;
      headers: Record<string, string>;
      payer: Address;
      amount: string;
      asset: Address;
      facilitatorTx: Hex;
      bureauTx: Hex;
      onTime: boolean;
      line: LineView;
    }
  | { ok: false; status: number; code: string; message: string; headers?: Record<string, string> };

/**
 * The statement is an ordinary x402 resource. A payment for it is verified and settled by
 * Celo's facilitator, then applied to the person's line on-chain, where the bureau re-checks
 * it against the token's own EIP-3009 state.
 */
export async function settleStatement(
  cfg: IssuerConfig,
  agent: Address,
  paymentHeader: string | null,
  resourceUrl: string,
): Promise<SettleOutcome> {
  let line = await readStanding(cfg, agent);
  if (line.nullifier !== "0" && !paymentHeader) {
    // Quote phase: drop purchases the sellers never collected before naming the amount owed.
    const voided = await sweepUncollected(cfg, BigInt(line.nullifier)).catch(() => []);
    if (voided.length) line = await readStanding(cfg, agent);
  }
  if (line.nullifier === "0") {
    return { ok: false, status: 404, code: "no_line", message: "this agent has no line (not human-backed)" };
  }
  if (BigInt(line.outstanding) === 0n) {
    return { ok: false, status: 409, code: "nothing_owed", message: "nothing is owed on this line" };
  }
  const terms = statementTerms(cfg, line, resourceUrl);
  if (!paymentHeader) {
    return {
      ok: false,
      status: 402,
      code: "payment_required",
      message: "pay the statement over x402",
      headers: paymentRequiredHeaders(terms),
    };
  }
  let payload: PaymentPayload;
  try {
    payload = decodePaymentSignatureHeader(paymentHeader);
  } catch {
    return { ok: false, status: 400, code: "bad_payment", message: "unreadable PAYMENT-SIGNATURE header" };
  }
  const accepted = payload.accepted as PaymentRequirements;
  const asset = getAddress(accepted.asset);
  const req = terms.accepts.find((a) => getAddress(a.asset) === asset);
  const amount = BigInt(accepted.amount);
  if (!req || getAddress(accepted.payTo) !== getAddress(cfg.float.address) || accepted.network !== cfg.net.caip2) {
    return { ok: false, status: 402, code: "wrong_terms", message: "payment must go to Goodfor's float on Celo", headers: paymentRequiredHeaders(terms) };
  }
  if (amount <= 0n || amount > BigInt(line.outstanding)) {
    return { ok: false, status: 402, code: "wrong_amount", message: "pay up to the outstanding amount", headers: paymentRequiredHeaders(terms) };
  }
  const requirements: PaymentRequirements = { ...req, amount: amount.toString() };
  const fac = facilitator(cfg);
  const v = await fac.verify(payload, requirements);
  if (!v.isValid) {
    return { ok: false, status: 402, code: "payment_invalid", message: v.invalidReason ?? "facilitator rejected the payment", headers: paymentRequiredHeaders(terms) };
  }
  const s = await fac.settle(payload, requirements);
  if (!s.success) {
    return { ok: false, status: 402, code: "settlement_failed", message: s.errorReason ?? "settlement failed", headers: paymentRequiredHeaders(terms) };
  }
  const p = payload.payload as {
    signature: Hex;
    authorization: { from: Hex; to: Hex; value: string; validAfter: string; validBefore: string; nonce: Hex };
  };
  // Wait until the token shows the authorization as used, then apply it to the line.
  await cfg.publicClient.waitForTransactionReceipt({ hash: s.transaction as Hex, timeout: 30_000 });
  const settleArgs = [
      BigInt(line.nullifier),
      asset,
      getAddress(p.authorization.from),
      BigInt(p.authorization.value),
      BigInt(p.authorization.validAfter),
      BigInt(p.authorization.validBefore),
      p.authorization.nonce,
      p.signature,
    ] as const;
  // settle() writes reputation inside try/catch; a bare estimate can leave that inner call
  // short of gas (it is caught, so the estimate still "succeeds"). Give it headroom.
  const estimate = await cfg.publicClient.estimateContractGas({
    address: cfg.bureau,
    abi: bureauAbi,
    functionName: "settle",
    args: settleArgs,
    account: cfg.operator,
  });
  const bureauTx = await cfg.operatorClient.writeContract({
    address: cfg.bureau,
    abi: bureauAbi,
    functionName: "settle",
    gas: estimate + 400_000n,
    args: [
      BigInt(line.nullifier),
      asset,
      getAddress(p.authorization.from),
      BigInt(p.authorization.value),
      BigInt(p.authorization.validAfter),
      BigInt(p.authorization.validBefore),
      p.authorization.nonce,
      p.signature,
    ],
    chain: cfg.chain,
    account: cfg.operator,
  });
  const rcpt = await cfg.publicClient.waitForTransactionReceipt({ hash: bureauTx, timeout: 30_000 });
  const [ev] = parseEventLogs({ abi: bureauAbi, eventName: "Settled", logs: rcpt.logs });
  const after = await readStandingAfter(cfg, agent, rcpt.blockNumber, line);
  return {
    ok: true,
    status: 200,
    headers: { "PAYMENT-RESPONSE": encodePaymentResponseHeader(s) },
    payer: getAddress(p.authorization.from),
    amount: amount.toString(),
    asset,
    facilitatorTx: s.transaction as Hex,
    bureauTx,
    onTime: Boolean(ev?.args.onTime),
    line: after,
  };
}
