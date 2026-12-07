# Track requirements and evidence

## Self Agent ID: Verified Agent Payments

| Requirement | Evidence |
|---|---|
| Agent registered with Self Agent ID on Celo mainnet; agentId | <!-- gen:selfIds -->[#276](https://agent-api.self.xyz/api/agent/info/42220/276) · [#277](https://agent-api.self.xyz/api/agent/info/42220/277)<!-- /gen --> |
| At least one x402 payment through Celo's native facilitator (hash) | <!-- gen:x402hash -->[0x810e01a394403929…](https://celoscan.io/tx/0x810e01a39440392972cb4a92d4e58a8be05807a2918484fa28b81cae2cbf84ec)<!-- /gen --> |
| Identity changes what the product does: the human proof is checked before it serves, pays or limits an agent (file and line) | <!-- gen:identityLines -->[self.ts](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/self.ts#L50) · [authorize.ts](https://github.com/RaYYeR220/goodfor/blob/main/packages/issuer/src/authorize.ts#L102) · [GoodforBureau.sol](https://github.com/RaYYeR220/goodfor/blob/main/contracts/src/GoodforBureau.sol#L353)<!-- /gen --> |
| A verified agent paying and an unverified agent turned away | live console scenarios "Buy a browser session" and "Agent with nobody behind it"; scoreboard A1–A4 |
| Two agents of the same person share one limit | live console "Second agent, same person"; `test_siblingSharesOutstanding`; demo agents in JUDGES §3 share one nullifier |
| ERC-8004 identity | <!-- gen:erc8004 -->Goodfor issuer: ERC-8004 #10284 ([registration](https://celoscan.io/tx/0x4ee8ecac009cd13dcbae50ea8b8dab8d8f9f567482d18cb4337592a2deef6b55)); demo agents carry Self Agent IDs (ERC-8004 registry)<!-- /gen --> |
| Public X post tagging @selfxyz and @Celo | https://x.com/BazydloMis57623/status/2129735144051273867 (demo clip + repo link) |

## Agent Vault: Online & Onchain Checkouts

| Requirement | Evidence |
|---|---|
| The agent signs in to a regular website through Agent Vault | Hugging Face (huggingface.co) through the Agent Vault proxy: `agents/runner/src/index.ts` `signInHuggingFace()`; run report [`results/runner-1796559856022.json`](results/runner-1796559856022.json) (`signedIn: true`) |
| At least one x402 payment through Celo's native facilitator (the Agent Vault wallet can make it) | The Agent Vault wallet paid buy's Reddit search over x402: [0x39e518d2…517b](https://celoscan.io/tx/0x39e518d213911066dfc054f13a025d2b880ca253bde7c41b9d51e15c1c20517b), submitted by Celo's facilitator signer `0x0d74D5Ce…FB48` |
| A spending rule in Agent Vault, and what happens when the agent hits it | agent card "Shopping Agent": $0.01 per transaction, $0.01 a week. Run [`results/runner-1796603667203.json`](results/runner-1796603667203.json): two $0.005 payments paid ([0x59d1e9c1…](https://celoscan.io/tx/0x59d1e9c1776bee3a24a09160b85ccb4fd5ce48e5391455ad2ae0f7c2358f83d9), [0x0a794722…](https://celoscan.io/tx/0x0a79472224e8207d8e8652862f76a214868a4c9339bef6f051d425496c362541)), the third got `limit_reached` ("nothing was paid") and the runner stopped instead of paying another way (`payFromVault()` in `agents/runner/src/index.ts`) |
| The agent never sees the card number or password | the run report shows only mock tokens (`av_login_huggingface_password_…`) and screenshot redaction `blackout` after the fill |
| ERC-8004 identity | Goodfor issuer #10284 on the canonical registry; the runner's agent is Self Agent ID #276 |
| Public X post | https://x.com/BazydloMis57623/status/2129735144051273867 (demo clip + repo link) |
