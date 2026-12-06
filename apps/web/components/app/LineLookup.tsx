"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Meter } from "./Meter";
import { PayStatement } from "./PayStatement";
import { Code } from "@/components/Code";
import { addrUrl, dateShort, hostFromMemo, isAddress, isFullHash, short, txUrl, usd, usd4 } from "@/lib/format";
import type { LineView, StatementItem, StatementResponse } from "@/lib/types";
import s from "./app.module.css";

type Status =
  | { kind: "idle" }
  | { kind: "loading"; agent: string }
  | { kind: "ok"; agent: string; data: StatementResponse }
  | { kind: "noline"; agent: string; line: LineView | null; code: string }
  | { kind: "error"; agent: string; message: string };

const REASONS: Record<string, string> = {
  not_human_backed: "No fresh Self proof stands behind this address, so it has no line. Register it as a Self Agent ID and the person's line covers it.",
  proof_stale: "The person's Self proof has expired. Refreshing it in the Self app reopens the line.",
};

export function LineLookup({ configured, initial }: { configured: boolean; initial: string }) {
  const [input, setInput] = useState(initial);
  const [st, setSt] = useState<Status>({ kind: "idle" });

  const look = useCallback(
    async (agent: string) => {
      if (!isAddress(agent)) {
        setSt({ kind: "error", agent, message: "That is not an address. An agent address is 0x followed by 40 hex characters." });
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.set("agent", agent);
      window.history.replaceState(null, "", url.toString());
      if (!configured) {
        setSt({ kind: "error", agent, message: "" });
        return;
      }
      setSt({ kind: "loading", agent });
      try {
        const r = await fetch(`/api/v1/statement?agent=${agent}`, { cache: "no-store" });
        const j = await r.json().catch(() => null);
        if (r.ok && j?.ok) setSt({ kind: "ok", agent, data: j as StatementResponse });
        else if (r.status === 404) setSt({ kind: "noline", agent, line: (j?.line as LineView) ?? null, code: String(j?.code ?? "not_human_backed") });
        else setSt({ kind: "error", agent, message: `The issuer couldn't read this line from Celo right now (HTTP ${r.status}). Try again in a moment.` });
      } catch {
        setSt({ kind: "error", agent, message: "Couldn't reach the issuer." });
      }
    },
    [configured],
  );

  useEffect(() => {
    if (initial) look(initial);
  }, [initial, look]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    look(input.trim());
  };

  return (
    <div>
      <form className={s.lookup} onSubmit={submit} role="search">
        <label htmlFor="agent" className="sr">
          Agent address
        </label>
        <input
          id="agent"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Agent address, 0x…"
          spellCheck={false}
          autoComplete="off"
          className={s.input}
        />
        <button className="btn primary" type="submit" disabled={st.kind === "loading"}>
          {st.kind === "loading" ? "Reading Celo…" : "Look up the line"}
        </button>
      </form>

      {!configured && (
        <div className={s.notice}>
          <span className="livedot off" />
          <span>Live data appears here once the line is open on Celo mainnet. Until then lookups don&apos;t run: nothing on this page is simulated.</span>
        </div>
      )}

      {st.kind === "idle" && <Explainer />}
      {st.kind === "loading" && <div className={s.emptyRow}>Rebuilding the statement from GoodforBureau logs…</div>}
      {st.kind === "error" && st.message && <div className={`${s.emptyRow} ${s.errorRow}`}>{st.message}</div>}
      {st.kind === "error" && !st.message && <Explainer />}
      {st.kind === "noline" && (
        <div className={s.noLine}>
          <div className={s.rCode}>
            <span className="mono">{st.code}</span>
            <span className={s.rNoMoney}>no line</span>
          </div>
          <p>{REASONS[st.code] ?? "This address has no line on Goodfor."}</p>
          <p className={s.faintP}>
            Agent <span className="mono">{short(st.agent)}</span> · checked against the Self registry on Celo
          </p>
        </div>
      )}
      {st.kind === "ok" && <LineResult agent={st.agent} data={st.data} />}
    </div>
  );
}

function Explainer() {
  return (
    <div className={s.explain}>
      <div>
        <b>The person</b>
        <p>Every agent they registered with Self Agent ID, and whether each proof is still fresh.</p>
      </div>
      <div>
        <b>The line</b>
        <p>Limit, outstanding, available and the due date, exactly as the contract reports them.</p>
      </div>
      <div>
        <b>The statement</b>
        <p>Every draw, void and payment, rebuilt from GoodforBureau&apos;s events on Celo, each with its tx.</p>
      </div>
    </div>
  );
}

function LineResult({ agent, data }: { agent: string; data: StatementResponse }) {
  const { line, agents, statement } = data;
  const items = [...statement.items].reverse();
  const self = agents.find((a) => a.address?.toLowerCase() === agent.toLowerCase());
  return (
    <div className={s.lineGrid}>
      <section className={s.lCol}>
        <h2 className={s.blockT}>The person</h2>
        <div className={s.person}>
          <span className={s.personNode} aria-hidden="true" />
          <div>
            <b>1 verified person</b>
            <span>
              {agents.length} agent{agents.length === 1 ? "" : "s"} · {line.adultScreened ? "18+ ✓ · sanctions clear ✓" : "human-backed ✓"}
              {line.visaTier ? ` · Agent Visa tier ${line.visaTier}` : ""}
            </span>
          </div>
        </div>
        <ul className={s.agentList}>
          {agents.map((a) => (
            <li key={a.agentId} className={a.agentId === line.agentId || a === self ? s.agentMe : undefined}>
              <span className="mono">#{a.agentId}</span>
              {a.address ? (
                <a className="link mono" href={addrUrl(a.address)} target="_blank" rel="noopener">
                  {short(a.address)}
                </a>
              ) : (
                <span className="mono faint">—</span>
              )}
              <span className={a.fresh ? s.fresh : s.stale}>{a.fresh ? `fresh to ${dateShort(a.proofExpiresAt)}` : "proof expired"}</span>
            </li>
          ))}
        </ul>
        <p className={s.small}>Each agent wallet holds $0.00. They all draw on the one line on the right.</p>
      </section>

      <section className={s.lMid}>
        <div className={s.blockHead}>
          <h2 className={s.blockT}>The line</h2>
          <span className={s.blockS}>{line.ok ? "open" : line.reason.replace(/_/g, " ")}</span>
        </div>
        <Meter
          limit={line.limit}
          outstanding={line.outstanding}
          available={line.available}
          size="lg"
          note={line.dueAt ? `statement due ${dateShort(line.dueAt)}` : "nothing owed: no statement open"}
        />
        <div className={s.totals}>
          <span>
            drawn <b className="mono">{usd4(statement.drawn)}</b>
          </span>
          <span>
            settled <b className="mono">{usd4(statement.settled)}</b>
          </span>
          <span>
            voided <b className="mono">{usd4(statement.voided)}</b>
          </span>
        </div>
        <h3 className={s.subT}>Statement</h3>
        {items.length === 0 ? (
          <div className={s.emptyRow}>No draws on this line yet.</div>
        ) : (
          <ul className={s.stmt}>
            {items.map((i, k) => (
              <StmtRow key={`${i.tx}-${k}`} i={i} />
            ))}
          </ul>
        )}
      </section>

      <section className={s.lCol}>
        <h2 className={s.blockT}>Settle</h2>
        <p className={s.colP}>The statement is an ordinary x402 resource. Ask for it, get a 402 with the amount owed ({usd(line.outstanding)}), pay it like any other API. From a browser wallet it is one signature and no gas.</p>
        <PayStatement agent={agent} owed={line.outstanding} />
        <Code lang="sh">{`POST /api/v1/settle?agent=${agent}\n# 402 → pay → 200, line refilled`}</Code>
        <Code>{`await gf.settle(payerKey);`}</Code>
        <h2 className={s.blockT} style={{ marginTop: 28 }}>
          Freeze
        </h2>
        <p className={s.colP}>Any agent of the person freezes the whole line in one signed call. Gas is on Goodfor.</p>
        <Code>{`await gf.freeze();       // every agent refused\nawait gf.freeze(false);  // open again`}</Code>
      </section>
    </div>
  );
}

function StmtRow({ i }: { i: StatementItem }) {
  const tx = isFullHash(i.tx) ? (
    <a className="link mono" href={txUrl(i.tx)} target="_blank" rel="noopener">
      {short(i.tx, 6, 4)}
    </a>
  ) : (
    <span className="mono">{short(i.tx)}</span>
  );
  if (i.kind === "settlement") {
    return (
      <li className={`${s.sRow} ${s.sSet}`}>
        <span className={s.sMain}>
          <b>Settled over x402{i.onTime ? " · on time ✓" : ""}</b>
          <span>from {short(i.from)} · block {Number(i.block).toLocaleString("en-US")}</span>
        </span>
        <span className={s.sAmt}>−{usd4(i.amount)}</span>
        <span className={s.sTx}>{tx}</span>
      </li>
    );
  }
  if (i.kind === "void") {
    return (
      <li className={s.sRow}>
        <span className={s.sMain}>
          <b>Draw #{i.drawId} voided</b>
          <span>the seller never collected · block {Number(i.block).toLocaleString("en-US")}</span>
        </span>
        <span className={s.sAmt}>−{usd4(i.amount)}</span>
        <span className={s.sTx}>{tx}</span>
      </li>
    );
  }
  return (
    <li className={s.sRow}>
      <span className={s.sMain}>
        <b>
          <span className="mono">#{i.agentId}</span> → {hostFromMemo(i.memo) ?? short(i.seller)}
        </b>
        <span>
          draw #{i.drawId} · {i.memo} · signed ✓
        </span>
      </span>
      <span className={s.sAmt}>{usd4(i.amount)}</span>
      <span className={s.sTx}>{tx}</span>
    </li>
  );
}
