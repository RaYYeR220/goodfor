import { agentsOf, readActivity, readStanding } from "@goodfor/issuer";
import { privateKeyToAccount } from "viem/accounts";
import { issuer } from "@/lib/issuer";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Everything the live console shows: both demo agents' view of the shared line, and recent activity. */
export async function GET() {
  const cfg = issuer();
  const keys = [process.env.GOODFOR_AGENT_A_PK, process.env.GOODFOR_AGENT_B_PK].filter(Boolean) as `0x${string}`[];
  const addrs = keys.map((k) => privateKeyToAccount(k).address);
  const [lines, activity] = await Promise.all([Promise.all(addrs.map((a) => readStanding(cfg, a))), readActivity(cfg, 5_000)]);
  const n = lines.find((l) => l.nullifier !== "0")?.nullifier;
  const agents = n ? await agentsOf(cfg, BigInt(n)).catch(() => []) : [];
  return json({ bureau: cfg.bureau, chainId: cfg.net.chainId, explorer: cfg.net.explorer, lines, agents, activity });
}
