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
| Public X post tagging @selfxyz and @Celo | _(link added at submission)_ |

## Agent Vault: Online & Onchain Checkouts

| Requirement | Evidence |
|---|---|
| The agent signs in to a regular website through Agent Vault | `agents/runner`; run report `results/runner-*.json` |
| At least one x402 payment through Celo's native facilitator (the Agent Vault wallet can make it) | run report: the Agent Vault wallet's payment to a buy route, tx hash |
| A spending rule in Agent Vault, and what happens when the agent hits it | run report: `limit_reached`, the runner stops and reports instead of paying another way |
| The agent never sees the card number or password | run report: mock tokens only (`av_login_…`), screenshot redaction `blackout` after the fill |
| ERC-8004 identity | as above |
| Public X post | _(link added at submission)_ |
