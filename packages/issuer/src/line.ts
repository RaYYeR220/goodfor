import { getAddress, type Address, type Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { IssuerConfig } from "./config";

export const REASON_CODES: Record<number, string> = {
  0: "ok",
  1: "not_human_backed",
  2: "proof_stale",
  5: "frozen",
  6: "defaulted",
};

export interface LineView {
  agent: Address;
  ok: boolean;
  reason: string;
  agentId: string;
  nullifier: string;
  limit: string;
  outstanding: string;
  available: string;
  dueAt: number;
  visaTier: number;
  adultScreened: boolean;
}

export async function readStanding(cfg: IssuerConfig, agent: Address, atBlock?: bigint): Promise<LineView> {
  const s = await cfg.publicClient.readContract({
    address: cfg.bureau,
    abi: bureauAbi,
    functionName: "standing",
    args: [getAddress(agent)],
    ...(atBlock ? { blockNumber: atBlock } : {}),
  });
  return {
    agent: getAddress(agent),
    ok: s.ok,
    reason: REASON_CODES[s.reason] ?? `reason_${s.reason}`,
    agentId: s.agentId.toString(),
    nullifier: s.nullifier.toString(),
    limit: s.limit.toString(),
    outstanding: s.outstanding.toString(),
    available: s.available.toString(),
    dueAt: Number(s.dueAt),
    visaTier: s.visaTier,
    adultScreened: s.adultScreened,
  };
}

/**
 * The line right after a write we just made. Public RPC nodes can lag a block behind the receipt,
 * so try the receipt's block a few times, then fall back to latest. Never throws: the caller has
 * already moved money and must still answer.
 */
export async function readStandingAfter(cfg: IssuerConfig, agent: Address, block: bigint, fallback: LineView): Promise<LineView> {
  const withTimeout = <T,>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  for (let i = 0; i < 3; i++) {
    try {
      return await withTimeout(readStanding(cfg, agent, block), 2500);
    } catch {
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  try {
    return await withTimeout(readStanding(cfg, agent), 4000);
  } catch {
    return fallback;
  }
}

export interface StatementItem {
  kind: "draw" | "void" | "settlement";
  drawId?: string;
  agentId?: string;
  agent?: Address;
  seller?: Address;
  asset?: Address;
  amount: string;
  memo?: string;
  ref?: Hex;
  nonce?: Hex;
  from?: Address;
  onTime?: boolean;
  tx: Hex;
  block: string;
}

export interface Statement {
  nullifier: string;
  items: StatementItem[];
  drawn: string;
  settled: string;
  voided: string;
}

/** Rebuild a person's statement from bureau logs alone. */
export async function readStatement(cfg: IssuerConfig, nullifier: bigint): Promise<Statement> {
  const latest = await cfg.publicClient.getBlockNumber();
  const step = 50_000n;
  const items: StatementItem[] = [];
  for (let from = cfg.bureauDeployBlock; from <= latest; from += step) {
    const to = from + step - 1n > latest ? latest : from + step - 1n;
    const logs = await cfg.publicClient.getContractEvents({
      address: cfg.bureau,
      abi: bureauAbi,
      fromBlock: from,
      toBlock: to,
      args: { nullifier } as never,
    });
    for (const l of logs) {
      const a = l.args as Record<string, unknown>;
      if (l.eventName === "Drawn") {
        items.push({
          kind: "draw",
          drawId: String(a.drawId),
          agentId: String(a.agentId),
          agent: a.agent as Address,
          seller: a.seller as Address,
          asset: a.asset as Address,
          amount: String(a.amount),
          memo: a.memo as string,
          ref: a.ref as Hex,
          nonce: a.nonce as Hex,
          tx: l.transactionHash!,
          block: String(l.blockNumber),
        });
      } else if (l.eventName === "Voided") {
        items.push({ kind: "void", drawId: String(a.drawId), amount: String(a.amount), tx: l.transactionHash!, block: String(l.blockNumber) });
      } else if (l.eventName === "Settled") {
        items.push({
          kind: "settlement",
          from: a.from as Address,
          asset: a.asset as Address,
          amount: String(a.value),
          nonce: a.nonce as Hex,
          onTime: Boolean(a.onTime),
          tx: l.transactionHash!,
          block: String(l.blockNumber),
        });
      }
    }
  }
  const sum = (k: StatementItem["kind"]) => items.filter((i) => i.kind === k).reduce((s, i) => s + BigInt(i.amount), 0n);
  return {
    nullifier: nullifier.toString(),
    items,
    drawn: sum("draw").toString(),
    settled: sum("settlement").toString(),
    voided: sum("void").toString(),
  };
}
