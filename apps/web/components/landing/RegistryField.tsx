"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { REGISTRY_AGENTS, REGISTRY_READ } from "@/lib/registry";
import { Rolling } from "@/components/Rolling";
import s from "./landing.module.css";

type Mode = "wallet" | "person";

interface Layout {
  h: number;
  dots: { x: number; y: number }[]; // wallet mode
  people: { x: number; y: number; r: number }[]; // person mode cluster rings
  pdots: { x: number; y: number }[]; // person mode dot positions
}

const DOT = 2.6;

function layout(width: number): Layout {
  const n = REGISTRY_AGENTS.length;
  const wide = width > 700;
  // wallet mode: an even field, one ring per wallet
  const step = wide ? 30 : 22;
  const cols = Math.max(8, Math.floor((width - 12) / step));
  const rows = Math.ceil(n / cols);
  const gx = (width - (cols - 1) * step) / 2;
  const dots = REGISTRY_AGENTS.map((_, i) => ({ x: gx + (i % cols) * step, y: 22 + Math.floor(i / cols) * step }));
  const gridH = 22 * 2 + (rows - 1) * step;

  // person mode: each person's agents packed together inside one ring
  const groups = new Map<number, number[]>();
  REGISTRY_AGENTS.forEach(([, p], i) => {
    const g = groups.get(p) ?? [];
    g.push(i);
    groups.set(p, g);
  });
  const sp = wide ? 7.4 : 6.2;
  const list = [...groups.values()].sort((a, b) => b.length - a.length);
  const radius = (k: number) => (k === 1 ? DOT + 5 : sp * Math.sqrt(k) + DOT + 4.5);
  const gap = wide ? 9 : 6;
  const rowsP: { items: number[][]; w: number; h: number }[] = [];
  let cur: { items: number[][]; w: number; h: number } = { items: [], w: 0, h: 0 };
  for (const g of list) {
    const d = radius(g.length) * 2;
    if (cur.items.length && cur.w + gap + d > width - 8) {
      rowsP.push(cur);
      cur = { items: [], w: 0, h: 0 };
    }
    cur.w += (cur.items.length ? gap : 0) + d;
    cur.h = Math.max(cur.h, d);
    cur.items.push(g);
  }
  if (cur.items.length) rowsP.push(cur);
  const pdots: { x: number; y: number }[] = new Array(n);
  const people: { x: number; y: number; r: number }[] = [];
  let y = 14;
  for (const row of rowsP) {
    let x = (width - row.w) / 2;
    for (const g of row.items) {
      const r = radius(g.length);
      const cx = x + r;
      const cy = y + row.h / 2;
      people.push({ x: cx, y: cy, r });
      g.forEach((idx, k) => {
        if (g.length === 1) pdots[idx] = { x: cx, y: cy };
        else {
          const rr = sp * Math.sqrt(k + 0.5);
          const th = k * 2.39996;
          pdots[idx] = { x: cx + rr * Math.cos(th), y: cy + rr * Math.sin(th) };
        }
      });
      x += r * 2 + gap;
    }
    y += row.h + gap;
  }
  return { h: Math.max(gridH, y + 6), dots, people, pdots };
}

export function RegistryField() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [mode, setMode] = useState<Mode>("wallet");
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)));
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setVisible(e!.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAuto(false);
      setMode("person");
    }
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!auto || !visible) return;
    const t = window.setTimeout(() => setMode((m) => (m === "wallet" ? "person" : "wallet")), mode === "wallet" ? 2600 : 5200);
    return () => window.clearTimeout(t);
  }, [auto, visible, mode]);

  const L = useMemo(() => (width ? layout(width) : null), [width]);
  const person = mode === "person";
  const lines = person ? REGISTRY_READ.people : REGISTRY_READ.agents;

  return (
    <div className={s.field}>
      <div className={s.fieldHead}>
        <div className={s.toggle} role="group" aria-label="How credit lines are counted">
          <button type="button" aria-pressed={!person} onClick={() => (setAuto(false), setMode("wallet"))}>
            Per wallet
          </button>
          <button type="button" aria-pressed={person} onClick={() => (setAuto(false), setMode("person"))}>
            Per person
          </button>
        </div>
        <div className={s.fieldCount}>
          <span className={s.fieldNum}>
            <Rolling text={String(lines)} />
          </span>
          <span className={s.fieldNumLab}>
            credit lines for <b>{REGISTRY_READ.agents}</b> human-backed agents
          </span>
        </div>
      </div>
      <div ref={box} className={s.fieldBox} style={{ height: L ? L.h : 260 }}>
        {L && (
          <svg width={width} height={L.h} viewBox={`0 0 ${width} ${L.h}`} role="img" aria-label={`${REGISTRY_READ.agents} agents with a human proof belong to ${REGISTRY_READ.people} people. Shown ${person ? "grouped by person, one ring per person" : "one ring per wallet"}.`}>
            {L.people.map((p, i) => (
              <circle
                key={`p${i}`}
                cx={p.x}
                cy={p.y}
                r={p.r}
                className={s.ringP}
                style={{ opacity: person ? 1 : 0, transitionDelay: person ? `${700 + (i % 20) * 12}ms` : "0ms" }}
              />
            ))}
            {REGISTRY_AGENTS.map(([id], i) => {
              const a = person ? L.pdots[i]! : L.dots[i]!;
              return (
                <g key={id} className={s.agent} style={{ transform: `translate(${a.x}px, ${a.y}px)`, transitionDelay: `${(i % 38) * 6}ms` }}>
                  <circle r={DOT + 4.5} className={s.ringW} style={{ opacity: person ? 0 : 1 }} />
                  <circle r={DOT} className={s.adot}>
                    <title>{`agent #${id}`}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <div className={s.fieldFoot}>
        <span>
          Each dot is an agent with a human proof. Each ring is one line of credit.
        </span>
        <span>
          Source: Self Agent ID registry on Celo, read 3 Dec 2026 ·{" "}
          <a className="link" href={`https://celoscan.io/address/${REGISTRY_READ.registry}`} target="_blank" rel="noopener">
            {REGISTRY_READ.registry.slice(0, 6)}…{REGISTRY_READ.registry.slice(-4)}
          </a>
        </span>
      </div>
    </div>
  );
}
