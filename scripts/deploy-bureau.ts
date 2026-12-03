import { readFileSync } from "node:fs";
import { getAddress, type Hex } from "viem";
import { NETWORKS } from "@goodfor/issuer";
import { NETWORK, assertTagged, need, operatorWallet, pub, writeDeployment } from "./lib";

const art = JSON.parse(
  readFileSync(new URL("../contracts/out/GoodforBureau.sol/GoodforBureau.json", import.meta.url), "utf8"),
);
const net = NETWORKS[NETWORK];
const wallet = operatorWallet();
const float = getAddress(need("GOODFOR_FLOAT_ADDRESS"));
const TERM = BigInt(process.env.GOODFOR_TERM_SECONDS ?? 3 * 86400);

const args = [net.selfRegistry, net.celoAgentVisa, net.selfReputation, net.usdt, net.usdc, float, wallet.account.address, TERM] as const;
console.log("deploying GoodforBureau on", NETWORK, { operator: wallet.account.address, float, term: TERM.toString() });
const hash = (await wallet.deployContract({ abi: art.abi, bytecode: art.bytecode.object as Hex, args, account: wallet.account, chain: wallet.chain } as never)) as Hex;
const rcpt = await pub.waitForTransactionReceipt({ hash });
if (rcpt.status !== "success" || !rcpt.contractAddress) throw new Error(`deploy failed ${hash}`);
await assertTagged(hash);
const out = writeDeployment({
  bureau: rcpt.contractAddress,
  bureauBlock: rcpt.blockNumber.toString(),
  bureauTx: hash,
  operator: wallet.account.address,
  float,
  constructorArgs: args.map(String),
});
console.log(out);
