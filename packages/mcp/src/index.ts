#!/usr/bin/env -S npx tsx
/**
 * Goodfor MCP server (stdio). Env:
 *   GOODFOR_AGENT_KEY  the agent's Self Agent ID private key (it signs; it holds no funds)
 *   GOODFOR_ISSUER     issuer base URL (default https://goodfor-credit.vercel.app)
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createGoodfor, CreditRefused } from "@goodfor/agent";

const key = process.env.GOODFOR_AGENT_KEY as `0x${string}` | undefined;
if (!key) {
  console.error("GOODFOR_AGENT_KEY is required (the agent's Self Agent ID key)");
  process.exit(1);
}
const gf = createGoodfor({ privateKey: key, issuer: process.env.GOODFOR_ISSUER });
const server = new McpServer({ name: "goodfor", version: "0.1.0" });

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });

server.registerTool(
  "goodfor_line",
  { description: "Show this agent's credit line: limit, outstanding, available, due date. The line belongs to the person behind the agent and is shared by all of their agents." },
  async () => text(await gf.line()),
);

server.registerTool(
  "goodfor_pay",
  {
    description:
      "Call an HTTP API that charges with x402. If the seller asks for payment, Goodfor pays it on the person's credit line (max $0.05 per call) and the request is retried with the payment. Returns the response body and the draw.",
    inputSchema: {
      url: z.string().url(),
      method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).default("GET"),
      body: z.string().optional().describe("raw request body (JSON string)"),
    },
  },
  async ({ url, method, body }) => {
    try {
      const res = await gf.fetch(url, { method, body });
      const out = await res.text();
      return text({ status: res.status, body: out.slice(0, 20_000), draw: res.goodfor?.draw ?? null, line: res.goodfor?.line ?? null });
    } catch (e) {
      if (e instanceof CreditRefused) return text({ refused: true, status: e.status, code: e.code, message: e.message, available: e.available });
      throw e;
    }
  },
);

server.registerTool(
  "goodfor_statement",
  { description: "Every purchase, void and payment on the person's line, rebuilt from Celo." },
  async () => text(await gf.statement()),
);

server.registerTool(
  "goodfor_freeze",
  { description: "Freeze (or unfreeze) the person's whole line, for every one of their agents.", inputSchema: { on: z.boolean().default(true) } },
  async ({ on }) => text(await gf.freeze(on)),
);

server.registerTool(
  "goodfor_settle",
  { description: "Pay the outstanding statement over x402 from this agent's own key (it must hold USD₮ or USDC on Celo at that moment)." },
  async () => text(await gf.settle()),
);

await server.connect(new StdioServerTransport());
