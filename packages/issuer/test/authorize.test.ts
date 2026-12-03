import { verifyTx } from "@celo/attribution-tags";
import { SelfAgent } from "@selfxyz/agent-sdk";
import { decodePaymentSignatureHeader } from "@x402/core/http";
import type { ChildProcess } from "node:child_process";
import { recoverTypedDataAddress, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authorize, makeConfig, NETWORKS, TRANSFER_WITH_AUTHORIZATION_TYPES, type IssuerConfig } from "../src/index.js";
import { ANVIL_KEYS, clients, deploy, send, startAnvil } from "./anvil.js";

const H1 = 111n;
const H2 = 222n;

let anvil: { proc: ChildProcess; url: string };
let cfg: IssuerConfig;
let reg: Address;
let usdt: Address;
let usdc: Address;
const seller = privateKeyToAccount(generatePrivateKey()).address;
const keyA = ANVIL_KEYS[2]!;
const keyB = ANVIL_KEYS[3]!;
const keyC = ANVIL_KEYS[4]!;
const keyU = generatePrivateKey();

function terms(amount: string, opts: { asset?: Address; payTo?: Address; network?: string; name?: string; version?: string } = {}) {
  const doc = {
    x402Version: 2,
    resource: { url: "https://seller.example/v1/report", description: "a report", mimeType: "application/json" },
    accepts: [
      {
        scheme: "exact",
        network: opts.network ?? "eip155:31337",
        amount,
        asset: opts.asset ?? usdt,
        payTo: opts.payTo ?? seller,
        maxTimeoutSeconds: 300,
        extra: { name: opts.name ?? "Tether USD", version: opts.version ?? "1" },
      },
    ],
  };
  return Buffer.from(JSON.stringify(doc)).toString("base64");
}

async function signedReq(key: Hex | null, body: unknown) {
  const raw = JSON.stringify(body);
  let headers: Record<string, string> = {};
  if (key) {
    const agent = new SelfAgent({ privateKey: key, network: "mainnet", registryAddress: reg, rpcUrl: anvil.url } as never);
    headers = await agent.signRequest("POST", "http://localhost:3000/api/v1/authorize", raw);
  }
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    method: "POST",
    pathWithQuery: "/api/v1/authorize",
    rawBody: raw,
    header: (n: string) => lower[n.toLowerCase()] ?? null,
  };
}

function buy(amount = "3606", opts = {}) {
  return { resource: "https://seller.example/v1/report", method: "POST", paymentRequired: { header: terms(amount, opts) } };
}

beforeAll(async () => {
  anvil = await startAnvil(8547);
  const w = clients(anvil.url);
  reg = await deploy(w, "MockSelfRegistry");
  const visa = await deploy(w, "MockVisa");
  const rep = await deploy(w, "MockReputation");
  usdt = await deploy(w, "MockUSD", ["Tether USD", "1"]);
  usdc = await deploy(w, "MockUSD", ["USDC", "2"]);
  const operator = privateKeyToAccount(ANVIL_KEYS[0]!).address;
  const float = privateKeyToAccount(ANVIL_KEYS[1]!).address;
  const bureau = await deploy(w, "GoodforBureau", [reg, visa, rep, usdt, usdc, float, operator, 3n * 86400n]);
  await send(w, usdt, "MockUSD", "mint", [float, 10_000_000n]);
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keyA).address, 1n, H1, 18n, true]);
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keyB).address, 2n, H1, 0n, false]);
  await send(w, reg, "MockSelfRegistry", "setAgent", [privateKeyToAccount(keyC).address, 3n, H2, 18n, true]);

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
  cfg = makeConfig({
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
});

afterAll(() => {
  anvil?.proc.kill();
});

