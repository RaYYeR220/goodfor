/**
 * Register an agent with Self Agent ID on Celo (wallet-free mode). The person scans the QR with the
 * Self app and taps their passport; the agent key is exported once and written to GOODFOR_KEYS_OUT
 * (outside this repository).
 *
 *   tsx register-self-agent.ts <label> [--adult]     --adult asks for 18+ and OFAC disclosure
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { requestRegistration } from "@selfxyz/agent-sdk";

const label = (process.argv[2] ?? "A").toUpperCase();
const adult = process.argv.includes("--adult");
const out = process.env.GOODFOR_KEYS_OUT;
const qrDir = process.env.GOODFOR_QR_DIR ?? ".";
if (!out) throw new Error("set GOODFOR_KEYS_OUT to a file outside the repo");

const session = await requestRegistration({
  mode: "wallet-free",
  network: (process.env.GOODFOR_NETWORK as "mainnet" | "testnet") ?? "mainnet",
  disclosures: adult ? { minimumAge: 18, ofac: true } : {},
} as never);

console.log(`agent ${label}: ${session.agentAddress}`);
console.log(`deep link: ${session.deepLink}`);
console.log(`QR: ${session.scanUrl}`);
console.log(`expires: ${session.expiresAt}`);
for (const line of session.humanInstructions) console.log(`  - ${line}`);
try {
  const png = await fetch(session.scanUrl);
  if (png.ok) writeFileSync(`${qrDir}/self-qr-${label}.png`, Buffer.from(await png.arrayBuffer()));
} catch {
  /* the link is enough */
}

const result = await session.waitForCompletion({ timeoutMs: 30 * 60_000, pollIntervalMs: 4000 });
const key = await session.exportKey();
appendFileSync(
  out,
  `GOODFOR_AGENT_${label}_PK=${key}\nGOODFOR_AGENT_${label}_ADDRESS=${result.agentAddress}\nGOODFOR_AGENT_${label}_ID=${result.agentId}\n`,
);
console.log(`registered: agentId ${result.agentId} ${result.agentAddress} (key saved)`);
