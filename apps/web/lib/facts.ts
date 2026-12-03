import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isAddress } from "./format";

/** Repo-level files read once at build time. Missing files simply leave their section out. */
function repoFile(rel: string): unknown | null {
  const candidates = [
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), "../..", rel),
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), rel),
  ];
  for (const p of candidates) {
    try {
      if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

export interface AttackRow {
  id: string;
  attack: string;
  expect: string;
  got: string;
  pass: boolean;
}

export interface AttackResults {
  at: string;
  attacks: number;
  refusedAsExpected: number;
  control: { ok: boolean; detail: string };
  rows: AttackRow[];
}

export interface ReconcileResults {
  network: string;
  bureau: string;
  float: string;
  asOfBlock: string;
  draws: number;
  drawsCollectedBySeller: number;
  drawsOpenOrUncollected: number;
  drawsVoided: number;
  floatPayments: number;
  floatPaymentsWithoutADraw: number;
  settlements: number;
  settlementsConfirmedByToken: number;
  verdict: "RECONCILED" | "MISMATCH";
}

export function attackResults(): AttackResults | null {
  const j = repoFile("results/attacks.json") as AttackResults | null;
  return j && typeof j.attacks === "number" && Array.isArray(j.rows) ? j : null;
}

export function reconcileResults(): ReconcileResults | null {
  const j = repoFile("results/reconcile.json") as ReconcileResults | null;
  return j && typeof j.draws === "number" && typeof j.verdict === "string" ? j : null;
}

export interface Deployment {
  bureau: string | null;
  float: string | null;
  operator: string | null;
  bureauTx: string | null;
}

export function deployment(): Deployment {
  const j = (repoFile("deployments/celo-mainnet.json") ?? {}) as Record<string, unknown>;
  const pick = (v: unknown) => (typeof v === "string" && isAddress(v) ? v : null);
  const envBureau = process.env.GOODFOR_BUREAU;
  return {
    bureau: pick(j.bureau) ?? pick(envBureau),
    float: pick(j.float),
    operator: pick(j.operator),
    bureauTx: typeof j.bureauTx === "string" && /^0x[0-9a-fA-F]{64}$/.test(j.bureauTx) ? j.bureauTx : null,
  };
}

/** Test suites in the repo and what each one exercises. */
export const TEST_SUITES = [
  { n: 34, what: "contract unit + fuzz tests", cmd: "pnpm test:contracts" },
  { n: 3, what: "contract tests on a Celo mainnet fork", cmd: "pnpm test:fork" },
  { n: 9, what: "issuer end-to-end tests", cmd: "pnpm --filter @goodfor/issuer test" },
  { n: 2, what: "issuer tests on a mainnet fork, real USD₮", cmd: "pnpm --filter @goodfor/issuer test:fork" },
  { n: 4, what: "SDK end-to-end against an unmodified x402 seller", cmd: "pnpm --filter @goodfor/agent test" },
] as const;

const isKey = (v?: string) => Boolean(v && /^0x[0-9a-fA-F]{64}$/.test(v));

/** The issuer API can answer only once the bureau address and its keys are set. */
export function issuerConfigured(): boolean {
  return isAddress(process.env.GOODFOR_BUREAU) && isKey(process.env.GOODFOR_FLOAT_PK) && isKey(process.env.GOODFOR_OPERATOR_PK);
}

/** The live console needs the two demo agents of the demo person as well. */
export function demoConfigured(): boolean {
  return issuerConfigured() && isKey(process.env.GOODFOR_AGENT_A_PK) && isKey(process.env.GOODFOR_AGENT_B_PK);
}
