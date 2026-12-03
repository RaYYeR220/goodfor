"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Rolling } from "@/components/Rolling";
import { usd, usd4 } from "@/lib/format";
import { REFUSE_FULL, REFUSE_SELFDEAL, REFUSE_UNVERIFIED, SAMPLE_FLOAT, SAMPLE_PERSON, SETTLEMENT } from "@/lib/sample";
import { isLiveDemoState, type DemoState } from "@/lib/types";
import {
  SAMPLE_SCENES,
  STATEMENT_DRAWS,
  STATEMENT_TOTAL,
  frameAt,
  liveScene,
  sceneDuration,
  type ChipItem,
  type Frame,
  type RowItem,
  type Scene,
} from "./script";
import s from "./LinePanel.module.css";

interface Inspect {
  title: string;
  detail: string;
  href?: string;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function bigParts(units: number) {
  const u = Math.max(0, Math.round(units));
  const dollars = Math.floor(u / 1_000_000);
  const cents = Math.floor(u / 10_000) % 100;
  const sub = Math.floor(u / 100) % 100;
  return { big: `$${dollars}.${pad2(cents)}`, small: pad2(sub) };
}

function rowInspect(r: RowItem, live: boolean): Inspect {
  return {
    title: `${r.drawId ? `Draw #${r.drawId} · ` : ""}signed by agent #${r.agent} · paid from Goodfor's float`,
    detail: `tx ${r.tx} · block ${r.block}${r.memo ? ` · memo “${r.memo}”` : ""}${live ? "" : " · sample"}`,
    href: r.txFull ? `https://celoscan.io/tx/${r.txFull}` : undefined,
  };
}

function chipInspect(c: ChipItem, f: Frame): Inspect {
  const siblings = Math.max(0, f.chips.length - 1);
  return {
    title: `Agent #${c.id}${c.job ? ` · ${c.job}` : ""}${c.address ? ` · ${c.address}` : ""}`,
    detail: `wallet $0.00${c.units !== null ? ` · drew ${usd4(c.units)} this statement` : ""} · shares one line with ${siblings} sibling${siblings === 1 ? "" : "s"}`,
  };
}

export function LinePanel({ probe }: { probe: boolean }) {
  const [live, setLive] = useState<DemoState | null>(null);
  const scenes: Scene[] = useMemo(() => {
    const ls = live ? liveScene(live) : null;
    return ls ? [ls, ...SAMPLE_SCENES] : SAMPLE_SCENES;
  }, [live]);
  const [pos, setPos] = useState({ scene: 0, step: 0, run: 0 });
  const [hovering, setHovering] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inspect, setInspect] = useState<Inspect | null>(null);
  const [pinned, setPinned] = useState<Inspect | null>(null);
  const ref = useRef<HTMLElement>(null);

  const paused = hovering || offscreen || reduced || Boolean(pinned);
  const idx = Math.min(pos.scene, scenes.length - 1);
  const scene = scenes[idx]!;
  const frame = useMemo(() => frameAt(scenes, idx, Math.min(pos.step, scene.steps.length)), [scenes, idx, pos.step, scene]);

