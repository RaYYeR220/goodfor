import {
  SAMPLE_AGENTS,
  SAMPLE_LIMIT,
  SAMPLE_RAISED_LIMIT,
  STATEMENT_ONE,
  TODAY,
  TRACK_SPAN,
  sumByAgent,
  type SampleDraw,
} from "@/lib/sample";
import { dateShort, hostFromMemo, isFullHash, short } from "@/lib/format";
import type { ActivityItem, DemoState } from "@/lib/types";

export type SceneId = "live" | "draws" | "unverified" | "selfdeal" | "full" | "vault" | "settle";

export interface RowItem {
  key: string;
  agent: string;
  host: string;
  what: string;
  amount: number;
  time?: string;
  drawId: string;
  tx: string;
  txFull?: string;
  block: string;
  memo: string;
}

export interface ChipItem {
  id: string;
  label: string;
  job?: string;
  address?: string;
  units: number | null;
}

export interface Frame {
  mode: "sample" | "live";
  scene: SceneId;
  step: number;
  limit: number;
  span: number;
  used: { id: string; units: number }[];
  chips: ChipItem[];
  hot: string[];
  marked: string[];
  rows: RowItem[];
  person: string;
  statement: string;
}

export interface Step {
  wait: number;
  apply?: (f: Frame) => Frame;
}

export interface Scene {
  id: SceneId;
  label: string;
  caption: string;
  steps: Step[];
  hold: number;
  start: (prev: Frame | null) => Frame;
}

const MAX_ROWS = 5;

function rowOf(d: SampleDraw): RowItem {
  return {
    key: `s${d.id}`,
    agent: String(d.agent),
    host: d.host,
    what: d.what,
    amount: d.amount,
    time: d.time,
    drawId: String(d.id),
    tx: d.tx,
    block: d.block.toLocaleString("en-US"),
    memo: d.memo,
  };
}

function sampleStart(): Frame {
  const spent = sumByAgent(STATEMENT_ONE);
  return {
    mode: "sample",
    scene: "draws",
    step: 0,
    limit: SAMPLE_LIMIT,
    span: TRACK_SPAN,
    used: SAMPLE_AGENTS.map((a) => ({ id: String(a.id), units: spent[a.id] ?? 0 })),
    chips: SAMPLE_AGENTS.map((a) => ({ id: String(a.id), label: `#${a.id}`, job: a.job, address: a.address, units: spent[a.id] ?? 0 })),
    hot: [],
    marked: [],
    rows: STATEMENT_ONE.slice(-4).reverse().map(rowOf),
    person: "passport · 18+ ✓ · sanctions clear ✓ · fresh to 02 Dec 2027",
    statement: "statement #1 · due 17 Dec 2026",
  };
}

function draw(d: SampleDraw) {
  return (f: Frame): Frame => {
    const id = String(d.agent);
    return {
      ...f,
      used: f.used.map((u) => (u.id === id ? { ...u, units: u.units + d.amount } : u)),
      chips: f.chips.map((c) => (c.id === id ? { ...c, units: (c.units ?? 0) + d.amount } : c)),
      rows: [rowOf(d), ...f.rows].slice(0, MAX_ROWS),
      hot: [id],
    };
  };
}

const set =
  (patch: Partial<Frame>) =>
  (f: Frame): Frame => ({ ...f, ...patch });

const ALL = SAMPLE_AGENTS.map((a) => String(a.id));

/** Carry the line over from the previous scene; the first sample scene starts statement #1 fresh. */
const carry =
  (scene: SceneId) =>
  (prev: Frame | null): Frame => {
    const base = prev && prev.mode === "sample" ? prev : sampleStart();
    return { ...base, scene, step: 0, hot: [], marked: [] };
  };

