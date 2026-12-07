# Goodfor

**Your agent is good for it.** Credit for AI agents, backed by a real person.

An agent that buys things today has to hold money: a hot wallet with a balance that any leaked key or bad prompt can empty. Goodfor removes the balance. The person behind the agent proves once, with their passport in the Self app, that they are a unique adult. From then on every agent they run can pay any x402 API on Celo **on credit**, and the person settles **one statement** later, over x402.

**One person gets one line, no matter how many agents they run.** On Celo today, 228 human-backed agents in the Self registry belong to 107 people. Credit per wallet would open 228 lines; Goodfor opens 107.

- **Live:** https://goodfor-credit.vercel.app
- **Live console** (no wallet, no keys, no funds): https://goodfor-credit.vercel.app/console
- **Demo video (2:38):** https://youtu.be/dd8PAUFHv7E
- **Proof page:** https://goodfor-credit.vercel.app/proof · reviewer path: [JUDGES.md](JUDGES.md) · every claim and its evidence: [CLAIMS.md](CLAIMS.md)

<!-- gen:headline -->
**9/9 attacks refused with the expected code; control purchase paid** (2026-12-06 13:29 UTC).
<!-- /gen -->

## What happens when an agent buys

```
agent ──signed with its Self Agent ID key──▶ any x402 seller ──402 Payment Required──▶ agent
agent ──the seller's terms, Self-signed──▶ Goodfor issuer
          1. SelfAgentVerifier: is a real, unique person behind this signature?
          2. GoodforBureau.draw() on Celo  ← the chain decides; a revert is the refusal
               · reads the Self registry: fresh proof, person (nullifier), 18+ / sanctions disclosure
               · one line per person, shared by every agent that person registered
               · refuses sellers that belong to the same person (credit can't pay yourself)
               · refuses a signed request it has already credited
          3. signs an EIP-3009 transfer from Goodfor's float for exactly the seller's price
agent ──retries with PAYMENT-SIGNATURE──▶ seller ──▶ Celo's x402 facilitator settles float → seller
person ──pays the statement: an ordinary x402 resource──▶ bureau re-checks it against the token itself
```

The seller changes nothing. It sees an ordinary x402 payment.

## Why identity is the collateral

| | Prepaid x402 (today) | Goodfor |
|---|---|---|
| What the agent holds | a hot wallet with a balance | $0, a signing key only |
| A leaked agent key loses | the whole balance | at most the line's remaining room, and any agent of the person freezes the line in one call |
| Five agents, one person | five balances, five limits | one line |
| Who can get credit | anyone with a wallet (so nobody can) | a unique person proven by Self; more room for 18+ and sanctions-screened, more for every statement paid on time |
| Proof of who authorized a purchase | none | the agent's signed request, bound on-chain to the draw (`ref`) |

Credit lines, by disclosure:

| What the person proved with Self | Line |
|---|---|
| a unique human (any Self Agent ID) | $0.25 |
| 18+ and passed OFAC screening | $1.00 |
| + each Celo Agent Visa tier | + $0.50 |
| + each statement paid on time | + $0.25 (max $5.00) |

Per purchase: up to $0.05. Each agent's reach depends on what *its* registration disclosed; the debt is shared by the person.

## Use it

```ts
import { createGoodfor } from "@goodfor/agent";

const gf = createGoodfor({ privateKey: process.env.SELF_AGENT_KEY as `0x${string}` });

// any x402 API: if it answers 402, Goodfor pays it on the person's line
const res = await gf.fetch("https://gateway.usebuy.ai/v1/browser/sessions", {
  method: "POST",
  body: JSON.stringify({ durationMinutes: 1 }),
});
res.goodfor?.draw;   // { id, tx, amount, seller, memo }
await gf.line();      // { limit, outstanding, available, dueAt }
await gf.freeze();    // any agent of the person freezes the whole line
```

- **MCP server** for any agent runtime: `packages/mcp` (tools `goodfor_pay`, `goodfor_line`, `goodfor_statement`, `goodfor_freeze`, `goodfor_settle`).
- **Agent skill file:** https://goodfor-credit.vercel.app/skill.md
- **Merchants:** `GET /api/v1/line?agent=0x…` or `GoodforBureau.standing(agent)` on-chain, before serving an agent on credit.

## Proof