  // reduced motion: hold one legible frame (a refusal on a nearly full line); scenes stay reachable by click
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (m.matches) {
      setReduced(true);
      const i = SAMPLE_SCENES.findIndex((x) => x.id === "unverified");
      setPos({ scene: i, step: SAMPLE_SCENES[i]!.steps.length, run: 0 });
    }
  }, []);

  // live data replaces the sample only when the bureau and demo person are really there
  useEffect(() => {
    if (!probe) return;
    let gone = false;
    fetch("/api/demo/state", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!gone && isLiveDemoState(j) && liveScene(j)) {
          setLive(j);
          setPos((p) => ({ scene: 0, step: 0, run: p.run + 1 }));
        }
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [probe]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setOffscreen(!e!.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    const vis = () => setOffscreen(document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  // the timeline
  useEffect(() => {
    if (paused) return;
    const sc = scenes[idx]!;
    const atEnd = pos.step >= sc.steps.length;
    const wait = atEnd ? sc.hold : sc.steps[pos.step]!.wait;
    const t = window.setTimeout(() => {
      setInspect(null);
      setPos((p) =>
        atEnd ? { scene: (idx + 1) % scenes.length, step: 0, run: p.run + (idx + 1 === scenes.length ? 1 : 0) } : { ...p, step: p.step + 1 },
      );
    }, wait);
    return () => window.clearTimeout(t);
  }, [paused, pos, idx, scenes]);

  const jump = useCallback(
    (i: number) => {
      setPinned(null);
      setInspect(null);
      setPos((p) => ({ scene: i, step: reduced ? scenes[i]!.steps.length : 0, run: p.run + 1 }));
    },
    [reduced, scenes],
  );

  const show = pinned ?? inspect;
  const hover = (x: Inspect): HoverProps => ({
    onMouseEnter: () => setInspect(x),
    onMouseLeave: () => setInspect(null),
    onFocus: () => setInspect(x),
    onBlur: () => setInspect(null),
    onClick: () => setPinned((p) => (p && p.title === x.title ? null : x)),
  });

  const usedTotal = frame.used.reduce((a, u) => a + u.units, 0);
  const available = Math.max(0, frame.limit - usedTotal);
  const { big, small } = bigParts(available);
  const pct = (u: number) => `${Math.min(100, (u / frame.span) * 100)}%`;
  let acc = 0;
  const segs = frame.used.map((u) => {
    const left = acc;
    acc += u.units;
    return { ...u, left };
  });
  const isLive = frame.mode === "live";

  return (
    <section
      ref={ref}
      className={s.panel}
      aria-label="Your line: one credit line shared by every agent of one person"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => {
        setHovering(false);
        setInspect(null);
      }}
    >
      <header className={s.ph}>
        <div className={s.title}>
          <span className={`livedot ${isLive ? "" : s.sampleDot}`} />
          Your line
        </div>
        <div className={s.mode}>
          {isLive ? <b className={s.liveTag}>live · Celo mainnet</b> : <b className={s.sampleTag}>sample replay</b>}
          <span className={s.stmt}>{frame.statement}</span>
        </div>
      </header>

      <div className={s.person}>
        <span className={s.node} />
        <span>
          <b>1 verified person</b> · {frame.person}
        </span>
      </div>

      <div className={s.meter}>
        <div className={s.mrow}>
          <div className={s.avail}>
            <div className={s.big}>
              <Rolling text={big} />
              <span className={s.small}>
                <Rolling text={small} />
              </span>
            </div>
            <div className={s.mlab}>
              available of{" "}
              <span className={s.limit}>
                <Rolling text={usd(frame.limit)} />
              </span>
            </div>
          </div>
          <div className={s.owed}>
            outstanding
            <b>
              <Rolling text={usd4(usedTotal)} />
            </b>
          </div>
        </div>

        <div className={s.track} aria-hidden="true">
          <div className={s.rail} style={{ width: pct(frame.limit) }} />
          {segs.map((g) => (
            <div
              key={g.id}
              className={`${s.seg} ${frame.hot.includes(g.id) ? s.segHot : ""}`}
              style={{ left: pct(g.left), width: pct(g.units) }}
            />
          ))}
          <div className={s.availSeg} style={{ left: pct(usedTotal), width: pct(available) }} />
          {frame.limit < frame.span && <div className={s.ext} style={{ left: pct(frame.limit), right: 0 }} />}
          <div className={s.stop} style={{ left: pct(frame.limit) }} />
        </div>
        <div className={s.trackLab} aria-hidden="true">
          <span>$0</span>
          <span className={s.stopLab} style={{ left: pct(frame.limit) }}>
            limit {usd(frame.limit)}
          </span>
          {frame.limit < frame.span && !isLive && (
            <span className={s.extLab} style={{ left: pct(frame.limit) }}>
              +$0.25 on time
            </span>
          )}
        </div>

        <div className={s.chips} style={{ gridTemplateColumns: `repeat(${Math.min(5, Math.max(1, frame.chips.length))}, minmax(0, 1fr))` }}>
          {frame.chips.map((c) => (
            <button
              type="button"
              key={c.id}
              className={`${s.chip} ${frame.hot.includes(c.id) ? s.hot : ""} ${frame.marked.includes(c.id) ? s.marked : ""}`}
              {...hover(chipInspect(c, frame))}
            >
              <span className={s.dot} />
              <span className={s.cid}>{c.label}</span>
              {c.units !== null && <span className={s.cv}>{usd4(c.units)}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className={s.stage} key={`${scene.id}-${pos.run}`}>
        {(scene.id === "draws" || scene.id === "live") && <Rows rows={frame.rows} live={isLive} hover={hover} />}
        {scene.id === "unverified" && <Unverified step={frame.step} hover={hover} available={available} />}
        {scene.id === "selfdeal" && <SelfDeal step={frame.step} hover={hover} />}
        {scene.id === "full" && <Full step={frame.step} hover={hover} />}
        {scene.id === "vault" && <Vault step={frame.step} hover={hover} available={available} />}
        {scene.id === "settle" && <Settle step={frame.step} hover={hover} />}
      </div>

      <div className={s.progress} role="tablist" aria-label="Replay scenes">
        {scenes.map((sc, i) => (
          <button
            type="button"
            role="tab"
            aria-selected={i === idx}
            key={sc.id}
            className={`${s.tab} ${i < idx ? s.done : ""} ${i === idx ? s.cur : ""}`}
            onClick={() => jump(i)}
          >
            <span className={s.tabBar}>
              {i === idx && (
                <span
                  key={`${pos.run}-${idx}`}
                  className={s.tabFill}
                  style={{ "--dur": `${sceneDuration(sc)}ms`, animationPlayState: paused ? "paused" : "running" } as CSSProperties}
                />
              )}
            </span>
            <span className={s.tabLab}>{sc.label}</span>
          </button>
        ))}
      </div>

      <footer className={s.pf}>
        <div className={s.insp} aria-live="polite">
          {show ? (
            <>
              <div className={s.inspT}>{show.title}</div>
              <div className={s.inspD}>
                {show.href ? (
                  <a href={show.href} target="_blank" rel="noopener" className="link">
                    {show.detail}
                  </a>
                ) : (
                  show.detail
                )}
              </div>
            </>
          ) : (
            <>
              <div className={s.inspT}>{scene.caption}</div>
              <div className={s.inspD}>
                {reduced ? "Pick a scene above" : paused ? "Paused · hover a row or agent for its on-chain detail" : "Hover a row or agent for its on-chain detail"}
              </div>
            </>
          )}
        </div>
        <Link href="/console" className={s.runlive}>
          Run it live <span aria-hidden="true">→</span>
        </Link>
      </footer>
    </section>
  );
}

interface HoverProps {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onClick: () => void;
}
type Hover = (x: Inspect) => HoverProps;

function Rows({ rows, live, hover }: { rows: RowItem[]; live: boolean; hover: Hover }) {
  if (!rows.length) {
    return <div className={s.empty}>No draws on this line yet. Run one from the live console.</div>;
  }
  return (
    <div className={s.rows}>
      {rows.map((r, i) => (
        <button type="button" key={r.key} className={s.row} style={{ "--i": i } as CSSProperties} {...hover(rowInspect(r, live))}>
          <span className={s.rl}>
            <span className={s.rh}>
              <span className={s.ag}>#{r.agent}</span> <span className={s.arr}>→</span> {r.host}
            </span>
            <span className={s.rm}>
              {r.what} · paid from float{r.time ? ` · ${r.time}` : ""}
            </span>
          </span>
          <span className={s.rr}>
            <span className={s.amt}>{usd4(r.amount)}</span>
            <span className={s.tx}>
              <span className={s.ok}>signed ✓</span>
              <span className={s.txh}> · {r.tx}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Verdict({ on, code, revert, line, hover }: { on: boolean; code: string; revert: string; line: string; hover?: HoverProps }) {
  return (
    <button type="button" className={`${s.verdict} ${on ? s.on : ""}`} {...(hover ?? {})}>
      <span className={s.vTop}>
        <span className={s.vCode}>{code}</span>
        <span className={s.vRev}>{revert}</span>
      </span>
      <span className={s.vLine}>{line}</span>
    </button>
  );
}

function Unverified({ step, hover, available }: { step: number; hover: Hover; available: number }) {
  const r = REFUSE_UNVERIFIED;
  return (
    <div className={s.trace}>
      <div className={`${s.req} ${step >= 1 ? s.on : ""}`}>
        <span className={s.ghost} aria-hidden="true" />
        <span className={s.reqMain}>
          <span className={s.rh}>
            <span className={s.ag}>{r.who}</span> <span className={s.arr}>→</span> {r.host}
          </span>
          <span className={s.rm}>no Self Agent ID · no person behind this key</span>
        </span>
        <span className={s.amt}>{usd4(r.amount)}</span>
      </div>
      <ol className={s.checks}>
        <li className={step >= 2 ? s.on : ""}>
          <span>Seller answers 402 · x402 exact · USD₮ on Celo</span>
          <span className={s.pass}>✓</span>
        </li>
        <li className={`${step >= 3 ? s.on : ""} ${s.fail}`}>
          <span>Self Agent ID signature behind the request</span>
          <span className={s.failMark}>none</span>
        </li>
        <li className={`${step >= 3 ? s.on : ""} ${s.skip}`}>
          <span>GoodforBureau.draw() on Celo</span>
          <span>never called</span>
        </li>
      </ol>
      <Verdict
        on={step >= 4}
        code={`${r.status} · not human-backed`}
        revert={r.code}
        line={`turned away · no money moved · line still ${usd4(available)}`}
        hover={hover({
          title: "Refused before any money moves",
          detail: "The issuer checks the agent's Self signature first; the bureau would revert NotVerified as well.",
        })}
      />
    </div>
  );
}

function SelfDeal({ step, hover }: { step: number; hover: Hover }) {
  const r = REFUSE_SELFDEAL;
  return (
    <div className={s.sd}>
      <div className={s.sdTop}>
        <div className={`${s.node2} ${step >= 1 ? s.on : ""}`}>
          <span className={s.ag}>#{r.agent}</span>
          <small>scout</small>
        </div>
        <div className={`${s.wire} ${step >= 1 ? s.on : ""}`}>
          <span>{usd4(r.amount)} · x402</span>
        </div>
        <div className={`${s.node2} ${s.seller} ${step >= 1 ? s.on : ""}`}>
          <span>seller</span>
          <small className="mono">payTo {r.payTo}</small>
        </div>
      </div>
      <div className={`${s.loop} ${step >= 2 ? s.on : ""}`}>
        <span className={s.loopLab}>Self registry: {r.payTo} is agent #{r.sellerAgent}, same person</span>
        <span className={`${s.cut} ${step >= 3 ? s.on : ""}`} aria-hidden="true" />
      </div>
      <Verdict
        on={step >= 3}
        code={`${r.status} · ${r.revert}`}
        revert={r.code}
        line={`seller is #${r.sellerAgent}, same person · loop cut · no money moved`}
        hover={hover({
          title: "SelfDealing: the bureau reads the seller in the Self registry",
          detail: `payTo ${r.payTo} belongs to agent #${r.sellerAgent}; same nullifier as the buyer, so the draw reverts · sample`,
        })}
      />
    </div>
  );
}

function Full({ step, hover }: { step: number; hover: Hover }) {
  // window: $0.90 … $1.05
  const lo = 900_000;
  const span = 150_000;
  const x = (u: number) => `${((u - lo) / span) * 100}%`;
  const ticks = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className={s.full}>
      <div className={s.zhead}>
        <span>The last $0.10 of the line</span>
        <span className="mono">$0.90 → $1.00</span>
      </div>
      <div className={`${s.rod} ${step >= 1 ? s.on : ""}`}>
        {ticks.map((t) => (
          <span key={t} className={`${s.tick} ${t % 5 === 0 ? s.tickBig : ""}`} style={{ left: `${(t / 15) * 100}%` }} />
        ))}
        <span className={s.zUsed} style={{ left: 0, width: x(970_000) }} />
        <span className={s.zAvail} style={{ left: x(970_000), width: `${(30_000 / span) * 100}%` }} />
        <span className={s.zStop} style={{ left: x(1_000_000) }} />
        <span className={s.zBeyond} style={{ left: x(1_000_000), right: 0 }} />
        <span
          className={`${s.zAsk} ${step >= 2 ? s.on : ""}`}
          style={{ left: x(970_000), width: `${(REFUSE_FULL.amount / span) * 100}%` }}
          {...hover({
            title: `Agent #${REFUSE_FULL.agent} asks ${REFUSE_FULL.host} for ${usd4(REFUSE_FULL.amount)}`,
            detail: "The person's line has $0.0300 left. Every agent of theirs draws from the same line, so the bureau reverts OverLimit(30000).",
          })}
        >
          <span>#{REFUSE_FULL.agent} · {usd4(REFUSE_FULL.amount)}</span>
        </span>
      </div>
      <div className={s.zlabs}>
        <span style={{ left: 0 }}>$0.90</span>
        <span style={{ left: x(970_000) }}>$0.97 drawn</span>
        <span style={{ left: x(1_000_000) }} className={s.zStopLab}>
          $1.00 limit
        </span>
      </div>
      <Verdict
        on={step >= 3}
        code={`${REFUSE_FULL.status} · ${REFUSE_FULL.revert}`}
        revert={REFUSE_FULL.code}
        line="$0.03 left for all 5 agents · no money moved"
      />
    </div>
  );
}

const VAULT_ROWS = [
  { k: "password", v: "held by Agent Vault", why: "Agent Vault fills sign-ins for the agent; the agent never sees the password." },
  { k: "card", v: "none", why: "Goodfor pays the seller from its float. There is no card number to leak." },
  { k: "personal data", v: "Self ZK proof only", why: "Self proves a unique person, 18+ and sanctions-clear. Nothing else leaves the phone." },
];

function Vault({ step, hover, available }: { step: number; hover: Hover; available: number }) {
  return (
    <div className={s.vault}>
      <div className={`${s.vLeft} ${step >= 1 ? s.on : ""}`}>
        <span className={s.vWho}>
          Agent <b className="mono">#252</b> · errand runner
        </span>
        <span className={s.vZero}>$0.00</span>
        <span className={s.vSub}>
          wallet balance
          <span className="mono">USD₮ 0.00 · CELO 0.00</span>
        </span>
      </div>
      <div className={s.vList}>
        {VAULT_ROWS.map((r, i) => (
          <button type="button" key={r.k} className={`${s.vRow} ${step >= i + 2 ? s.on : ""}`} {...hover({ title: `${r.k}: ${r.v}`, detail: r.why })}>
            <span className={s.vk}>{r.k}</span>
            <span className={s.vv}>{r.v}</span>
          </button>
        ))}
        <button
          type="button"
          className={`${s.vRow} ${s.vLine} ${step >= 5 ? s.on : ""}`}
          {...hover({
            title: `can spend: ${usd4(available)} on the shared line`,
            detail: "A leaked agent key can reach at most what is left on the line, and any agent of the person can freeze it in one call.",
          })}
        >
          <span className={s.vk}>can spend</span>
          <span className={s.vv}>{usd4(available)} · shared line</span>
        </button>
      </div>
    </div>
  );
}

function Settle({ step, hover }: { step: number; hover: Hover }) {
  return (
    <div className={s.settle}>
      <div className={`${s.flow} ${step >= 1 ? s.on : ""}`}>
        <div className={s.end}>
          <small>the person pays</small>
          <b className="mono">{SAMPLE_PERSON.wallet}</b>
        </div>
        <div className={s.pipe}>
          <span className={s.pulse} />
          <span className={s.plab}>{usd4(STATEMENT_TOTAL)} USD₮ · x402</span>
        </div>
        <div className={`${s.end} ${s.endR}`}>
          <small>Goodfor float</small>
          <b className="mono">{SAMPLE_FLOAT}</b>
        </div>
      </div>
      <div className={s.stats}>
        <div className={`${s.stat} ${step >= 2 ? s.on : ""}`}>
          <small>statement #1 · {STATEMENT_DRAWS} draws</small>
          <b className="mono">
            {usd4(STATEMENT_TOTAL)} <span className={s.arr}>→</span> $0.0000
          </b>
        </div>
        <div
          className={`${s.stat} ${s.raise} ${step >= 3 ? s.on : ""}`}
          {...hover({
            title: "Paid on time: the line grows by $0.25",
            detail: "Every statement paid by its due date adds $0.25 to the person's limit, up to $5.00.",
          })}
        >
          <small>limit · paid on time ✓</small>
          <b className="mono">
            $1.00 <span className={s.arr}>→</span> $1.25
          </b>
        </div>
      </div>
      <button
        type="button"
        className={`${s.sfoot} ${step >= 4 ? s.on : ""}`}
        {...hover({
          title: "Settlement recorded on GoodforBureau",
          detail: `settle tx ${SETTLEMENT.tx} · block ${SETTLEMENT.block.toLocaleString("en-US")} · the token's own EIP-3009 state confirms the payment · sample`,
        })}
      >
        settle tx <span className="mono">{SETTLEMENT.tx}</span> · statement #2 opens · all 5 agents can draw again
      </button>
    </div>
  );
}
