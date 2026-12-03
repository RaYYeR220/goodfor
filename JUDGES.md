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
_(filled from `deployments/celo-mainnet.json` by `pnpm --filter @goodfor/scripts render:docs`)_
<!-- /gen -->

## 3. Check the people behind the agents

<!-- gen:self -->
_(Self Agent ID records appear here once registered)_
<!-- /gen -->

## 4. Read the code that decides

<!-- gen:anchors -->
- Self signature check before anything else (SelfAgentVerifier, every agent of a person accepted): [`packages/issuer/src/self.ts`](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/self.ts#L50)
- The bureau decides first: simulate, then record the draw on Celo; a revert is the refusal: [`packages/issuer/src/authorize.ts`](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/authorize.ts#L100)
- Registry read on-chain: agent → Self agentId, fresh proof, person (nullifier), credentials: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L347)
- Credit line by disclosure: 18+ and OFAC screening, Celo Agent Visa tier, repayment history: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L360)
- One line per person, shared by all of their agents: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L194)
- A seller that is an agent of the same person is refused: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L191)
- Settlement proven from the token's own EIP-3009 state and signature: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L270)
- Outcome written to the agent's ERC-8004 reputation: [`contracts/src/GoodforBureau.sol`](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L384)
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
_(filled from `results/attacks.json`)_
<!-- /gen -->

<!-- gen:reconcile -->
_(filled from `results/reconcile.json`)_
<!-- /gen -->

What each claim rests on: [CLAIMS.md](CLAIMS.md). Each track requirement and its evidence: [CHALLENGE_CHECKLIST.md](CHALLENGE_CHECKLIST.md).
