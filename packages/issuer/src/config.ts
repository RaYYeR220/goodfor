import { withAttribution } from "@celo/attribution-tags";
import {
  createPublicClient,
  createWalletClient,
  getAddress,
  http,
  type Address,
  type Chain,
  type LocalAccount,
  type PublicClient,
  type Transport,
  type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo, celoSepolia } from "viem/chains";
import { NETWORKS, type NetworkInfo, type NetworkName } from "./networks.js";

export interface IssuerConfig {
  net: NetworkInfo;
  chain: Chain;
  bureau: Address;
  bureauDeployBlock: bigint;
  float: LocalAccount;
  operator: LocalAccount;
  attributionCode: string;
  publicClient: PublicClient;
  operatorClient: WalletClient<Transport, Chain, LocalAccount>;
  /** Overrides for local tests against a mock registry. */
  selfRegistry: Address;
  selfRpcUrl: string;
  requireSelfProvider: boolean;
  publicBaseUrl: string;
  facilitatorUrl: string;
  x402ApiKey?: string;
}

export interface ConfigInput {
  network: NetworkName;
  rpcUrl?: string;
  bureau: Address;
  bureauDeployBlock?: bigint;
  floatKey: `0x${string}`;
  operatorKey: `0x${string}`;
  attributionCode: string;
  publicBaseUrl: string;
  chain?: Chain;
  /** Full network override (local tests). */
  net?: NetworkInfo;
  selfRegistry?: Address;
  requireSelfProvider?: boolean;
  facilitatorUrl?: string;
  x402ApiKey?: string;
}

export function makeConfig(input: ConfigInput): IssuerConfig {
  const net = input.net ?? NETWORKS[input.network];
  const chain = input.chain ?? (input.network === "mainnet" ? celo : celoSepolia);
  const rpcUrl = input.rpcUrl ?? net.rpcUrl;
  const transport = http(rpcUrl, { retryCount: 2, timeout: 20_000 });
  const operator = privateKeyToAccount(input.operatorKey);
  const publicClient = createPublicClient({ chain, transport, pollingInterval: 400 }) as PublicClient;
  const operatorClient = createWalletClient({ account: operator, chain, transport }).extend(
    withAttribution(input.attributionCode) as never,
  ) as unknown as WalletClient<Transport, Chain, LocalAccount>;
  return {
    net,
    chain,
    bureau: getAddress(input.bureau),
    bureauDeployBlock: input.bureauDeployBlock ?? 0n,
    float: privateKeyToAccount(input.floatKey),
    operator,
    attributionCode: input.attributionCode,
    publicClient,
    operatorClient,
    selfRegistry: input.selfRegistry ?? net.selfRegistry,
    selfRpcUrl: rpcUrl,
    requireSelfProvider: input.requireSelfProvider ?? true,
    publicBaseUrl: input.publicBaseUrl.replace(/\/$/, ""),
    facilitatorUrl: input.facilitatorUrl ?? net.facilitator,
    x402ApiKey: input.x402ApiKey,
  };
}

export function configFromEnv(env: Record<string, string | undefined> = process.env): IssuerConfig {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`missing ${k}`);
    return v;
  };
  return makeConfig({
    network: (env.GOODFOR_NETWORK as NetworkName) ?? "mainnet",
    rpcUrl: env.GOODFOR_RPC_URL,
    bureau: need("GOODFOR_BUREAU") as Address,
    bureauDeployBlock: env.GOODFOR_BUREAU_BLOCK ? BigInt(env.GOODFOR_BUREAU_BLOCK) : 0n,
    floatKey: need("GOODFOR_FLOAT_PK") as `0x${string}`,
    operatorKey: need("GOODFOR_OPERATOR_PK") as `0x${string}`,
    attributionCode: need("GOODFOR_ATTRIBUTION_CODE"),
    publicBaseUrl: env.GOODFOR_PUBLIC_URL ?? "http://localhost:3000",
    x402ApiKey: env.X402_API_KEY,
  });
}
