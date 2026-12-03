import { verifyTx, withAttribution } from "@celo/attribution-tags";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo, celoSepolia } from "viem/chains";

export const NETWORK = (process.env.GOODFOR_NETWORK ?? "mainnet") as "mainnet" | "testnet";
export const chain = NETWORK === "mainnet" ? celo : celoSepolia;
export const rpcUrl = process.env.GOODFOR_RPC_URL ?? chain.rpcUrls.default.http[0]!;
export const CODE = process.env.GOODFOR_ATTRIBUTION_CODE ?? "celo_83a08bc8ccc2";

export function need(k: string): string {
  const v = process.env[k];
  if (!v) throw new Error(`missing ${k}`);
  return v;
}

export const pub = createPublicClient({ chain, transport: http(rpcUrl), pollingInterval: 500 });

export function operatorWallet() {
  const account = privateKeyToAccount(need("GOODFOR_OPERATOR_PK") as Hex);
  return createWalletClient({ account, chain, transport: http(rpcUrl) }).extend(withAttribution(CODE) as never) as ReturnType<
    typeof createWalletClient
  > & { account: typeof account };
}

export async function assertTagged(hash: Hex) {
  const r = await verifyTx({ client: pub as never, hash });
  const s = JSON.stringify(r, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  if (!s.includes(CODE)) throw new Error(`tx ${hash} does not carry ${CODE}: ${s}`);
  return r;
}

const DEPLOY_FILE = new URL(`../deployments/celo-${NETWORK}.json`, import.meta.url);

export function readDeployment(): Record<string, unknown> {
  return existsSync(DEPLOY_FILE) ? JSON.parse(readFileSync(DEPLOY_FILE, "utf8")) : {};
}

export function writeDeployment(patch: Record<string, unknown>) {
  const next = { ...readDeployment(), ...patch, chainId: chain.id, updatedAt: new Date().toISOString() };
  writeFileSync(DEPLOY_FILE, JSON.stringify(next, null, 2) + "\n");
  return next;
}
