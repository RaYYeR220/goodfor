import { SelfAgentVerifier } from "@selfxyz/agent-sdk";
import { getAddress, type Address } from "viem";
import type { IssuerConfig } from "./config.js";

export type AgentCheck =
  | { ok: true; agent: Address; agentId: bigint }
  | { ok: false; status: 401 | 503; code: string; message: string };

const verifiers = new Map<string, SelfAgentVerifier>();

function verifierFor(cfg: IssuerConfig): SelfAgentVerifier {
  const key = `${cfg.selfRegistry}:${cfg.selfRpcUrl}`;
  let v = verifiers.get(key);
  if (!v) {
    v = new SelfAgentVerifier({
      network: cfg.net.name,
      registryAddress: cfg.selfRegistry,
      rpcUrl: cfg.selfRpcUrl,
      // Goodfor's whole point is that many agents of one person share one line,
      // so the verifier must accept every agent of a person; the bureau does the per-person math.
      maxAgentsPerHuman: 0,
      requireSelfProvider: cfg.requireSelfProvider,
      cacheTtlMs: 15_000,
    });
    verifiers.set(key, v);
  }
  return v;
}

/**
 * Check a request signed with a Self Agent ID key (x-self-agent-* headers) against the
 * exact raw body. Unsigned, forged, stale, replayed or unregistered requests are turned away.
 */
export async function checkAgent(
  cfg: IssuerConfig,
  req: { method: string; pathWithQuery: string; rawBody: string; header: (n: string) => string | null },
): Promise<AgentCheck> {
  const signature = req.header("x-self-agent-signature");
  const timestamp = req.header("x-self-agent-timestamp");
  if (!signature || !timestamp) {
    return {
      ok: false,
      status: 401,
      code: "not_human_backed",
      message: "unsigned request: sign it with a Self Agent ID key (x-self-agent-signature)",
    };
  }
  let r;
  try {
    r = await verifierFor(cfg).verify({
      signature,
      timestamp,
      method: req.method,
      url: req.pathWithQuery,
      body: req.rawBody || undefined,
    });
  } catch (e) {
    return { ok: false, status: 503, code: "registry_unavailable", message: (e as Error).message };
  }
  if (!r.valid) {
    return { ok: false, status: 401, code: "not_human_backed", message: r.error ?? "agent not verified" };
  }
  return { ok: true, agent: getAddress(r.agentAddress), agentId: r.agentId };
}
