# Claims and their evidence

Every public statement about Goodfor, with how you can check it.

- **REPRODUCIBLE**: a script or test in this repository reproduces it.
- **VERIFIED-LIVE**: a transaction or record on Celo mainnet shows it.
- **MODELED**: a calculation from public data, not a live outcome.
- **NOT-CLAIMED**: listed so nobody reads it into the rest.

| Claim | Tier | Evidence |
|---|---|---|
| One person's agents share one credit line; it is never exceeded, whichever agent draws | REPRODUCIBLE | `contracts/test/GoodforBureau.t.sol` `testFuzz_sharedLimitNeverExceeded`, `test_siblingSharesOutstanding`; `packages/issuer/test/authorize.test.ts` "shares one line across a person's agents" |
| An agent with no fresh Self proof is turned away before anything is paid | REPRODUCIBLE · VERIFIED-LIVE | `test_unverifiedRefused`, `test_staleProofRefused`, `test_revokedAgentRefused`; attack scoreboard A1–A4 |
| A seller that is an agent of the buyer's own person is refused | REPRODUCIBLE · VERIFIED-LIVE | `test_selfDealingSellerRefused`; scoreboard A6 |
| A signed request is credited at most once | REPRODUCIBLE · VERIFIED-LIVE | `test_refReplayRefused`; scoreboard A5 |
| Goodfor's float signature moves real USD₮ to an unmodified x402 seller | REPRODUCIBLE · VERIFIED-LIVE | `packages/issuer/test/fork.e2e.test.ts` (real USD₮ bytecode on a mainnet fork); live draws in JUDGES §2 |
| Every payment that left the float matches a draw recorded on the bureau | VERIFIED-LIVE | `pnpm --filter @goodfor/scripts verify:onchain` → `results/reconcile.json` |
| A statement payment is applied only by the issuer after Celo's facilitator settled it, and only if the token marks the nonce used and the payer signed that exact transfer to the float | REPRODUCIBLE | `test_settleNeedsTokenToHaveExecutedIt`, `test_settleSignatureMustPayFloat`, `test_payersCannotApplyPaymentsThemselves`, fork e2e "a person's own USD₮ payment to the float clears the line" |
| Paying on time raises the line; a missed due date blocks every agent of the person | REPRODUCIBLE | `test_settleReducesAndRaisesLimitOnTime`, `test_defaultAfterDueBlocksWholeHuman` |
| The agent never holds funds: its wallet stays at $0 through every purchase | VERIFIED-LIVE | demo agents' addresses in JUDGES §3 (balance $0 on Celoscan) |
| The agent never sees a password or card number when it signs in | VERIFIED-LIVE | runner report `results/runner-*.json` (screenshot redaction `blackout` after the vault fill) |
| 228 human-backed agents in the Self registry belong to 107 people; per-wallet credit would open 228 lines, Goodfor 107 | MODELED | one multicall over `SelfAgentRegistry` on Celo, 3 Dec 2026 |

## Not claimed

- Goodfor does not underwrite people. A line's size depends only on what the person proved with Self, their Celo Agent Visa tier and their own repayment history on the bureau. There is no score from outside data.
- Goodfor cannot tie an anonymous seller wallet to a person. Self-dealing is refused only when the seller is a registered Self agent of the same person.
- Statement payments are applied to a line by the issuer, not by payers. An EIP-3009 nonce marked as used does not say which of two authorizations signed with that nonce executed, so a payer-submitted proof could be forged; the issuer only applies the authorization it saw Celo's facilitator settle.
- The float's signing key is not on-chain enforced. The bureau records and limits every draw before the payment is released, and `verify:onchain` checks every float payment against a draw afterwards.
- No yield, no token, no lending to anyone without a Self Agent ID.

## A mistake we found on mainnet

The first live statement ($0.282454, settled 6 Dec over x402) billed two draws whose sellers never collected the payment: the replay test in the attack scoreboard records a draw and then never uses the payment. They had not been voided before the statement was quoted, so the person overpaid $0.0072. Since then the statement quote voids every expired, uncollected draw first (`packages/issuer/src/sweep.ts`), and `verify:onchain` reports uncollected draws separately.

## What is real and what is simulated

| Part | Status |
|---|---|
| `GoodforBureau` on Celo mainnet, Self registry, Celo Agent Visa, USD₮/USDC, Celo's x402 facilitator | real |
| Sellers in the live console: buy (usebuy.ai) | real third-party sellers |
| Demo stall (`/api/demo/stall`) | a real x402 seller whose wallet is Goodfor's own demo wallet; used only to bring a line to its edge in a few clicks and to pay the demo statement back |
| Landing page panel when no live data is available | sample replay, labelled as such |
| Self registry in unit and anvil tests | a mock with the same interface; the mainnet-fork tests use the real registry |
