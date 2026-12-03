/** Response shapes of the public API (amounts are 6-decimal integer strings). */

export interface LineView {
  agent: string;
  ok: boolean;
  reason: string;
  agentId: string;
  nullifier: string;
  limit: string;
  outstanding: string;
  available: string;
  dueAt: number;
  visaTier: number;
  adultScreened: boolean;
}

export interface PassportAgent {
  agentId: string;
  address: string | null;
  fresh: boolean;
  proofExpiresAt: number;
}

export interface StatementItem {
  kind: "draw" | "void" | "settlement";
  drawId?: string;
  agentId?: string;
  agent?: string;
  seller?: string;
  asset?: string;
  amount: string;
  memo?: string;
  ref?: string;
  nonce?: string;
  from?: string;
  onTime?: boolean;
  tx: string;
  block: string;
}

export interface StatementResponse {
  ok: true;
  line: LineView;
  agents: PassportAgent[];
  statement: { nullifier: string; items: StatementItem[]; drawn: string; settled: string; voided: string };
}

export interface ActivityItem {
  kind: "draw" | "void" | "settlement" | "default" | "freeze";
  nullifier: string;
  agentId?: string;
  seller?: string;
  amount?: string;
  memo?: string;
  onTime?: boolean;
  tx: string;
  block: string;
}

export interface Activity {
  bureau: string;
  float: string;
  operator: string;
  chainId: number;
  lines: number;
  agents: number;
  draws: number;
  drawn: string;
  settled: string;
  voided: string;
  defaults: number;
  floatUsdt: string;
  floatUsdc: string;
  recent: ActivityItem[];
  asOfBlock: string;
}

export interface DemoState {
  bureau: string;
  chainId: number;
  explorer: string;
  lines: LineView[];
  agents: PassportAgent[];
  activity: Activity;
}

/** True only when the payload really came from a deployed bureau with a registered demo person. */
export function isLiveDemoState(x: unknown): x is DemoState {
  const s = x as DemoState | null;
  return Boolean(
    s &&
      typeof s === "object" &&
      Array.isArray(s.lines) &&
      s.lines.length > 0 &&
      s.lines.some((l) => l && l.nullifier && l.nullifier !== "0") &&
      s.activity &&
      typeof s.activity.draws === "number",
  );
}

export function isActivity(x: unknown): x is Activity {
  const a = x as Activity | null;
  return Boolean(a && typeof a === "object" && typeof a.draws === "number" && typeof a.bureau === "string");
}
