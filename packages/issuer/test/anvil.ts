import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "..", "..", "..", "contracts", "out");

export const ANVIL_KEYS: Hex[] = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
  "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
];

export function artifact(file: string, name = file): { abi: Abi; bytecode: Hex } {
  const j = JSON.parse(readFileSync(join(OUT, `${file}.sol`, `${name}.json`), "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object };
}

export async function startAnvil(port: number): Promise<{ proc: ChildProcess; url: string }> {
  const proc = spawn("anvil", ["--port", String(port), "--silent"], { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      });
      if (r.ok) return { proc, url };
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("anvil did not start");
}

export function localChain(url: string) {
  return defineChain({
    id: 31337,
    name: "Anvil",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [url] } },
  });
}

export function clients(url: string) {
  const chain = localChain(url);
  const pub = createPublicClient({ chain, transport: http(url), pollingInterval: 50 });
  const wallet = createWalletClient({ account: privateKeyToAccount(ANVIL_KEYS[0]!), chain, transport: http(url) });
  return { chain, pub, wallet };
}

export async function deploy(
  w: ReturnType<typeof clients>,
  file: string,
  args: unknown[] = [],
): Promise<Address> {
  const a = artifact(file);
  const hash = await w.wallet.deployContract({ abi: a.abi, bytecode: a.bytecode, args, chain: w.chain, account: w.wallet.account! });
  const r = await w.pub.waitForTransactionReceipt({ hash });
  return r.contractAddress!;
}

export async function send(
  w: ReturnType<typeof clients>,
  address: Address,
  file: string,
  functionName: string,
  args: unknown[],
) {
  const hash = await w.wallet.writeContract({
    address,
    abi: artifact(file).abi,
    functionName,
    args,
    chain: w.chain,
    account: w.wallet.account!,
  } as never);
  await w.pub.waitForTransactionReceipt({ hash });
}
