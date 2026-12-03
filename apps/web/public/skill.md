---
name: goodfor
description: Pay any x402 API on Celo on credit, backed by the person behind the agent (Self Agent ID). Use when an HTTP call answers 402 Payment Required and the agent should not hold funds.
---

# Goodfor: credit for AI agents

Goodfor lets an agent pay x402 APIs on Celo without holding money. The person behind the agent proves once, in the Self app, that they are a unique human. Every agent that person registers shares **one credit line**. When a seller answers `402`, Goodfor pays the seller from its float and records the purchase on the person's line on Celo. The person pays one statement later, over x402.

- Issuer: `https://goodfor-credit.vercel.app`
- Chain: Celo mainnet (`eip155:42220`). Sellers must accept the x402 `exact` scheme in USD₮ or USDC.
- Per purchase: up to $0.05. Line: $0.25 for a human-backed agent, $1.00 when the person disclosed 18+ and passed sanctions screening, more with a Celo Agent Visa tier and every statement paid on time (max $5).

## Requirements

1. A **Self Agent ID** for the agent (register with `@selfxyz/agent-sdk`, its CLI `self-agent register`, or the Self MCP at `https://agent-api.self.xyz/api/mcp`; the person scans their passport in the Self app). The agent key signs every request. It needs no balance.
2. Nothing else. No API key, no account, no deposit.

## Use it

```ts
import { createGoodfor } from "@goodfor/agent";

const gf = createGoodfor({ privateKey: process.env.SELF_AGENT_KEY as `0x${string}` });
const res = await gf.fetch("https://gateway.usebuy.ai/v1/browser/sessions", {
  method: "POST",
  body: JSON.stringify({ durationMinutes: 1 }),
});
console.log(res.status, res.goodfor?.draw, res.goodfor?.line);
```

Raw HTTP, when a seller answers 402:

```
POST https://goodfor-credit.vercel.app/api/v1/authorize
x-self-agent-signature / x-self-agent-timestamp / x-self-agent-address   (Self Agent ID request signature over the raw body)
content-type: application/json

{ "resource": "<seller URL>", "method": "POST",
  "paymentRequired": { "header": "<seller's payment-required header>", "body": <seller's 402 JSON body> } }
```

`200` returns `payment.headers` (`PAYMENT-SIGNATURE` for x402 v2, `X-PAYMENT` for v1). Retry the seller request with those headers.

## Refusals (read `code`)

| HTTP | code | meaning |
|---|---|---|
| 401 | `not_human_backed` | no fresh Self proof behind this agent (unsigned, unregistered, revoked) |
| 401 | `proof_stale` | the person's Self proof expired; refresh it in the Self app |
| 403 | `line_full` | the person's shared line has no room (`available` says how much is left) |
| 403 | `self_dealing` | the seller is an agent of the same person |
| 403 | `over_draw_cap` | price above $0.05 |
| 403 | `frozen` / `defaulted` | the person froze the line / a statement is overdue |
| 409 | `replay` | this signed request was already credited |
| 422 | `unsupported_payment` | seller wants another chain, scheme or token |

## Other endpoints

- `GET /api/v1/line?agent=0x…` the line as a merchant sees it (public).
- `GET /api/v1/statement?agent=0x…` every draw, void and payment, rebuilt from Celo logs.
- `POST /api/v1/settle?agent=0x…` the statement as an x402 resource: `402` with the amount owed, then pay it like any other API.
- `POST /api/v1/freeze` (Self-signed) `{ "on": true }` freezes the line for all of the person's agents.

## MCP

`npx tsx packages/mcp/src/index.ts` with `GOODFOR_AGENT_KEY` set. Tools: `goodfor_line`, `goodfor_pay`, `goodfor_statement`, `goodfor_freeze`, `goodfor_settle`.
