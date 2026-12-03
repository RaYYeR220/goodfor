"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Meter } from "./Meter";
import { addrUrl, dateShort, hostFromMemo, isFullHash, short, txUrl, usd4 } from "@/lib/format";
import { isLiveDemoState, type ActivityItem, type DemoState, type LineView } from "@/lib/types";
import s from "./app.module.css";

type Scenario = "unverified" | "buy" | "sibling" | "selfdeal" | "fill" | "settle" | "freeze" | "unfreeze";

const GROUPS: { title: string; items: { id: Scenario; name: string; does: string; expect: string; refusal?: boolean }[] }[] = [
  {
    title: "Refusals",
    items: [
      {
        id: "unverified",
        name: "Agent with no person behind it",
        does: "A fresh key with no Self Agent ID asks for a $0.05 browser session.",
        expect: "401 not_human_backed · no money moves",
        refusal: true,
      },
      {
        id: "selfdeal",
        name: "Seller is the same person",
        does: "Agent A buys from a seller whose wallet is agent B, an agent of the same person.",
        expect: "403 self_dealing · the bureau reverts SelfDealing",
        refusal: true,
      },
      {
        id: "sibling",
        name: "Sibling on the shared line",
        does: "Agent B buys the same thing. It has no line of its own: it draws on A's.",
        expect: "paid while there is room · 403 line_full once the line is used up",
      },
    ],
  },
  {
    title: "Purchases",
    items: [
      {
        id: "buy",
        name: "Buy on credit",
        does: "Agent A rents a 1-minute browser session from gateway.usebuy.ai, an unmodified x402 seller.",
        expect: "draw recorded on Celo · float pays the seller · line drops by the price",
      },
      {
        id: "fill",
        name: "Bring the line to its edge",
        does: "Agent A buys a $0.05 item at the demo stall. Press until the line is full.",
        expect: "a $0.05 draw each time · then 403 line_full",
      },
    ],
  },
  {
    title: "The person",
    items: [
      {
        id: "settle",
        name: "Settle the statement",
        does: "The person pays everything owed over x402, like any other API.",
        expect: "line back to full · paid on time adds $0.25 to the limit",
      },
      {
        id: "freeze",
        name: "Freeze the line",
        does: "Agent B freezes the line for every agent of the person, in one signed call.",
        expect: "every later purchase: 403 frozen",
      },
      {
        id: "unfreeze",
        name: "Unfreeze",
        does: "Agent B lifts the freeze.",
        expect: "purchases go through again",
      },
    ],
  },
];

const NAMES = Object.fromEntries(GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.name]))) as Record<Scenario, string>;

interface Result {
  key: number;
  scenario: Scenario;
  at: string;
  http: number;
  body: Record<string, unknown>;
}

const COOLDOWN = 4000;