export const SAMPLE_SCENES: Scene[] = [
  {
    id: "draws",
    label: "Draws",
    caption: "Three agents of one person buy from three sellers, on one line.",
    start: () => sampleStart(),
    steps: [
      { wait: 700, apply: draw(TODAY[0]!) },
      ...TODAY.slice(1, 10).map((d) => ({ wait: 520, apply: draw(d) })),
      { wait: 950, apply: draw(TODAY[10]!) },
      { wait: 1050, apply: draw(TODAY[11]!) },
      { wait: 1200, apply: set({ hot: [] }) },
    ],
    hold: 500,
  },
  {
    id: "unverified",
    label: "No person",
    caption: "An agent with no person behind it is turned away.",
    start: carry("unverified"),
    steps: [{ wait: 150 }, { wait: 650 }, { wait: 750 }, { wait: 750 }],
    hold: 2800,
  },
  {
    id: "selfdeal",
    label: "Same person",
    caption: "Credit can't pay the person who owes it.",
    start: carry("selfdeal"),
    steps: [
      { wait: 150, apply: set({ hot: ["904"] }) },
      { wait: 1000, apply: set({ hot: ["904"], marked: ["902"] }) },
      { wait: 1000, apply: set({ hot: ["904", "902"], marked: ["902"] }) },
    ],
    hold: 2800,
  },
  {
    id: "full",
    label: "Line full",
    caption: "A sibling meets the end of the shared line.",
    start: carry("full"),
    steps: [
      { wait: 150 },
      { wait: 800, apply: set({ hot: ["907"] }) },
      { wait: 1100, apply: set({ hot: ["907"], marked: ALL }) },
    ],
    hold: 2800,
  },
  {
    id: "vault",
    label: "Holds $0",
    caption: "The agent itself holds nothing worth stealing.",
    start: carry("vault"),
    steps: [
      { wait: 150, apply: set({ hot: ["901"] }) },
      { wait: 500 },
      { wait: 450 },
      { wait: 450 },
      { wait: 450 },
    ],
    hold: 3000,
  },
  {
    id: "settle",
    label: "Settle",
    caption: "One statement, paid over x402, clears the line and raises it.",
    start: carry("settle"),
    steps: [
      { wait: 150 },
      {
        wait: 1200,
        apply: (f) => ({
          ...f,
          used: f.used.map((u) => ({ ...u, units: 0 })),
          chips: f.chips.map((c) => ({ ...c, units: 0 })),
          marked: ALL,
        }),
      },
      { wait: 1300, apply: set({ limit: SAMPLE_RAISED_LIMIT }) },
      { wait: 900, apply: set({ marked: [], statement: "statement #2 · open · $1.25 line" }) },
    ],
    hold: 3200,
  },
];

export const STATEMENT_TOTAL = [...STATEMENT_ONE, ...TODAY].reduce((s, d) => s + d.amount, 0);
export const STATEMENT_DRAWS = STATEMENT_ONE.length + TODAY.length;

function liveRow(i: ActivityItem): RowItem {
  const host = hostFromMemo(i.memo) ?? short(i.seller);
  return {
    key: `l${i.tx}`,
    agent: i.agentId ?? "?",
    host,
    what: i.memo ?? "purchase",
    amount: Number(i.amount ?? 0),
    drawId: "",
    tx: short(i.tx, 6, 4),
    txFull: isFullHash(i.tx) ? i.tx : undefined,
    block: Number(i.block).toLocaleString("en-US"),
    memo: i.memo ?? "",
  };
}

/** The real demo line, straight from Celo. */
export function liveScene(s: DemoState): Scene | null {
  const line = s.lines.find((l) => l.nullifier && l.nullifier !== "0");
  if (!line) return null;
  const limit = Number(line.limit);
  const outstanding = Number(line.outstanding);
  const agents = s.agents.length
    ? s.agents
    : s.lines.map((l) => ({ agentId: l.agentId, address: l.agent, fresh: l.ok, proofExpiresAt: 0 }));
  const rows = s.activity.recent
    .filter((i) => i.kind === "draw" && i.nullifier === line.nullifier)
    .slice(0, 4)
    .map(liveRow);
  const fresh = Math.max(0, ...agents.map((a) => a.proofExpiresAt || 0));
  const discl = line.adultScreened ? "18+ ✓ · sanctions clear ✓" : "human-backed ✓";
  const frame: Frame = {
    mode: "live",
    scene: "live",
    step: 0,
    limit,
    span: Math.max(limit + 250_000, outstanding, 1),
    used: [{ id: "used", units: outstanding }],
    chips: agents.slice(0, 5).map((a) => ({
      id: a.agentId,
      label: `#${a.agentId}`,
      address: a.address ? short(a.address) : undefined,
      units: null,
    })),
    hot: [],
    marked: [],
    rows,
    person: `${agents.length} agent${agents.length === 1 ? "" : "s"} · ${discl}${fresh ? ` · fresh to ${dateShort(fresh)}` : ""}`,
    statement: line.dueAt ? `due ${dateShort(line.dueAt)}` : outstanding ? "statement open" : "nothing owed",
  };
  return {
    id: "live",
    label: "Live",
    caption: rows.length ? "Real draws on the demo line, read from Celo." : "The demo line on Celo. No draws yet: run one from the live console.",
    start: () => frame,
    steps: rows.map((r, i) => ({ wait: i === 0 ? 500 : 900, apply: set({ hot: [r.agent] }) })).concat([{ wait: 900, apply: set({ hot: [] }) }]),
    hold: 6000,
  };
}

/** Frame at (scene, step), computed from the scene's start by applying its steps in order. */
export function frameAt(scenes: Scene[], sceneIdx: number, step: number): Frame {
  let prev: Frame | null = null;
  for (let i = 0; i <= sceneIdx; i++) {
    const sc = scenes[i]!;
    let f = sc.start(prev);
    const upto = i === sceneIdx ? step : sc.steps.length;
    for (let k = 0; k < upto; k++) {
      const st = sc.steps[k]!;
      if (st.apply) f = st.apply(f);
      f = { ...f, step: k + 1 };
    }
    prev = f;
  }
  return prev!;
}

export function sceneDuration(sc: Scene): number {
  return sc.steps.reduce((s, st) => s + st.wait, 0) + sc.hold;
}
