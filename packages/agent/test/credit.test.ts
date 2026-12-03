import { decodePaymentSignatureHeader } from "@x402/core/http";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authorize, freezeLine, readStanding } from "@goodfor/issuer";
import { setupLocal, type Local } from "../../issuer/test/fixture.js";
import { createGoodfor, CreditRefused } from "../src/index.js";

let local: Local;
let issuerServer: Server;
let sellerServer: Server;
let issuerUrl = "";
let sellerUrl = "";
const sellerWallet = privateKeyToAccount(generatePrivateKey()).address;
const PRICE = "2500";

function raw(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => resolve(b));
  });
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

function listen(s: Server): Promise<string> {
  return new Promise((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
}

beforeAll(async () => {
  local = await setupLocal(8548);
  const cfg = local.cfg;

  // The issuer, as the web app exposes it.
  issuerServer = createServer(async (req, res) => {
    const rawBody = await raw(req);
    const r = {
      method: req.method!,
      pathWithQuery: req.url!,
      rawBody,
      header: (n: string) => (req.headers[n.toLowerCase()] as string | undefined) ?? null,
    };
    if (req.url === "/api/v1/authorize") {
      const out = await authorize(cfg, r);
      return send(res, out.status, out);
    }
    if (req.url === "/api/v1/freeze") {
      const out = await freezeLine(cfg, r);
      return send(res, out.status, out);
    }
    if (req.url?.startsWith("/api/v1/line")) {
      const agent = new URL(req.url, "http://x").searchParams.get("agent") as `0x${string}`;
      return send(res, 200, await readStanding(cfg, agent));
    }
    send(res, 404, {});
  });

  // An ordinary x402 seller that knows nothing about Goodfor.
  sellerServer = createServer(async (req, res) => {
    await raw(req);
    const paid = req.headers["payment-signature"] as string | undefined;
    if (!paid) {
      const terms = {
        x402Version: 2,
        resource: { url: `${sellerUrl}/v1/report`, description: "report", mimeType: "application/json" },
        accepts: [
          {
            scheme: "exact",
            network: "eip155:31337",
            amount: PRICE,
            asset: local.usdt,
            payTo: sellerWallet,
            maxTimeoutSeconds: 120,
            extra: { name: "Tether USD", version: "1" },
          },
        ],
      };
      return send(res, 402, {}, { "payment-required": Buffer.from(JSON.stringify(terms)).toString("base64") });
    }
    const p = decodePaymentSignatureHeader(paid).payload as { authorization: Record<string, string> };
    const ok =
      p.authorization.to === sellerWallet &&
      p.authorization.value === PRICE &&
      p.authorization.from === cfg.float.address;
    return send(res, ok ? 200 : 402, ok ? { report: "Q3 cocoa prices", paidBy: p.authorization.from } : { error: "bad payment" });
  });

  issuerUrl = await listen(issuerServer);
  sellerUrl = await listen(sellerServer);
});

afterAll(() => {
  issuerServer?.close();
  sellerServer?.close();
  local?.anvil.proc.kill();
});

function agentFor(key: `0x${string}`) {
  return createGoodfor({ privateKey: key, issuer: issuerUrl, registryAddress: local.reg, rpcUrl: local.anvil.url });
}

describe("@goodfor/agent", () => {
  it("buys from an unmodified x402 seller on the person's credit", async () => {
    const a = agentFor(local.keys.A);
    const res = await a.fetch(`${sellerUrl}/v1/report`, { method: "POST", body: JSON.stringify({ q: "cocoa" }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ report: "Q3 cocoa prices", paidBy: local.cfg.float.address });
    expect(res.goodfor?.draw.amount).toBe(PRICE);
    expect(res.goodfor?.line.outstanding).toBe(PRICE);
    const line = await a.line();
    expect(line.outstanding).toBe(PRICE);
  });

  it("a second agent of the same person sees the same debt", async () => {
    const b = agentFor(local.keys.B);
    const line = await b.line();
    expect(line.nullifier).toBe("111");
    expect(line.outstanding).toBe(PRICE);
  });

  it("an agent with nobody behind it is turned away before anything is paid", async () => {
    const u = agentFor(generatePrivateKey());
    await expect(u.fetch(`${sellerUrl}/v1/report`)).rejects.toMatchObject({ status: 401, code: "not_human_backed" });
  });

  it("a frozen line refuses every agent of that person until unfrozen", async () => {
    const a = agentFor(local.keys.A);
    const b = agentFor(local.keys.B);
    await b.freeze(true);
    const err = await a.fetch(`${sellerUrl}/v1/report`).catch((e) => e);
    expect(err).toBeInstanceOf(CreditRefused);
    expect(err.code).toBe("frozen");
    await a.freeze(false);
    const ok = await a.fetch(`${sellerUrl}/v1/report`);
    expect(ok.status).toBe(200);
  });
});
