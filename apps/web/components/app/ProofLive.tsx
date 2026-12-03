"use client";

import { useEffect, useState } from "react";
import { Rolling } from "@/components/Rolling";
import { addrUrl, fmtInt, hostFromMemo, isFullHash, short, txUrl, usd4 } from "@/lib/format";
import { isActivity, type Activity } from "@/lib/types";
import s from "./app.module.css";

export function ProofLive({ configured }: { configured: boolean }) {
  const [a, setA] = useState<Activity | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    let gone = false;
    const load = () =>
      fetch("/api/v1/stats", { cache: "no-store" })
        .then(async (r) => {
          const j = await r.json().catch(() => null);
          if (gone) return;
          if (r.ok && isActivity(j)) {
            setA(j);
            setErr(null);
          } else setErr(`The issuer couldn't read GoodforBureau right now (HTTP ${r.status}).`);
        })
        .catch(() => !gone && setErr("Couldn't reach the issuer."));
    load();
    const t = window.setInterval(() => !document.hidden && load(), 20000);
    return () => {
      gone = true;
      window.clearInterval(t);
    };
  }, [configured]);

  const cells = [
    { n: a ? fmtInt(a.lines) : null, l: "lines opened", sub: "one per person" },
    { n: a ? fmtInt(a.agents) : null, l: "agents that drew", sub: "sharing those lines" },
    { n: a ? fmtInt(a.draws) : null, l: "draws recorded", sub: "each one a Drawn event" },
    { n: a ? usd4(a.drawn) : null, l: "drawn on credit", sub: "paid to sellers from the float" },
    { n: a ? usd4(a.settled) : null, l: "settled over x402", sub: "statements paid back" },
    { n: a ? fmtInt(a.defaults) : null, l: "defaults", sub: "statements overdue" },
  ];

  return (
    <div>
      <div className={s.statusRow}>
        <span className={`livedot ${a ? "" : "off"}`} />
        {a ? (
          <span>
            live · Celo mainnet · as of block <span className="mono">{Number(a.asOfBlock).toLocaleString("en-US")}</span>
          </span>
        ) : configured ? (
          <span>{err ?? "Reading GoodforBureau on Celo…"}</span>
        ) : (
          <span>Live data appears here once the line is open on Celo mainnet. No numbers are shown until then.</span>
        )}
      </div>
      <div className={s.counters}>
        {cells.map((c) => (
          <div key={c.l} className={s.counter}>
            <span className={s.cNum}>{c.n === null ? <span className={s.mDash}>—</span> : <Rolling text={c.n} />}</span>
            <span className={s.cLab}>{c.l}</span>
            <span className={s.cSub}>{c.sub}</span>
          </div>
        ))}
      </div>
      {a && (
        <div className={s.proofLiveRow}>
          <dl className={s.addrList}>
            <div>
              <dt>GoodforBureau</dt>
              <dd>
                <a className="link mono" href={addrUrl(a.bureau)} target="_blank" rel="noopener">
                  {a.bureau}
                </a>
              </dd>
            </div>
            <div>
              <dt>Float</dt>
              <dd>
                <a className="link mono" href={addrUrl(a.float)} target="_blank" rel="noopener">
                  {a.float}
                </a>{" "}
                <span className="faint">
                  holds {a.floatUsdt} USD₮ · {a.floatUsdc} USDC
                </span>
              </dd>
            </div>
            <div>
              <dt>Operator</dt>
              <dd>
                <a className="link mono" href={addrUrl(a.operator)} target="_blank" rel="noopener">
                  {a.operator}
                </a>{" "}
                <span className="faint">records draws, pays gas</span>
              </dd>
            </div>
          </dl>
          <div>
            <h3 className={s.subT}>Latest events</h3>
            {a.recent.length === 0 ? (
              <div className={s.emptyRow}>No events yet.</div>
            ) : (
              <ul className={s.feed}>
                {a.recent.slice(0, 8).map((i) => (
                  <li key={`${i.tx}-${i.kind}`} className={`${s.fRow} ${i.kind === "settlement" ? s.fSet : ""}`}>
                    <span className={s.fKind}>{i.kind}</span>
                    <span className={s.fWhat}>{i.kind === "draw" ? `#${i.agentId} → ${hostFromMemo(i.memo) ?? short(i.seller)}` : i.kind === "settlement" ? `paid${i.onTime ? " on time ✓" : ""}` : i.kind}</span>
                    <span className={s.fAmt}>{i.amount ? usd4(i.amount) : ""}</span>
                    <span className={s.fTx}>
                      {isFullHash(i.tx) ? (
                        <a className="link mono" href={txUrl(i.tx)} target="_blank" rel="noopener">
                          {short(i.tx, 6, 4)}
                        </a>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