export function Console({ configured }: { configured: boolean }) {
  const [state, setState] = useState<DemoState | null>(null);
  const [stateErr, setStateErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<Scenario | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [coolUntil, setCoolUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const seq = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/demo/state", { cache: "no-store" });
      const j = await r.json().catch(() => null);
      if (r.ok && isLiveDemoState(j)) {
        setState(j);
        setStateErr(null);
      } else if (r.ok) {
        setStateErr("The demo agents are not registered with Self yet.");
      } else {
        setStateErr(`Couldn't read the line from Celo right now (HTTP ${r.status}).`);
      }
    } catch {
      setStateErr("Couldn't reach the issuer.");
    }
  }, []);

  useEffect(() => {
    if (!configured) return;
    load();
    const t = window.setInterval(() => {
      if (!document.hidden) load();
    }, 6000);
    return () => window.clearInterval(t);
  }, [configured, load]);

  useEffect(() => {
    if (coolUntil <= now) return;
    const t = window.setTimeout(() => setNow(Date.now()), 250);
    return () => window.clearTimeout(t);
  }, [coolUntil, now]);

  const run = async (sc: Scenario) => {
    if (busy || Date.now() < coolUntil) return;
    setBusy(sc);
    let http = 0;
    let body: Record<string, unknown> = {};
    try {
      const r = await fetch(`/api/demo/run?scenario=${sc}`, { method: "POST" });
      http = r.status;
      body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    } catch (e) {
      body = { ok: false, code: "network", message: (e as Error).message };
    }
    const until = Date.now() + COOLDOWN;
    setCoolUntil(until);
    setNow(Date.now());
    setResults((rs) => [{ key: ++seq.current, scenario: sc, at: new Date().toLocaleTimeString("en-GB"), http, body }, ...rs].slice(0, 12));
    setBusy(null);
    load();
  };

  const cooling = coolUntil > now;
  const coolLeft = Math.ceil((coolUntil - now) / 1000);
  const live = configured && state !== null;
  const lineA = state?.lines[0] ?? null;
  const lineB = state?.lines[1] ?? null;
  const nullifier = state?.lines.find((l) => l.nullifier !== "0")?.nullifier;
  const feed = (state?.activity.recent ?? []).filter((i) => !nullifier || i.nullifier === nullifier).slice(0, 10);

  return (
    <>
      {!configured || (!live && stateErr && !state) ? (
        <div className={s.emptyBig}>
          <span className={s.emptyMark} aria-hidden="true" />
          <h2 className="h3">{configured ? "The demo line can't be read right now." : "Demo agents are being registered."}</h2>
          <p>
            {configured
              ? `${stateErr ?? ""} The buttons switch on as soon as the line answers again; this page retries every 6 seconds.`
              : "The console switches on when GoodforBureau is live on Celo mainnet and the demo person's two agents hold their Self Agent IDs. Until then every button stays off: nothing on this page is simulated."}
          </p>
          <p className={s.faintP}>
            Meanwhile, the{" "}
            <a className="link" href="/#how">
              landing page
            </a>{" "}
            replays a sample statement, and the{" "}
            <a className="link" href="/docs">
              docs
            </a>{" "}
            list every refusal code.
          </p>
        </div>
      ) : null}
      <div className={s.console}>
        <aside className={s.scenarios} aria-label="Scenarios">
          <div className={s.statusRow}>
            <span className={`livedot ${live ? "" : "off"}`} />
            {live ? (
              <span>
                live · Celo mainnet · bureau{" "}
                <a className="link mono" href={addrUrl(state!.bureau)} target="_blank" rel="noopener">
                  {short(state!.bureau)}
                </a>
              </span>
            ) : configured ? (
              <span>{stateErr ?? "Reading the line from Celo…"}</span>
            ) : (
              <span>Not live yet</span>
            )}
          </div>
          {GROUPS.map((g) => (
            <div key={g.title} className={s.group}>
              <h2 className={s.groupT}>{g.title}</h2>
              {g.items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={`${s.scn} ${busy === it.id ? s.scnBusy : ""}`}
                  disabled={!live || Boolean(busy) || cooling}
                  onClick={() => run(it.id)}
                >
                  <span className={s.scnTop}>
                    <b>{it.name}</b>
                    <span className={s.scnGo}>{busy === it.id ? "running…" : cooling && !busy ? `${coolLeft}s` : "Run"}</span>
                  </span>
                  <span className={s.scnDoes}>{it.does}</span>
                  <span className={s.scnExpect}>
                    <span className={s.scnExpectLab}>contract should</span> {it.expect}
                  </span>
                </button>
              ))}
            </div>
          ))}
          <p className={s.small}>
            One scenario every few seconds. Each press is a real request: purchases spend real USD₮ from Goodfor&apos;s float on Celo
            mainnet.
          </p>
        </aside>

        <div className={s.consoleMain}>
          <section className={s.block}>
            <div className={s.blockHead}>
              <h2 className={s.blockT}>One line, two agents</h2>
              <span className={s.blockS}>both agents read the same person&apos;s line · refreshed every 6s</span>
            </div>
            <div className={s.pair}>
              <AgentView label="Agent A" line={lineA} live={live} />
              <div className={s.pairJoin} aria-hidden="true">
                <span>same person</span>
              </div>
              <AgentView label="Agent B" line={lineB} live={live} />
            </div>
          </section>

          <section className={s.block}>
            <div className={s.blockHead}>
              <h2 className={s.blockT}>Results</h2>
              <span className={s.blockS}>newest first</span>
            </div>
            {results.length === 0 ? (
              <div className={s.emptyRow}>
                {live
                  ? "Press a scenario. Its answer lands here: the draw and its tx, or the refusal and why."
                  : "Results appear here once the console is live."}
              </div>
            ) : (
              <div className={s.results}>
                {results.map((r) => (
                  <ResultCard key={r.key} r={r} />
                ))}
              </div>
            )}
          </section>

          <section className={s.block}>
            <div className={s.blockHead}>
              <h2 className={s.blockT}>On-chain activity on this line</h2>
              <span className={s.blockS}>
                GoodforBureau events{state ? ` · as of block ${Number(state.activity.asOfBlock).toLocaleString("en-US")}` : ""}
              </span>
            </div>
            {feed.length === 0 ? (
              <div className={s.emptyRow}>
                {live ? "No events on this line yet." : "Live data appears here once the line is open on Celo mainnet."}
              </div>
            ) : (
              <ul className={s.feed}>
                {feed.map((i) => (
                  <FeedRow key={`${i.tx}-${i.kind}`} i={i} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function AgentView({ label, line, live }: { label: string; line: LineView | null; live: boolean }) {
  return (
    <div className={s.agentView}>
      <div className={s.avHead}>
        <span className={s.avLab}>{label}</span>
        {line ? (
          <span className={s.avId}>
            <b className="mono">#{line.agentId}</b>{" "}
            <a className="link mono" href={addrUrl(line.agent)} target="_blank" rel="noopener">
              {short(line.agent)}
            </a>
          </span>
        ) : (
          <span className={s.avId}>—</span>
        )}
      </div>
      <Meter limit={line?.limit ?? null} outstanding={line?.outstanding ?? null} available={line?.available ?? null} size="sm" />
      <div className={s.avFoot}>
        <span>{line ? (line.ok ? "can draw" : line.reason.replace(/_/g, " ")) : live ? "—" : "not live yet"}</span>
        <span>{line?.dueAt ? `due ${dateShort(line.dueAt)}` : line ? "nothing due" : ""}</span>
        <span>wallet $0.00</span>
      </div>
    </div>
  );
}

function TxLink({ hash, label }: { hash?: unknown; label?: string }) {
  const h = typeof hash === "string" ? hash : "";
  if (!isFullHash(h)) return <span className="mono">{h ? short(h, 8, 6) : "—"}</span>;
  return (
    <a className="link mono" href={txUrl(h)} target="_blank" rel="noopener">
      {label ?? short(h, 8, 6)}
    </a>
  );
}

function ResultCard({ r }: { r: Result }) {
  const b = r.body;
  const head = (
    <div className={s.rHead}>
      <span className={s.rName}>{NAMES[r.scenario]}</span>
      <span className={s.rMeta}>
        {r.at}
        {typeof b.ms === "number" ? ` · ${(b.ms / 1000).toFixed(1)}s` : ""}
      </span>
    </div>
  );

  if (r.http === 429 || b.code === "slow_down") {
    return (
      <div className={`${s.rCard} ${s.rQuiet}`}>
        {head}
        <p className={s.rMsg}>One scenario every few seconds. Nothing was sent.</p>
      </div>
    );
  }

  if (b.refused) {
    const available = typeof b.available === "string" ? b.available : null;
    return (
      <div className={`${s.rCard} ${s.rRefused}`}>
        {head}
        <div className={s.rCode}>
          <span className="mono">
            {String(b.status)} · {String(b.code)}
          </span>
          <span className={s.rNoMoney}>no money moved</span>
        </div>
        <p className={s.rMsg}>{String(b.message ?? "").replace(/^[a-z_]+: /, "")}</p>
        {available !== null && <p className={s.rSub}>{usd4(available)} left on the line, for every agent of this person</p>}
      </div>
    );
  }

  const draw = b.draw as { id: string; tx: string; amount: string; seller: string; memo: string } | undefined;
  const line = b.line as { limit: string; outstanding: string; available: string } | undefined;
  if (draw) {
    return (
      <div className={`${s.rCard} ${s.rPaid}`}>
        {head}
        <div className={s.rPaidRow}>
          <span className={s.rAmt}>{usd4(draw.amount)}</span>
          <span className={s.rPaidLab}>
            paid on credit to {hostFromMemo(draw.memo) ?? (typeof b.seller === "string" ? b.seller : short(draw.seller))}
          </span>
        </div>
        <dl className={s.rDl}>
          <div>
            <dt>draw</dt>
            <dd className="mono">#{draw.id}</dd>
          </div>
          <div>
            <dt>tx</dt>
            <dd>
              <TxLink hash={draw.tx} />
            </dd>
          </div>
          <div>
            <dt>seller</dt>
            <dd className="mono">{short(draw.seller)}</dd>
          </div>
          <div>
            <dt>memo</dt>
            <dd className="mono">{draw.memo}</dd>
          </div>
          {typeof b.sellerStatus === "number" && (
            <div>
              <dt>seller answered</dt>
              <dd className="mono">{b.sellerStatus}</dd>
            </div>
          )}
        </dl>
        {line && <Meter limit={line.limit} outstanding={line.outstanding} available={line.available} size="sm" />}
      </div>
    );
  }

  const settlement = b.settlement as
    { amount: string; onTime: boolean; facilitatorTx: string; bureauTx: string; payer: string; line: LineView } | undefined;
  if (settlement) {
    return (
      <div className={`${s.rCard} ${s.rPaid}`}>
        {head}
        <div className={s.rPaidRow}>
          <span className={s.rAmt}>{usd4(settlement.amount)}</span>
          <span className={s.rPaidLab}>statement settled over x402{settlement.onTime ? " · paid on time ✓" : ""}</span>
        </div>
        <dl className={s.rDl}>
          <div>
            <dt>payment</dt>
            <dd>
              <TxLink hash={settlement.facilitatorTx} />
            </dd>
          </div>
          <div>
            <dt>recorded</dt>
            <dd>
              <TxLink hash={settlement.bureauTx} />
            </dd>
          </div>
          <div>
            <dt>from</dt>
            <dd className="mono">{short(settlement.payer)}</dd>
          </div>
        </dl>
        {settlement.line && (
          <Meter limit={settlement.line.limit} outstanding={settlement.line.outstanding} available={settlement.line.available} size="sm" />
        )}
      </div>
    );
  }

  const fr = b.result as { tx: string; frozen: boolean; line: LineView } | undefined;
  if (fr && typeof fr.frozen === "boolean") {
    return (
      <div className={`${s.rCard} ${s.rPaid}`}>
        {head}
        <div className={s.rPaidRow}>
          <span className={s.rAmtWord}>{fr.frozen ? "Line frozen" : "Line open"}</span>
          <span className={s.rPaidLab}>{fr.frozen ? "for every agent of this person" : "every agent of this person can draw again"}</span>
        </div>
        <dl className={s.rDl}>
          <div>
            <dt>tx</dt>
            <dd>
              <TxLink hash={fr.tx} />
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  // anything else: say exactly what came back
  const msg =
    typeof b.message === "string"
      ? b.message
      : typeof b.unexpected === "string"
        ? b.unexpected
        : typeof b.sellerStatus === "number"
          ? `the seller answered ${b.sellerStatus}`
          : "no answer";
  return (
    <div className={`${s.rCard} ${s.rQuiet}`}>
      {head}
      <div className={s.rCode}>
        <span className="mono">
          HTTP {r.http || "—"}
          {typeof b.code === "string" ? ` · ${b.code}` : ""}
        </span>
      </div>
      <p className={s.rMsg}>{msg}</p>
    </div>
  );
}

function FeedRow({ i }: { i: ActivityItem }) {
  const what =
    i.kind === "draw"
      ? `#${i.agentId} → ${hostFromMemo(i.memo) ?? short(i.seller)}`
      : i.kind === "settlement"
        ? `statement paid${i.onTime ? " on time ✓" : ""}`
        : i.kind === "void"
          ? "draw voided: the seller never collected"
          : i.kind === "freeze"
            ? "freeze changed"
            : "statement overdue: defaulted";
  return (
    <li className={`${s.fRow} ${i.kind === "settlement" ? s.fSet : ""}`}>
      <span className={s.fKind}>{i.kind}</span>
      <span className={s.fWhat}>{what}</span>
      <span className={s.fAmt}>{i.amount ? usd4(i.amount) : ""}</span>
      <span className={s.fTx}>
        <TxLink hash={i.tx} />
      </span>
    </li>
  );
}