<!-- gen:proof -->
- GoodforBureau: [`0x8a178C6B5a640BD27B5957a526f9cC4Bd172E4aF`](https://celoscan.io/address/0x8a178C6B5a640BD27B5957a526f9cC4Bd172E4aF) (deployed in [this transaction](https://celoscan.io/tx/0x6a4b23da1f23d0bc93b6504e8226fe9628c290c7ef44533a0c1d25fe2917c807), block 84657620)
- Float (pays sellers, receives statements): [`0x6be5A106c95cC6aDE8df0402D3aeC7Eb06Df3882`](https://celoscan.io/address/0x6be5A106c95cC6aDE8df0402D3aeC7Eb06Df3882)
- Issuer operator (records draws): [`0xf990511b5728d33DbC316F363bF5D4a926E48585`](https://celoscan.io/address/0xf990511b5728d33DbC316F363bF5D4a926E48585)
- A draw: [0xd0765cdd9c95efae8a0de86e8dd93fe232d10d294884b1a8f362af663eb1c773](https://celoscan.io/tx/0xd0765cdd9c95efae8a0de86e8dd93fe232d10d294884b1a8f362af663eb1c773)
- A statement paid over x402 and applied on the bureau: [0x1a1e5cc75169d42a7f3207172b8dcc74891517bc09d9c56438a1559f03a7b0c6](https://celoscan.io/tx/0x1a1e5cc75169d42a7f3207172b8dcc74891517bc09d9c56438a1559f03a7b0c6) (the payer is Goodfor's demo wallet; see CLAIMS.md)
- A settlement that wrote "paid-on-time" to the agent's ERC-8004 reputation in Self's registry: [0xcd9dc9b93c6b5698624141e2a4a95906f6c54644429799751e3b4565242f01d7](https://celoscan.io/tx/0xcd9dc9b93c6b5698624141e2a4a95906f6c54644429799751e3b4565242f01d7)
- Every transaction the issuer sends (draws, voids, settlements, freezes, the ERC-8004 registration) carries the ERC-8021 attribution code `celo_cbd59e4499a6`; the contract deployment does not.

**9/9 attacks refused with the expected code; control purchase paid** (2026-12-06 13:29 UTC).

| # | Attack | Expected | Got |
|---|---|---|---|
| A1 | unsigned request | `not_human_backed` | ✓ `401 not_human_backed` |
| A2 | agent with no human behind it | `not_human_backed` | ✓ `401 not_human_backed` |
| A3 | signature from another key, claimed address of a real agent | `not_human_backed` | ✓ `401 not_human_backed` |
| A4 | body changed after signing | `not_human_backed` | ✓ `401 not_human_backed` |
| A5 | same signed request sent twice | `not_human_backed | replay` | ✓ `401 not_human_backed` |
| A6 | seller wallet is another agent of the same person | `self_dealing` | ✓ `403 self_dealing` |
| A7 | seller wallet is Goodfor's own float | `self_dealing` | ✓ `403 self_dealing` |
| A8 | price above the per-purchase cap | `over_draw_cap` | ✓ `403 over_draw_cap` |
| A9 | payment terms on another chain | `unsupported_payment` | ✓ `422 unsupported_payment` |

**Reconciliation: RECONCILED** at block 84703498: 17 draws, 13 float payments, 0 without a draw, 2 settlements (2 confirmed by the token).
<!-- /gen -->

## Repository

| Path | What |
|---|---|
| `contracts/` | `GoodforBureau` (Foundry): lines, draws, voids, settlements, defaults, freezes; reads Self's registry, Celo Agent Visa and EIP-3009 token state; writes ERC-8004 reputation |
| `packages/issuer` | the issuer: Self verification, x402 term parsing, float signing, bureau calls, statements from logs, x402 settlement |
| `packages/agent` | `@goodfor/agent`: fetch on credit, line, statement, settle, freeze |
| `packages/mcp` | MCP server over the SDK |
| `apps/web` | issuer API, landing, your line, live console, proof page (Next.js on Vercel) |
| `scripts/` | deploy, ERC-8004 registration, Self Agent ID registration, `verify:onchain`, attack scoreboard |

## Run it

```bash
pnpm install
pnpm test:contracts                        # Foundry unit + fuzz tests
pnpm test:fork                             # bureau against the live Self registry, Visa and tokens (mainnet fork)
pnpm --filter @goodfor/issuer test         # issuer on anvil with the real Self SDK
pnpm --filter @goodfor/issuer test:fork    # end to end on a Celo mainnet fork: real USD₮ EIP-3009
pnpm --filter @goodfor/agent test          # SDK against an unmodified x402 seller
pnpm --filter @goodfor/scripts verify:onchain   # reconcile the live deployment from a public RPC
```

Environment for the web app: see `apps/web/.env.example`.

## Honest limits

<!-- results:limits -->
<!-- /results -->
- **The float is Goodfor's money.** Sellers are paid immediately from it; credit risk sits with Goodfor, bounded per person by the line and per purchase by the $0.05 cap.
- **A seller wallet that is not a registered agent can't be tied to a person.** Goodfor refuses sellers that are agents of the buyer's own person; an anonymous wallet the same person controls is not detectable. The per-purchase cap and the line bound that exposure.
- **The issuer key signs payments.** The bureau records and limits every draw before the payment is released, and `verify:onchain` checks that every float payment matches a draw, but a stolen issuer key could sign outside the bureau. The float holds only a small working balance.
- **Statement payments are applied by the issuer**, which sold the statement over x402 and saw the facilitator settle it. The bureau still checks the token's EIP-3009 state and the payer's signature, but a used nonce alone cannot prove which authorization executed, so payers cannot apply payments themselves.
- **One overbilled statement, found on mainnet.** The first live statement ($0.282454, 6 Dec) included two purchases whose sellers never collected the payment (both from the replay test in the attack scoreboard), because they had not been voided yet. The person overpaid $0.0072. The statement quote now voids every expired, uncollected draw before it names the amount (`packages/issuer/src/sweep.ts`).
- **Settlement in USD₮ or USDC only**, on Celo mainnet.
- **If the float address ever carried code** (for example an EIP-7702 delegation), USD₮ would check its signatures through ERC-1271 and payments would fail. The float is a plain key.

## License

MIT
