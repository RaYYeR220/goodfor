/**
 * Fill the generated blocks in README.md, JUDGES.md and CHALLENGE_CHECKLIST.md from
 * deployments/celo-mainnet.json and results/*.json, so no number or address is typed by hand.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p: string) => (existsSync(new URL(p, root)) ? JSON.parse(readFileSync(new URL(p, root), "utf8")) : null);
const dep = read("deployments/celo-mainnet.json") ?? {};
const attacks = read("results/attacks.json");
const reconcile = read("results/reconcile.json");
const REPO = "https://github.com/RaYYeR220/goodfor/blob/main";
const SCAN = "https://celoscan.io";

function lineOf(file: string, pattern: RegExp): string {
  const lines = readFileSync(new URL(file, root), "utf8").split("\n");
  const i = lines.findIndex((l) => pattern.test(l));
  return i < 0 ? `${REPO}/${file}` : `${REPO}/${file}#L${i + 1}`;
}

const anchors: [string, string, RegExp][] = [
  ["Self signature check before anything else (SelfAgentVerifier, every agent of a person accepted)", "packages/issuer/src/self.ts", /verifierFor\(cfg\)\.verify/],
  ["The bureau decides first: simulate, then record the draw on Celo; a revert is the refusal", "packages/issuer/src/authorize.ts", /simulateContract/],
  ["Registry read on-chain: agent → Self agentId, fresh proof, person (nullifier), credentials", "contracts/src/GoodforBureau.sol", /function _standing/],
  ["Credit line by disclosure: 18+ and OFAC screening, Celo Agent Visa tier, repayment history", "contracts/src/GoodforBureau.sol", /adultScreened = /],
  ["One line per person, shared by all of their agents", "contracts/src/GoodforBureau.sol", /revert OverLimit/],
  ["A seller that is an agent of the same person is refused", "contracts/src/GoodforBureau.sol", /registry\.getAgentId\(_key\(seller\)\)/],
  ["Settlement proven from the token's own EIP-3009 state and signature", "contracts/src/GoodforBureau.sol", /authorizationState\(from, nonce\)/],
  ["Outcome written to the agent's ERC-8004 reputation", "contracts/src/GoodforBureau.sol", /function _feedback/],
];

const blocks: Record<string, string> = {};
blocks.anchors = anchors.map(([t, f, re]) => `- ${t}: [\`${f}\`](${lineOf(f, re)})`).join("\n");
blocks.identityLines = anchors.slice(0, 3).map(([, f, re]) => `[${f.split("/").pop()}](${lineOf(f, re)})`).join(" · ");

if (dep.bureau) {
  blocks.addresses = [
    `- GoodforBureau: [\`${dep.bureau}\`](${SCAN}/address/${dep.bureau}) (deployed in [this transaction](${SCAN}/tx/${dep.bureauTx}), block ${dep.bureauBlock})`,
    `- Float (pays sellers, receives statements): [\`${dep.float}\`](${SCAN}/address/${dep.float})`,
    `- Issuer operator (records draws): [\`${dep.operator}\`](${SCAN}/address/${dep.operator})`,
    dep.firstDrawTx ? `- A draw: [${dep.firstDrawTx}](${SCAN}/tx/${dep.firstDrawTx})` : "",
    dep.firstSettleTx ? `- A statement paid over x402 and applied on the bureau: [${dep.firstSettleTx}](${SCAN}/tx/${dep.firstSettleTx}) (the payer is Goodfor's demo wallet; see CLAIMS.md)` : "",
    dep.reputationFeedbackSettleTx ? `- A settlement that wrote "paid-on-time" to the agent's ERC-8004 reputation in Self's registry: [${dep.reputationFeedbackSettleTx}](${SCAN}/tx/${dep.reputationFeedbackSettleTx})` : "",
    `- Every transaction the issuer sends (draws, voids, settlements, freezes, the ERC-8004 registration) carries the ERC-8021 attribution code \`${dep.attributionCode}\`; the contract deployment does not.`,
  ]
    .filter(Boolean)
    .join("\n");
}
if (dep.issuer8004) {
  blocks.erc8004 = `Goodfor issuer: ERC-8004 #${dep.issuer8004} ([registration](${SCAN}/tx/${dep.issuer8004Tx})); demo agents carry Self Agent IDs (ERC-8004 registry)`;
}
const agents = (dep.selfAgents ?? []) as { label: string; agentId: string; address: string; disclosed: string }[];
if (agents.length) {
  blocks.self = agents
    .map((a) => `- Agent ${a.label}: Self Agent ID **#${a.agentId}** ([record](https://agent-api.self.xyz/api/agent/info/42220/${a.agentId})), wallet [\`${a.address}\`](${SCAN}/address/${a.address}), disclosed: ${a.disclosed}`)
    .join("\n") + "\n- Both agents were registered by the same person: same nullifier, one line.";
  blocks.selfIds = agents.map((a) => `[#${a.agentId}](https://agent-api.self.xyz/api/agent/info/42220/${a.agentId})`).join(" · ");
}
if (dep.firstX402Tx) blocks.x402hash = `[${dep.firstX402Tx.slice(0, 18)}…](${SCAN}/tx/${dep.firstX402Tx})`;
if (attacks) {
  blocks.attacks =
    `**${attacks.refusedAsExpected}/${attacks.attacks} attacks refused with the expected code; control purchase ${attacks.control.ok ? "paid" : "FAILED"}** (${attacks.at.slice(0, 16).replace("T", " ")} UTC).\n\n` +
    `| # | Attack | Expected | Got |\n|---|---|---|---|\n` +
    attacks.rows.map((r: { id: string; attack: string; expect: string; got: string; pass: boolean }) => `| ${r.id} | ${r.attack} | \`${r.expect}\` | ${r.pass ? "✓" : "✗"} \`${r.got}\` |`).join("\n");
}
if (reconcile) {
  blocks.reconcile = `**Reconciliation: ${reconcile.verdict}** at block ${reconcile.asOfBlock}: ${reconcile.draws} draws, ${reconcile.floatPayments} float payments, ${reconcile.floatPaymentsWithoutADraw} without a draw, ${reconcile.settlements} settlements (${reconcile.settlementsConfirmedByToken} confirmed by the token).`;
}
blocks.headline = blocks.attacks ? blocks.attacks.split("\n")[0] : "";
blocks.proof = [blocks.addresses, blocks.attacks, blocks.reconcile].filter(Boolean).join("\n\n");

for (const file of ["README.md", "JUDGES.md", "CHALLENGE_CHECKLIST.md"]) {
  const url = new URL(file, root);
  let s = readFileSync(url, "utf8");
  // Blocks that sit inside a table cell stay on one line.
  const inline = new Set(["selfIds", "x402hash", "identityLines", "erc8004"]);
  s = s.replace(/<!-- (?:gen|results):(\w+) -->([\s\S]*?)<!-- \/(?:gen|results) -->/g, (all, name: string) => {
    if (blocks[name] === undefined || blocks[name] === "") return all;
    return inline.has(name) ? `<!-- gen:${name} -->${blocks[name]}<!-- /gen -->` : `<!-- gen:${name} -->\n${blocks[name]}\n<!-- /gen -->`;
  });
  writeFileSync(url, s);
}
console.log("rendered:", Object.keys(blocks).filter((k) => blocks[k]).join(", "));
