import { erc20Abi, formatUnits, type Address, type Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { IssuerConfig } from "./config";

export interface ActivityItem {
  kind: "draw" | "void" | "settlement" | "default" | "freeze";
  nullifier: string;
  agentId?: string;
  seller?: Address;
  amount?: string;
  memo?: string;
  onTime?: boolean;
  tx: Hex;
  block: string;
}

export interface Activity {
  bureau: Address;
  float: Address;
  operator: Address;
  chainId: number;
  lines: number;
  agents: number;
  draws: number;
  drawn: string;
  settled: string;
  voided: string;
  defaults: number;
  floatUsdt: string;
  floatUsdc: string;
  recent: ActivityItem[];
  asOfBlock: string;
}

let cache: { at: number; value: Activity } | null = null;

/** Network-wide counters for the proof page, straight from bureau logs. */
export async function readActivity(cfg: IssuerConfig, maxAgeMs = 20_000): Promise<Activity> {
  if (cache && Date.now() - cache.at < maxAgeMs) return cache.value;
  const latest = await cfg.publicClient.getBlockNumber();
  const step = 50_000n;
  const items: ActivityItem[] = [];
  const lines = new Set<string>();
  const agents = new Set<string>();
  let drawn = 0n;
  let settled = 0n;
  let voided = 0n;
  let defaults = 0;
  for (let from = cfg.bureauDeployBlock; from <= latest; from += step) {
    const to = from + step - 1n > latest ? latest : from + step - 1n;
    const logs = await cfg.publicClient.getContractEvents({ address: cfg.bureau, abi: bureauAbi, fromBlock: from, toBlock: to });
    for (const l of logs) {
      const a = l.args as Record<string, unknown>;
      const base = { nullifier: String(a.nullifier ?? ""), tx: l.transactionHash!, block: String(l.blockNumber) };
      if (l.eventName === "Drawn") {
        lines.add(base.nullifier);
        agents.add(String(a.agentId));
        drawn += a.amount as bigint;
        items.push({ ...base, kind: "draw", agentId: String(a.agentId), seller: a.seller as Address, amount: String(a.amount), memo: a.memo as string });
      } else if (l.eventName === "Voided") {
        voided += a.amount as bigint;
        items.push({ ...base, kind: "void", amount: String(a.amount) });
      } else if (l.eventName === "Settled") {
        settled += a.value as bigint;
        items.push({ ...base, kind: "settlement", amount: String(a.value), onTime: Boolean(a.onTime) });
      } else if (l.eventName === "Defaulted") {
        defaults++;
        items.push({ ...base, kind: "default", amount: String(a.outstanding) });
      } else if (l.eventName === "FrozenSet") {
        items.push({ ...base, kind: "freeze" });
      }
    }
  }
  const bal = (asset: Address) =>
    cfg.publicClient.readContract({ address: asset, abi: erc20Abi, functionName: "balanceOf", args: [cfg.float.address] });
  const [u, c] = await Promise.all([bal(cfg.net.usdt), bal(cfg.net.usdc)]);
  const value: Activity = {
    bureau: cfg.bureau,
    float: cfg.float.address,
    operator: cfg.operator.address,
    chainId: cfg.net.chainId,
    lines: lines.size,
    agents: agents.size,
    draws: items.filter((i) => i.kind === "draw").length,
    drawn: drawn.toString(),
    settled: settled.toString(),
    voided: voided.toString(),
    defaults,
    floatUsdt: formatUnits(u, 6),
    floatUsdc: formatUnits(c, 6),
    recent: items.slice(-40).reverse(),
    asOfBlock: latest.toString(),
  };
  cache = { at: Date.now(), value };
  return value;
}
