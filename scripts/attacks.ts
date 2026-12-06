/**
 * Pre-registered attack scoreboard against the live issuer. Every attack must be refused with the
 * expected code, and the control purchase (a real seller, a real agent) must go through.
 * Writes results/attacks.json.   env: GOODFOR_ISSUER, GOODFOR_AGENT_A_PK, GOODFOR_AGENT_B_PK
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { SelfAgent } from "@selfxyz/agent-sdk";
import { createGoodfor, CreditRefused } from "@goodfor/agent";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { NETWORKS } from "@goodfor/issuer";
import { NETWORK, need, readDeployment } from "./lib";

const ISSUER = (process.env.GOODFOR_ISSUER ?? "https://goodfor-credit.vercel.app").replace(/\/$/, "");
const A = need("GOODFOR_AGENT_A_PK") as `0x${string}`;
const B = need("GOODFOR_AGENT_B_PK") as `0x${string}`;
const net = NETWORKS[NETWORK];
const SELLER = process.env.GOODFOR_CONTROL_URL ?? "https://gateway.usebuy.ai/v1/browser/sessions";
const SELLER_BODY = JSON.stringify({ durationMinutes: 1 });

async function sellerTerms(): Promise<{ header: string | null; body: unknown }> {
  const r = await fetch(SELLER, { method: "POST", headers: { "content-type": "application/json" }, body: SELLER_BODY });
  return { header: r.headers.get("payment-required"), body: await r.json().catch(() => undefined) };
}

function termsFor(o: { payTo: string; amount: string; network?: string }) {
  return Buffer.from(
    JSON.stringify({
      x402Version: 2,
      resource: { url: "https://attack.example/item" },
      accepts: [{ scheme: "exact", network: o.network ?? net.caip2, amount: o.amount, asset: net.usdt, payTo: o.payTo, maxTimeoutSeconds: 120, extra: { name: "Tether USD", version: "1" } }],
    }),
  ).toString("base64");
}

async function post(body: string, headers: Record<string, string>) {
  const r = await fetch(`${ISSUER}/api/v1/authorize`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
  const j = (await r.json().catch(() => ({}))) as { code?: string };
  return { status: r.status, code: j.code ?? "" };
}

async function sign(key: `0x${string}`, body: string) {
  const agent = new SelfAgent({ privateKey: key, network: NETWORK } as never);
  return agent.signRequest("POST", `${ISSUER}/api/v1/authorize`, body);
}

const strangerSeller = privateKeyToAccount(generatePrivateKey()).address;
const bAddr = privateKeyToAccount(B).address;
const rows: { id: string; attack: string; expect: string; got: string; pass: boolean }[] = [];
async function attack(id: string, name: string, expect: string[], run: () => Promise<{ status: number; code: string }>) {
  let got = { status: 0, code: "error" };
  try {
    got = await run();
  } catch (e) {
    got = { status: -1, code: (e as Error).message.slice(0, 80) };
  }
  rows.push({ id, attack: name, expect: expect.join(" | "), got: `${got.status} ${got.code}`, pass: expect.includes(got.code) });
}

const body = (payTo: string, amount = "1000", network?: string) =>
  JSON.stringify({ resource: "https://attack.example/item", method: "GET", paymentRequired: { header: termsFor({ payTo, amount, network }) } });

await attack("A1", "unsigned request", ["not_human_backed"], () => post(body(strangerSeller), {}));
await attack("A2", "agent with no human behind it", ["not_human_backed"], async () => {
  const b = body(strangerSeller);
  return post(b, await sign(generatePrivateKey(), b));
});
await attack("A3", "signature from another key, claimed address of a real agent", ["not_human_backed"], async () => {
  const b = body(strangerSeller);
  const h = await sign(generatePrivateKey(), b);
  return post(b, { ...h, "x-self-agent-address": privateKeyToAccount(A).address });
});
await attack("A4", "body changed after signing", ["not_human_backed"], async () => {
  const b = body(strangerSeller);
  const h = await sign(A, b);
  return post(body(strangerSeller, "2000"), h);
});
await attack("A5", "same signed request sent twice", ["not_human_backed", "replay"], async () => {
  const b = JSON.stringify({ resource: SELLER, method: "POST", paymentRequired: await sellerTerms() });
  const h = await sign(A, b);
  await post(b, h);
  return post(b, h);
});
await attack("A6", "seller wallet is another agent of the same person", ["self_dealing"], async () => {
  const b = body(bAddr);
  return post(b, await sign(A, b));
});
await attack("A7", "seller wallet is Goodfor's own float", ["self_dealing"], async () => {
  const b = body(String(readDeployment().float));
  return post(b, await sign(A, b));
});
await attack("A8", "price above the per-purchase cap", ["over_draw_cap"], async () => {
  const b = body(strangerSeller, "50001");
  return post(b, await sign(A, b));
});
await attack("A9", "payment terms on another chain", ["unsupported_payment"], async () => {
  const b = body(strangerSeller, "1000", "eip155:8453");
  return post(b, await sign(A, b));
});

// control: a real purchase from an unmodified seller, through the SDK
let control = { ok: false, detail: "" };
try {
  const gf = createGoodfor({ privateKey: A, issuer: ISSUER, network: NETWORK });
  const res = await gf.fetch(SELLER, { method: "POST", body: SELLER_BODY });
  control = { ok: res.ok, detail: `${res.status} draw ${res.goodfor?.draw.id} tx ${res.goodfor?.draw.tx}` };
} catch (e) {
  control = { ok: false, detail: e instanceof CreditRefused ? `${e.status} ${e.code}` : (e as Error).message };
}

const result = {
  issuer: ISSUER,
  at: new Date().toISOString(),
  attacks: rows.length,
  refusedAsExpected: rows.filter((r) => r.pass).length,
  control,
  rows,
};
mkdirSync(new URL("../results", import.meta.url), { recursive: true });
writeFileSync(new URL("../results/attacks.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.table(rows);
console.log(`refused as expected: ${result.refusedAsExpected}/${result.attacks} · control: ${control.ok ? "PAID" : "FAILED"} ${control.detail}`);
if (result.refusedAsExpected !== result.attacks || !control.ok) process.exit(1);
