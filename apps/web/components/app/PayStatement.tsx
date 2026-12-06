"use client";

import { useState } from "react";
import { createWalletClient, custom, getAddress, toHex, type Address, type EIP1193Provider } from "viem";
import { celo } from "viem/chains";
import { short, txUrl, usd4 } from "@/lib/format";
import s from "./app.module.css";

const TWA_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

type Requirement = {
  scheme: string;
  network: string;
  amount: string;
  asset: Address;
  payTo: Address;
  maxTimeoutSeconds: number;
  extra: { name: string; version: string };
};

type Paid = {
  payer: string;
  amount: string;
  facilitatorTx: string;
  bureauTx: string;
  onTime: boolean;
  line: { limit: string; outstanding: string; available: string };
};

type State =
  | { kind: "idle" }
  | { kind: "busy"; msg: string }
  | { kind: "paid"; res: Paid }
  | { kind: "error"; msg: string };

function b64(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function unb64<T>(v: string): T {
  const bin = atob(v);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

/**
 * The person pays their agents' statement from their own wallet. The statement is an x402 resource:
 * the wallet signs one EIP-3009 transfer to Goodfor's float (no gas), Celo's facilitator settles it,
 * and the bureau applies it to the line.
 */
export function PayStatement({ agent, owed }: { agent: string; owed: string }) {
  const [st, setSt] = useState<State>({ kind: "idle" });
  const nothingOwed = BigInt(owed || "0") === 0n;

  async function pay() {
    const eth = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
    if (!eth) {
      setSt({ kind: "error", msg: "No browser wallet on this page. Open it in a wallet browser (MetaMask, Rabby, MiniPay), or pay with the SDK below." });
      return;
    }
    try {
      setSt({ kind: "busy", msg: "Asking for the amount owed…" });
      const url = `/api/v1/settle?agent=${agent}`;
      const quote = await fetch(url, { method: "POST" });
      if (quote.status !== 402) {
        const j = (await quote.json().catch(() => ({}))) as { message?: string };
        setSt({ kind: "error", msg: j.message ?? `HTTP ${quote.status}` });
        return;
      }
      const header = quote.headers.get("payment-required");
      if (!header) throw new Error("the statement did not quote a price");
      const pr = unb64<{ resource: unknown; accepts: Requirement[] }>(header);
      const req =
        pr.accepts.find((a) => a.asset.toLowerCase() === "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e") ?? pr.accepts[0]!;

      const wallet = createWalletClient({ chain: celo, transport: custom(eth) });
      const [from] = await wallet.requestAddresses();
      if (!from) throw new Error("no account selected");
      try {
        await wallet.switchChain({ id: celo.id });
      } catch {
        await wallet.addChain({ chain: celo }).catch(() => undefined);
      }
      const now = Math.floor(Date.now() / 1000);
      const authorization = {
        from: getAddress(from),
        to: getAddress(req.payTo),
        value: req.amount,
        validAfter: String(now - 600),
        validBefore: String(now + 300),
        nonce: toHex(crypto.getRandomValues(new Uint8Array(32))),
      };
      setSt({ kind: "busy", msg: `Sign the ${usd4(req.amount)} transfer in your wallet (no gas)…` });
      const signature = await wallet.signTypedData({
        account: getAddress(from),
        domain: { name: req.extra.name, version: req.extra.version, chainId: celo.id, verifyingContract: getAddress(req.asset) },
        types: TWA_TYPES,
        primaryType: "TransferWithAuthorization",
        message: {
          from: authorization.from,
          to: authorization.to,
          value: BigInt(authorization.value),
          validAfter: BigInt(authorization.validAfter),
          validBefore: BigInt(authorization.validBefore),
          nonce: authorization.nonce,
        },
      });
      setSt({ kind: "busy", msg: "Settling over x402 on Celo…" });
      const paid = await fetch(url, {
        method: "POST",
        headers: { "PAYMENT-SIGNATURE": b64({ x402Version: 2, resource: pr.resource, accepted: req, payload: { signature, authorization } }) },
      });
      const j = (await paid.json()) as Paid & { ok?: boolean; message?: string };
      if (!paid.ok || !j.ok) {
        setSt({ kind: "error", msg: j.message ?? `HTTP ${paid.status}` });
        return;
      }
      setSt({ kind: "paid", res: j });
    } catch (e) {
      setSt({ kind: "error", msg: (e as Error).message.split("\n")[0]!.slice(0, 220) });
    }
  }

  return (
    <div className={s.payBox}>
      <button type="button" className="btn primary" disabled={nothingOwed || st.kind === "busy"} onClick={pay}>
        {nothingOwed ? "Nothing owed" : `Pay ${usd4(owed)} from my wallet`}
      </button>
      {st.kind === "busy" && <p className={s.small}>{st.msg}</p>}
      {st.kind === "error" && <p className={s.payErr}>{st.msg}</p>}
      {st.kind === "paid" && (
        <div className={s.payOk}>
          <b>
            Paid {usd4(st.res.amount)} over x402{st.res.onTime ? " · on time, the line grew" : ""}
          </b>
          <span>
            from <span className="mono">{short(st.res.payer)}</span> · settlement{" "}
            <a className="link mono" href={txUrl(st.res.facilitatorTx)} target="_blank" rel="noopener">
              {short(st.res.facilitatorTx)}
            </a>{" "}
            · applied on the bureau{" "}
            <a className="link mono" href={txUrl(st.res.bureauTx)} target="_blank" rel="noopener">
              {short(st.res.bureauTx)}
            </a>
          </span>
          <span>
            line now <b className="mono">{usd4(st.res.line.limit)}</b>, owed <b className="mono">{usd4(st.res.line.outstanding)}</b>
          </span>
          <button type="button" className="btn ghost small" onClick={() => window.location.reload()}>
            Refresh the statement
          </button>
        </div>
      )}
    </div>
  );
}
