# Review Goodfor in five minutes

Everything below runs from a browser or a terminal with a public RPC. No wallet, key or funds needed.

## 1. Watch it decide (60 seconds)

Open the live console: https://goodfor-credit.vercel.app/console

| Click | What happens | Where it is decided |
|---|---|---|
| **Agent with nobody behind it** | `401 not_human_backed`. Nothing is paid, nothing is recorded. | the issuer's Self check, then the bureau |
| **Buy a browser session** | A real agent of a real person buys from buy (usebuy.ai) on credit. You get the draw's Celo transaction and the seller's answer. The agent's wallet stays at $0. | `GoodforBureau.draw()` on Celo, then the seller's x402 facilitator |
| **Second agent, same person** | The person's other agent sees the same debt. Once the shared line is full it gets `line_full` with the room left, and so would every other agent of that person. | `draw()` reverts `OverLimit` |
| **Pay a seller that is the same person** | `self_dealing`: credit cannot pay yourself. | `draw()` reverts `SelfDealing` |
| **Freeze from the other agent** | Any agent of the person freezes the line for all of them. | `issuerFreeze()` |
| **Settle** | The statement is an x402 resource. It is paid through Celo's facilitator and applied to the line only after the bureau finds the payment in the token's own EIP-3009 state. | `settle()` |

## 2. Check the chain

<!-- gen:addresses -->
- GoodforBureau: [`0x8a178C6B5a640BD27B5957a526f9cC4Bd172E4aF`](https://celoscan.io/address/0x8a178C6B5a640BD27B5957a526f9cC4Bd172E4aF) (deployed in [this transaction](https://celoscan.io/tx/0x6a4b23da1f23d0bc93b6504e8226fe9628c290c7ef44533a0c1d25fe2917c807), block 84657620)
- Float (pays sellers, receives statements): [`0x6be5A106c95cC6aDE8df0402D3aeC7Eb06Df3882`](https://celoscan.io/address/0x6be5A106c95cC6aDE8df0402D3aeC7Eb06Df3882)
- Issuer operator (records draws): [`0xf990511b5728d33DbC316F363bF5D4a926E48585`](https://celoscan.io/address/0xf990511b5728d33DbC316F363bF5D4a926E48585)
- A draw: [0xd0765cdd9c95efae8a0de86e8dd93fe232d10d294884b1a8f362af663eb1c773](https://celoscan.io/tx/0xd0765cdd9c95efae8a0de86e8dd93fe232d10d294884b1a8f362af663eb1c773)
- A statement paid over x402 and applied on the bureau: [0x1a1e5cc75169d42a7f3207172b8dcc74891517bc09d9c56438a1559f03a7b0c6](https://celoscan.io/tx/0x1a1e5cc75169d42a7f3207172b8dcc74891517bc09d9c56438a1559f03a7b0c6) (the payer is Goodfor's demo wallet; see CLAIMS.md)
- A settlement that wrote "paid-on-time" to the agent's ERC-8004 reputation in Self's registry: [0xcd9dc9b93c6b5698624141e2a4a95906f6c54644429799751e3b4565242f01d7](https://celoscan.io/tx/0xcd9dc9b93c6b5698624141e2a4a95906f6c54644429799751e3b4565242f01d7)
- Every transaction the issuer sends (draws, voids, settlements, freezes, the ERC-8004 registration) carries the ERC-8021 attribution code `celo_cbd59e4499a6`; the contract deployment does not.
<!-- /gen -->

## 3. Check the people behind the agents

<!-- gen:self -->
- Agent A: Self Agent ID **#276** ([record](https://agent-api.self.xyz/api/agent/info/42220/276)), wallet [`0x31B519CB3e76d39E9A4f766c687FC46cCdb6E0e6`](https://celoscan.io/address/0x31B519CB3e76d39E9A4f766c687FC46cCdb6E0e6), disclosed: 18+ and OFAC screening
- Agent B: Self Agent ID **#277** ([record](https://agent-api.self.xyz/api/agent/info/42220/277)), wallet [`0x910AE68569D145Bf3bbA406374C72D2F6D265835`](https://celoscan.io/address/0x910AE68569D145Bf3bbA406374C72D2F6D265835), disclosed: nothing (human-backed only)
- Both agents were registered by the same person: same nullifier, one line.
<!-- /gen -->

## 4. Read the code that decides

<!-- gen:anchors -->
- Self signature check before anything else (SelfAgentVerifier, every agent of a person accepted): [`packages/issuer/src/self.ts`](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/self.ts#L50)
- The bureau decides first: simulate, then record the draw on Celo; a revert is the refusal: [`packages/issuer/src/authorize.ts`](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/authorize.ts#L102)
- Registry read on-chain: agent → Self agentId, fresh proof, person (nullifier), credentials: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L353)
- Credit line by disclosure: 18+ and OFAC screening, Celo Agent Visa tier, repayment history: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L366)
- One line per person, shared by all of their agents: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L195)
- A seller that is an agent of the same person is refused: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L192)
- Settlement proven from the token's own EIP-3009 state and signature: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L280)
- Outcome written to the agent's ERC-8004 reputation: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L390)
<!-- /gen -->

## 5. Re-run the proof yourself

```bash
git clone https://github.com/RaYYeR220/goodfor && cd goodfor && pnpm install
pnpm test:contracts                               # unit + fuzz: the shared line never exceeds the limit
pnpm test:fork                                    # the bureau against the live Self registry, Visa and tokens
pnpm --filter @goodfor/issuer test:fork           # real USD₮ EIP-3009 on a Celo mainnet fork
pnpm --filter @goodfor/scripts verify:onchain     # every cent that left the float matches a draw on the bureau
GOODFOR_AGENT_A_PK=… GOODFOR_AGENT_B_PK=… pnpm --filter @goodfor/scripts attacks   # the scoreboard below
```

## 6. Scoreboard

<!-- gen:attacks -->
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
<!-- /gen -->

<!-- gen:reconcile -->
**Reconciliation: RECONCILED** at block 84703498: 17 draws, 13 float payments, 0 without a draw, 2 settlements (2 confirmed by the token).
<!-- /gen -->

What each claim rests on: [CLAIMS.md](CLAIMS.md). Each track requirement and its evidence: [CHALLENGE_CHECKLIST.md](CHALLENGE_CHECKLIST.md).
