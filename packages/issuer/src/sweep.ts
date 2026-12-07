import { parseAbi, type Hex } from "viem";
import { bureauAbi } from "./abi/bureau";
import type { IssuerConfig } from "./config";

const erc3009 = parseAbi(["function authorizationState(address,bytes32) view returns (bool)"]);

/**
 * Void a person's draws whose float authorization expired without the seller collecting it, so a
 * statement never bills a purchase that was not paid. voidDraw is permissionless; Goodfor pays the gas.
 */
export async function sweepUncollected(cfg: IssuerConfig, nullifier: bigint): Promise<Hex[]> {
  const ids = (await cfg.publicClient.readContract({ address: cfg.bureau, abi: bureauAbi, functionName: "drawsOf", args: [nullifier] })) as readonly bigint[];
  const now = BigInt(Math.floor(Date.now() / 1000));
  const voided: Hex[] = [];
  for (const id of ids) {
    const d = (await cfg.publicClient.readContract({ address: cfg.bureau, abi: bureauAbi, functionName: "getDraw", args: [id] })) as {
      asset: `0x${string}`;
      nonce: Hex;
      validBefore: bigint;
      voided: boolean;
    };
    if (d.voided || now <= d.validBefore) continue;
    const used = await cfg.publicClient.readContract({ address: d.asset, abi: erc3009, functionName: "authorizationState", args: [cfg.float.address, d.nonce] });
    if (used) continue;
    const tx = await cfg.operatorClient.writeContract({ address: cfg.bureau, abi: bureauAbi, functionName: "voidDraw", args: [id], chain: cfg.chain, account: cfg.operator });
    await cfg.publicClient.waitForTransactionReceipt({ hash: tx, timeout: 30_000 });
    voided.push(tx);
  }
  return voided;
}
