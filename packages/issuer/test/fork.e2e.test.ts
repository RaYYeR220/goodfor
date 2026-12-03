/**
 * End-to-end on a local fork of Celo mainnet: the real USD₮ and USDC contracts, their real EIP-712
 * domains and EIP-3009 state. Run with `pnpm --filter @goodfor/issuer test:fork`.
 *
 * Only the identity registry is a mock here (the real one needs a passport scan); the x402
 * facilitator is played by a plain account calling `transferWithAuthorization`, which is exactly
 * what Celo's facilitator submits on-chain.
 */
import { SelfAgent } from "@selfxyz/agent-sdk";
import { decodePaymentSignatureHeader } from "@x402/core/http";
import { spawn, type ChildProcess } from "node:child_process";
import {
  createPublicClient,
  createWalletClient,
  erc20Abi,
  http,
  parseAbi,
  parseSignature,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authorize, bureauAbi, makeConfig, NETWORKS, readStanding, TRANSFER_WITH_AUTHORIZATION_TYPES, type IssuerConfig } from "../src/index";
import { ANVIL_KEYS, artifact } from "./anvil";

const RUN = process.env.FORK_E2E === "1";
const PORT = 8549;
const URL = `http://127.0.0.1:${PORT}`;
const USDT = NETWORKS.mainnet.usdt;
const USDC = NETWORKS.mainnet.usdc;
const WHALE: Address = "0x5754284f345afc66a98fbB0a0Afe71e0F007B949";
const usdtAbi = parseAbi([
  "function transferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce,uint8 v,bytes32 r,bytes32 s)",
  "function transfer(address to,uint256 value) returns (bool)",
  "function authorizationState(address,bytes32) view returns (bool)",
]);

let anvil: ChildProcess;
let cfg: IssuerConfig;
let reg: Address;
const pub = createPublicClient({ chain: celo, transport: http(URL), pollingInterval: 50 });
const deployer = createWalletClient({ account: privateKeyToAccount(ANVIL_KEYS[0]!), chain: celo, transport: http(URL) });
// Fresh keys: some well-known test addresses carry EIP-7702 delegations on Celo mainnet, and USD₮
// then checks signatures through ERC-1271 instead of ecrecover.
const keyA = generatePrivateKey();
const floatKey = generatePrivateKey();
const seller = privateKeyToAccount(generatePrivateKey()).address;

