/**
 * Reconcile Goodfor against the chain, with nothing but a public RPC:
 *  1. every USD₮/USDC transfer out of the float matches a bureau draw (same EIP-3009 nonce);
 *  2. every draw is either collected by its seller, still open, or voided;
 *  3. every settlement on the bureau matches an authorization the token marks used.
 * Prints a table and writes results/reconcile.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { getAddress, parseAbi, parseAbiItem, type Address, type Hex } from "viem";
import { bureauAbi, NETWORKS } from "@goodfor/issuer";
import { NETWORK, pub, readDeployment } from "./lib";

const d = readDeployment();
const bureau = getAddress(String(d.bureau));
const float = getAddress(String(d.float));
const fromBlock = BigInt(String(d.bureauBlock));
const net = NETWORKS[NETWORK];
const latest = await pub.getBlockNumber();
const authUsed = parseAbiItem("event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce)");
const erc3009 = parseAbi(["function authorizationState(address,bytes32) view returns (bool)"]);

async function logsInRange<T>(fn: (from: bigint, to: bigint) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let f = fromBlock; f <= latest; f += 20_000n) {
    const t = f + 19_999n > latest ? latest : f + 19_999n;
    out.push(...(await fn(f, t)));
  }
  return out;
}

const events = await logsInRange((from, to) => pub.getContractEvents({ address: bureau, abi: bureauAbi, fromBlock: from, toBlock: to }));
const draws = events.filter((e) => e.eventName === "Drawn").map((e) => e.args as Record<string, unknown> & { nonce: Hex; asset: Address; amount: bigint; drawId: bigint });
const voids = new Set(events.filter((e) => e.eventName === "Voided").map((e) => String((e.args as { drawId: bigint }).drawId)));
const settlements = events
  .filter((e) => e.eventName === "Settled")
  .map((e) => ({ ...(e.args as { asset: Address; from: Address; nonce: Hex; value: bigint }), tx: e.transactionHash }));

const floatSpends: { asset: Address; nonce: Hex; tx: Hex }[] = [];
for (const asset of [net.usdt, net.usdc]) {
  const used = await logsInRange((from, to) => pub.getLogs({ address: asset, event: authUsed, args: { authorizer: float }, fromBlock: from, toBlock: to }));
  for (const l of used) floatSpends.push({ asset, nonce: l.args.nonce as Hex, tx: l.transactionHash! });
}
const drawByNonce = new Map(draws.map((x) => [x.nonce.toLowerCase(), x]));
const unmatched = floatSpends.filter((s) => !drawByNonce.has(s.nonce.toLowerCase()));

let collected = 0;
let open = 0;
let voided = 0;
const now = BigInt(Math.floor(Date.now() / 1000));
for (const x of draws) {
  if (voids.has(String(x.drawId))) voided++;
  else if (floatSpends.some((s) => s.nonce.toLowerCase() === x.nonce.toLowerCase())) collected++;
  else open++;
}
const settlementsOk = [];
for (const s of settlements) {
  const ok = await pub.readContract({ address: s.asset, abi: erc3009, functionName: "authorizationState", args: [s.from, s.nonce] });
  settlementsOk.push(ok);
}

const result = {
  network: NETWORK,
  bureau,
  float,
  asOfBlock: latest.toString(),
  draws: draws.length,
  drawsCollectedBySeller: collected,
  drawsOpenOrUncollected: open,
  drawsVoided: voided,
  floatPayments: floatSpends.length,
  floatPaymentsWithoutADraw: unmatched.length,
  settlements: settlements.length,
  settlementsConfirmedByToken: settlementsOk.filter(Boolean).length,
  verdict: unmatched.length === 0 && settlementsOk.every(Boolean) ? "RECONCILED" : "MISMATCH",
  unmatched,
};
mkdirSync(new URL("../results", import.meta.url), { recursive: true });
writeFileSync(new URL("../results/reconcile.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.table({
  draws: result.draws,
  "collected by seller": collected,
  "open / uncollected": open,
  voided,
  "float payments": result.floatPayments,
  "float payments without a draw": result.floatPaymentsWithoutADraw,
  settlements: result.settlements,
  "settlements the token confirms": result.settlementsConfirmedByToken,
});
console.log(result.verdict);
if (result.verdict !== "RECONCILED") process.exit(1);