describe("authorize", () => {
  it("pays a seller on credit for a human-backed agent", async () => {
    const r = await authorize(cfg, await signedReq(keyA, buy("3606")));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.draw.id).toBe("1");
    expect(r.draw.amount).toBe("3606");
    expect(r.line.outstanding).toBe("3606");
    expect(r.line.limit).toBe("1000000");
    const payload = decodePaymentSignatureHeader(r.payment.headers["PAYMENT-SIGNATURE"]!);
    const p = payload.payload as { signature: Hex; authorization: Record<string, string> };
    expect(p.authorization.from).toBe(cfg.float.address);
    expect(p.authorization.to).toBe(seller);
    expect(p.authorization.value).toBe("3606");
    const signer = await recoverTypedDataAddress({
      domain: { name: "Tether USD", version: "1", chainId: 31337, verifyingContract: usdt },
      types: TRANSFER_WITH_AUTHORIZATION_TYPES,
      primaryType: "TransferWithAuthorization",
      message: {
        from: p.authorization.from as Address,
        to: p.authorization.to as Address,
        value: BigInt(p.authorization.value!),
        validAfter: BigInt(p.authorization.validAfter!),
        validBefore: BigInt(p.authorization.validBefore!),
        nonce: p.authorization.nonce as Hex,
      },
      signature: p.signature,
    });
    expect(signer).toBe(cfg.float.address);
    expect(r.draw.nonce).toBe(p.authorization.nonce);
    // the attribution tag rides on the draw transaction
    const tagged = await verifyTx({ client: cfg.publicClient as never, hash: r.draw.tx });
    expect(JSON.stringify(tagged)).toContain("celo_83a08bc8ccc2");
  });

  it("turns away an unsigned request", async () => {
    const r = await authorize(cfg, await signedReq(null, buy()));
    expect(r).toMatchObject({ ok: false, status: 401, code: "not_human_backed" });
  });

  it("turns away an agent with no human behind it", async () => {
    const r = await authorize(cfg, await signedReq(keyU, buy()));
    expect(r).toMatchObject({ ok: false, status: 401, code: "not_human_backed" });
  });

  it("refuses to credit the same signed request twice", async () => {
    const req = await signedReq(keyC, buy("1000"));
    const first = await authorize(cfg, req);
    expect(first.ok).toBe(true);
    const again = await authorize(cfg, req);
    expect(again.ok).toBe(false);
    if (!again.ok) expect([401, 409]).toContain(again.status);
  });

  it("refuses a seller that belongs to the same person", async () => {
    const r = await authorize(cfg, await signedReq(keyA, buy("1000", { payTo: privateKeyToAccount(keyB).address })));
    expect(r).toMatchObject({ ok: false, status: 403, code: "self_dealing" });
  });

  it("refuses a price above the per-purchase cap", async () => {
    const r = await authorize(cfg, await signedReq(keyA, buy("50001")));
    expect(r).toMatchObject({ ok: false, status: 403, code: "over_draw_cap" });
  });

  it("refuses terms on another chain", async () => {
    const r = await authorize(cfg, await signedReq(keyA, buy("1000", { network: "eip155:8453" })));
    expect(r).toMatchObject({ ok: false, status: 422, code: "unsupported_payment" });
  });

  it("says so when the float cannot cover the asset", async () => {
    const r = await authorize(cfg, await signedReq(keyA, buy("1000", { asset: usdc, name: "USDC", version: "2" })));
    expect(r).toMatchObject({ ok: false, status: 503, code: "float_empty" });
  });

  it("shares one line across a person's agents", async () => {
    // A (18+, screened) fills the person's debt past B's starter reach of $0.25
    for (let i = 0; i < 5; i++) {
      const r = await authorize(cfg, await signedReq(keyA, buy("50000")));
      expect(r.ok).toBe(true);
    }
    const b = await authorize(cfg, await signedReq(keyB, buy("1000")));
    expect(b).toMatchObject({ ok: false, status: 403, code: "line_full", available: "0" });
    // another person is unaffected
    const c = await authorize(cfg, await signedReq(keyC, buy("1000")));
    expect(c.ok).toBe(true);
  });
});
