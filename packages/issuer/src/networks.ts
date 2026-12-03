import type { Address } from "viem";

export type NetworkName = "mainnet" | "testnet";

export interface NetworkInfo {
  name: NetworkName;
  chainId: number;
  caip2: `eip155:${number}`;
  v1Name: string;
  rpcUrl: string;
  explorer: string;
  selfRegistry: Address;
  celoAgentVisa: Address;
  selfReputation: Address;
  usdt: Address;
  usdc: Address;
  facilitator: string;
  /** EIP-712 domains of the settlement assets, as x402 sellers advertise them in `extra`. */
  domains: Record<string, { name: string; version: string; symbol: string }>;
}

export const NETWORKS: Record<NetworkName, NetworkInfo> = {
  mainnet: {
    name: "mainnet",
    chainId: 42220,
    caip2: "eip155:42220",
    v1Name: "celo",
    rpcUrl: "https://forno.celo.org",
    explorer: "https://celoscan.io",
    selfRegistry: "0xaC3DF9ABf80d0F5c020C06B04Cced27763355944",
    celoAgentVisa: "0xCa97f7586CF9De62B8ca516d7Ee25f6AEae5e109",
    selfReputation: "0x69Da18CF4Ac27121FD99cEB06e38c3DC78F363f4",
    usdt: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e",
    usdc: "0xcebA9300f2b948710d2653dD7B07f33A8B32118C",
    facilitator: "https://api.x402.celo.org",
    domains: {
      "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e": { name: "Tether USD", version: "1", symbol: "USD₮" },
      "0xceba9300f2b948710d2653dd7b07f33a8b32118c": { name: "USDC", version: "2", symbol: "USDC" },
    },
  },
  testnet: {
    name: "testnet",
    chainId: 11142220,
    caip2: "eip155:11142220",
    v1Name: "celo-sepolia",
    rpcUrl: "https://forno.celo-sepolia.celo-testnet.org",
    explorer: "https://celo-sepolia.blockscout.com",
    selfRegistry: "0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379",
    celoAgentVisa: "0xf049FD6260Fce964B82728A86CF1BbEB8AB3E875",
    selfReputation: "0x3Bb0A898C1C0918763afC22ff624131b8F420CC2",
    usdt: "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
    usdc: "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
    facilitator: "https://api.x402.sepolia.celo.org",
    domains: {
      "0x01c5c0122039549ad1493b8220cabedd739bc44e": { name: "USDC", version: "2", symbol: "USDC" },
    },
  },
};

export const DRAW_CAP = 50_000n; // $0.05, mirrors GoodforBureau.DRAW_CAP
