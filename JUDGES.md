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
