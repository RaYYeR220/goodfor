/** Void every draw whose float authorization expired without the seller collecting it (permissionless). */
import { getAddress, parseAbi, type Hex } from "viem";
import { bureauAbi } from "@goodfor/issuer";
import { operatorWallet, pub, readDeployment } from "./lib";

const d = readDeployment();
const bureau = getAddress(String(d.bureau));
const float = getAddress(String(d.float));
const erc3009 = parseAbi(["function authorizationState(address,bytes32) view returns (bool)"]);
const wallet = operatorWallet();
const n = (await pub.readContract({ address: bureau, abi: bureauAbi, functionName: "drawCount" })) as bigint;
const now = BigInt(Math.floor(Date.now() / 1000));
for (let id = 1n; id <= n; id++) {
  const dr = (await pub.readContract({ address: bureau, abi: bureauAbi, functionName: "getDraw", args: [id] })) as {
    asset: `0x${string}`; nonce: Hex; validBefore: bigint; voided: boolean; amount: bigint; memo?: string;
  };
  if (dr.voided) continue;
  const used = await pub.readContract({ address: dr.asset, abi: erc3009, functionName: "authorizationState", args: [float, dr.nonce] });
  if (used) {
    console.log(`#${id} collected by the seller`);
    continue;
  }
  if (now <= dr.validBefore) {
    console.log(`#${id} still open until ${dr.validBefore}`);
    continue;
  }
  const hash = (await wallet.writeContract({ address: bureau, abi: bureauAbi, functionName: "voidDraw", args: [id], account: wallet.account, chain: wallet.chain } as never)) as Hex;
  await pub.waitForTransactionReceipt({ hash });
  console.log(`#${id} voided (${dr.amount}) tx ${hash}`);
}
