import { parseAbi, parseEventLogs, type Hex } from "viem";
import { NETWORK, assertTagged, operatorWallet, pub, readDeployment, writeDeployment } from "./lib";

const IDENTITY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";
const abi = parseAbi([
  "function register(string agentURI) returns (uint256)",
  "function setAgentURI(uint256 agentId, string newURI)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
]);
const uri = process.env.GOODFOR_AGENT_URI ?? "https://goodfor-credit.vercel.app/.well-known/agent-registration.json";
const wallet = operatorWallet();
const existing = readDeployment().issuer8004 as string | undefined;
if (existing) {
  console.log("already registered as", existing, "- updating URI");
  const hash = (await wallet.writeContract({ address: IDENTITY, abi, functionName: "setAgentURI", args: [BigInt(existing), uri], account: wallet.account, chain: wallet.chain } as never)) as Hex;
  await pub.waitForTransactionReceipt({ hash });
  await assertTagged(hash);
  console.log("updated", hash);
} else {
  if (NETWORK !== "mainnet") throw new Error("canonical 8004 registry address is mainnet-only here");
  const hash = (await wallet.writeContract({ address: IDENTITY, abi, functionName: "register", args: [uri], account: wallet.account, chain: wallet.chain } as never)) as Hex;
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  const [ev] = parseEventLogs({ abi, eventName: "Registered", logs: rcpt.logs });
  await assertTagged(hash);
  console.log(writeDeployment({ issuer8004: ev!.args.agentId.toString(), issuer8004Tx: hash, agentURI: uri }));
}
