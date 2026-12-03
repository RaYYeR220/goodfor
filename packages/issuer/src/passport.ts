import { parseAbi, type Address } from "viem";
import type { IssuerConfig } from "./config";

const registryAbi = parseAbi([
  "function getAgentsForNullifier(uint256 nullifier) view returns (uint256[])",
  "function ownerOf(uint256 agentId) view returns (address)",
  "function isProofFresh(uint256 agentId) view returns (bool)",
  "function proofExpiresAt(uint256 agentId) view returns (uint256)",
]);

export interface PassportAgent {
  agentId: string;
  address: Address | null;
  fresh: boolean;
  proofExpiresAt: number;
}

/** Every agent one person registered with Self Agent ID: the people side of the shared line. */
export async function agentsOf(cfg: IssuerConfig, nullifier: bigint): Promise<PassportAgent[]> {
  const ids = await cfg.publicClient.readContract({
    address: cfg.selfRegistry,
    abi: registryAbi,
    functionName: "getAgentsForNullifier",
    args: [nullifier],
  });
  return Promise.all(
    ids.map(async (id) => {
      const [owner, fresh, exp] = await Promise.all([
        cfg.publicClient.readContract({ address: cfg.selfRegistry, abi: registryAbi, functionName: "ownerOf", args: [id] }).catch(() => null),
        cfg.publicClient.readContract({ address: cfg.selfRegistry, abi: registryAbi, functionName: "isProofFresh", args: [id] }).catch(() => false),
        cfg.publicClient.readContract({ address: cfg.selfRegistry, abi: registryAbi, functionName: "proofExpiresAt", args: [id] }).catch(() => 0n),
      ]);
      return { agentId: id.toString(), address: owner, fresh, proofExpiresAt: Number(exp) };
    }),
  );
}
