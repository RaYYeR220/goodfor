import type { ChildProcess } from "node:child_process";
import type { Address, Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { makeConfig, NETWORKS, type IssuerConfig } from "../src/index.js";
import { ANVIL_KEYS, clients, deploy, send, startAnvil } from "./anvil.js";

export interface Local {
  anvil: { proc: ChildProcess; url: string };
  cfg: IssuerConfig;
  reg: Address;
  usdt: Address;
  usdc: Address;
  keys: { A: Hex; B: Hex; C: Hex };
}

/** Anvil + mock Self registry + mock dollar tokens + a real GoodforBureau, wired into an issuer config. */
export async function setupLocal(port: number): Promise<Local> {
  const anvil = await startAnvil(port);
  const w = clients(anvil.url);
  const reg = await deploy(w, "MockSelfRegistry");
  const visa = await deploy(w, "MockVisa");
  const rep = await deploy(w, "MockReputation");
  const usdt = await deploy(w, "MockUSD", ["Tether USD", "1"]);
  const usdc = await deploy(w, "MockUSD", ["USDC", "2"]);
  const operator = privateKeyToAccount(ANVIL_KEYS[0]!).address;
  const float = privateKeyToAccount(ANVIL_KEYS[1]!).address;
  const bureau = await deploy(w, "GoodforBureau", [reg, visa, rep, usdt, usdc, float, operator, 3n * 86400n]);
  await send(w, usdt, "MockUSD", "mint", [float, 10_000_000n]);
  const keys = { A: ANVIL_KEYS[2]!, B: ANVIL_KEYS[3]!, C: ANVIL_KEYS[4]! };
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keys.A).address, 1n, 111n, 18n, true]);
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keys.B).address, 2n, 111n, 0n, false]);
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keys.C).address, 3n, 222n, 18n, true]);
  const net = {
    ...NETWORKS.mainnet,
    chainId: 31337,
    caip2: "eip155:31337" as const,
    v1Name: "anvil",
    rpcUrl: anvil.url,
    usdt,
    usdc,
    selfRegistry: reg,
    domains: {
      [usdt.toLowerCase()]: { name: "Tether USD", version: "1", symbol: "USD₮" },
      [usdc.toLowerCase()]: { name: "USDC", version: "2", symbol: "USDC" },
    },
  };
  const cfg = makeConfig({
    network: "mainnet",
    net,
    chain: w.chain,
    rpcUrl: anvil.url,
    bureau,
    floatKey: ANVIL_KEYS[1]!,
    operatorKey: ANVIL_KEYS[0]!,
    attributionCode: "celo_83a08bc8ccc2",
    publicBaseUrl: "http://localhost:3000",
    selfRegistry: reg,
    requireSelfProvider: false,
  });
  return { anvil, cfg, reg, usdt, usdc, keys };
}
