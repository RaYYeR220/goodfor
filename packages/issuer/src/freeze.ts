import type { Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { HttpLikeRequest } from "./authorize";
import type { IssuerConfig } from "./config";
import { readStanding, readStandingAfter, type LineView } from "./line";
import { checkAgent } from "./self";

export type FreezeResult =
  | { ok: true; status: 200; tx: Hex; frozen: boolean; line: LineView }
  | { ok: false; status: number; code: string; message: string };

/** Any agent of a person can freeze or unfreeze that person's line; Goodfor pays the gas. */
export async function freezeLine(cfg: IssuerConfig, req: HttpLikeRequest): Promise<FreezeResult> {
  const who = await checkAgent(cfg, req);
  if (!who.ok) return { ok: false, status: who.status, code: who.code, message: who.message };
  let on = true;
  try {
    on = JSON.parse(req.rawBody || "{}").on !== false;
  } catch {
    return { ok: false, status: 400, code: "bad_request", message: "body must be JSON" };
  }
  const before = await readStanding(cfg, who.agent);
  if (before.nullifier === "0") {
    return { ok: false, status: 401, code: before.reason, message: "this agent has no line" };
  }
  const tx = await cfg.operatorClient.writeContract({
    address: cfg.bureau,
    abi: bureauAbi,
    functionName: "personFreeze",
    args: [BigInt(before.nullifier), on],
    chain: cfg.chain,
    account: cfg.operator,
  });
  const rcpt = await cfg.publicClient.waitForTransactionReceipt({ hash: tx, timeout: 30_000 });
  return { ok: true, status: 200, tx, frozen: on, line: await readStandingAfter(cfg, who.agent, rcpt.blockNumber, before) };
}