async function rpc(method: string, params: unknown[]) {
  const r = await fetch(URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return (await r.json()).result;
}

async function deploy(file: string, args: unknown[] = []): Promise<Address> {
  const a = artifact(file);
  const hash = await deployer.deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  return (await pub.waitForTransactionReceipt({ hash })).contractAddress!;
}

async function fromWhale(to: Address, amount: bigint) {
  await rpc("anvil_impersonateAccount", [WHALE]);
  await rpc("anvil_setBalance", [WHALE, "0x56BC75E2D63100000"]);
  const w = createWalletClient({ account: WHALE, chain: celo, transport: http(URL) });
  const hash = await w.writeContract({ address: USDT, abi: usdtAbi, functionName: "transfer", args: [to, amount] });
  await pub.waitForTransactionReceipt({ hash });
}

/** What a facilitator does with an x402 EIP-3009 payload. */
async function facilitatorSubmits(p: { signature: Hex; authorization: Record<string, string> }, asset: Address) {
  const sig = parseSignature(p.signature);
  const a = p.authorization;
  const hash = await deployer.writeContract({
    address: asset,
    abi: usdtAbi,
    functionName: "transferWithAuthorization",
    args: [a.from as Address, a.to as Address, BigInt(a.value!), BigInt(a.validAfter!), BigInt(a.validBefore!), a.nonce as Hex, Number(sig.v ?? 27n + BigInt(sig.yParity!)), sig.r, sig.s],
  });
  return pub.waitForTransactionReceipt({ hash });
}

async function signedReq(key: Hex, body: unknown) {
  const raw = JSON.stringify(body);
  const agent = new SelfAgent({ privateKey: key, network: "mainnet", registryAddress: reg, rpcUrl: URL } as never);
  const h = Object.fromEntries(Object.entries(await agent.signRequest("POST", "http://localhost/api/v1/authorize", raw)).map(([k, v]) => [k.toLowerCase(), v]));
  return { method: "POST", pathWithQuery: "/api/v1/authorize", rawBody: raw, header: (n: string) => h[n.toLowerCase()] ?? null };
}

function terms(amount: string) {
  return Buffer.from(
    JSON.stringify({
      x402Version: 2,
      resource: { url: "https://seller.example/v1/report" },
      accepts: [{ scheme: "exact", network: "eip155:42220", amount, asset: USDT, payTo: seller, maxTimeoutSeconds: 120, extra: { name: "Tether USD", version: "1" } }],
    }),
  ).toString("base64");
}

describe.skipIf(!RUN)("mainnet fork: real USD₮ EIP-3009", () => {
  beforeAll(async () => {
    anvil = spawn("anvil", ["--fork-url", "https://forno.celo.org", "--port", String(PORT), "--silent"], { stdio: "ignore" });
    for (let i = 0; i < 200; i++) {
      try {
        if (await rpc("eth_chainId", [])) break;
      } catch {
        /* starting */
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    reg = await deploy("MockSelfRegistry");
    const rep = await deploy("MockReputation");
    const operator = privateKeyToAccount(ANVIL_KEYS[0]!).address;
    const float = privateKeyToAccount(floatKey).address;
    const bureau = await deploy("GoodforBureau", [reg, NETWORKS.mainnet.celoAgentVisa, rep, USDT, USDC, float, operator, 3n * 86400n]);
    const set = await deployer.writeContract({ address: reg, abi: artifact("MockSelfRegistry").abi, functionName: "setAgent", args: [privateKeyToAccount(keyA).address, 1n, 777n, 18n, true] } as never);
    await pub.waitForTransactionReceipt({ hash: set });
    await fromWhale(float, 2_000_000n);
    cfg = makeConfig({
      network: "mainnet",
      rpcUrl: URL,
      bureau,
      floatKey,
      operatorKey: ANVIL_KEYS[0]!,
      attributionCode: "celo_83a08bc8ccc2",
      publicBaseUrl: "http://localhost:3000",
      selfRegistry: reg,
      requireSelfProvider: false,
    });
  }, 180_000);

  afterAll(() => anvil?.kill());

  it("the float's signature moves real USD₮ to the seller, and an unused one can be voided", async () => {
    const r = await authorize(cfg, await signedReq(keyA, { resource: "https://seller.example/v1/report", method: "POST", paymentRequired: { header: terms("3606") } }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = decodePaymentSignatureHeader(r.payment.headers["PAYMENT-SIGNATURE"]!).payload as { signature: Hex; authorization: Record<string, string> };
    const before = await pub.readContract({ address: USDT, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
    await facilitatorSubmits(p, USDT);
    const after = await pub.readContract({ address: USDT, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
    expect(after - before).toBe(3606n);

    // a second purchase whose authorization the seller never collects
    const r2 = await authorize(cfg, await signedReq(keyA, { resource: "https://seller.example/v1/report", method: "POST", paymentRequired: { header: terms("5000") } }));
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect((await readStanding(cfg, privateKeyToAccount(keyA).address)).outstanding).toBe("8606");
    // the collected one cannot be voided
    await expect(
      pub.simulateContract({ address: cfg.bureau, abi: bureauAbi, functionName: "voidDraw", args: [BigInt(r.draw.id)], account: deployer.account }),
    ).rejects.toThrow();
    await rpc("evm_increaseTime", [200]);
    await rpc("evm_mine", []);
    const v = await deployer.writeContract({ address: cfg.bureau, abi: bureauAbi, functionName: "voidDraw", args: [BigInt(r2.draw.id)] });
    await pub.waitForTransactionReceipt({ hash: v });
    expect((await readStanding(cfg, privateKeyToAccount(keyA).address)).outstanding).toBe("3606");
  });

  it("a person's own USD₮ payment to the float clears the line, verified against the token", async () => {
    const agentA = privateKeyToAccount(keyA);
    await fromWhale(agentA.address, 10_000n);
    const now = BigInt(Math.floor(Date.now() / 1000));
    const auth = { from: agentA.address, to: cfg.float.address, value: 3606n, validAfter: now - 600n, validBefore: now + 3600n, nonce: ("0x" + "ab".repeat(32)) as Hex };
    const signature = await agentA.signTypedData({
      domain: { name: "Tether USD", version: "1", chainId: 42220, verifyingContract: USDT },
      types: TRANSFER_WITH_AUTHORIZATION_TYPES,
      primaryType: "TransferWithAuthorization",
      message: auth,
    });
    await facilitatorSubmits({ signature, authorization: Object.fromEntries(Object.entries(auth).map(([k, v]) => [k, String(v)])) }, USDT);
    const agentWallet = createWalletClient({ account: agentA, chain: celo, transport: http(URL) });
    await rpc("anvil_setBalance", [agentA.address, "0x56BC75E2D63100000"]);
    const hash = await agentWallet.writeContract({
      address: cfg.bureau,
      abi: bureauAbi,
      functionName: "settle",
      args: [777n, USDT, agentA.address, auth.value, auth.validAfter, auth.validBefore, auth.nonce, signature],
    });
    const rc = await pub.waitForTransactionReceipt({ hash });
    expect(rc.status).toBe("success");
    const s = await readStanding(cfg, agentA.address);
    expect(s.outstanding).toBe("0");
    expect(s.limit).toBe("1250000");
  });
});
