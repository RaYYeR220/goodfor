/**
 * Sample replay for the landing panel. Everything here is illustrative: agent ids, short addresses,
 * hashes, blocks and times are placeholders and are always shown under a "sample replay" label.
 * Hosts and prices follow the published x402 sellers they name. Amounts are 6-decimal units.
 */

export interface SampleAgent {
  id: number;
  job: string;
  address: string;
}

export const SAMPLE_AGENTS: SampleAgent[] = [
  { id: 252, job: "errand runner", address: "0x3b7e…91a4" },
  { id: 253, job: "tax helper", address: "0x5e1f…0c31" },
  { id: 255, job: "scout", address: "0x41d9…c07b" },
  { id: 256, job: "checker", address: "0xe6a5…2d38" },
  { id: 258, job: "watcher", address: "0x07f3…b6c2" },
];

export const SAMPLE_PERSON = {
  proof: "passport",
  adult: true,
  sanctionsClear: true,
  freshTo: "02 Dec 2027",
  wallet: "0xA7e2…19bF",
};

export const SAMPLE_STATEMENT = { n: 1, opened: "02 Dec", due: "17 Dec 2026" };
export const SAMPLE_FLOAT = "0x6be5…3882";

export interface SampleDraw {
  id: number;
  time: string;
  agent: number;
  host: string;
  what: string;
  amount: number;
  tx: string;
  block: number;
  memo: string;
}

const BUY = "POST gateway.usebuy.ai/v1/browser/sessions";

/** Statement #1 so far: 19 draws, $0.4100 outstanding when the replay starts. */
export const STATEMENT_ONE: SampleDraw[] = [
  { id: 1, time: "02 Dec 09:14", agent: 252, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "0x7c1e…3a90", block: 84313302, memo: BUY },
  { id: 2, time: "02 Dec 09:15", agent: 252, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "0x19ad…e24f", block: 84313362, memo: BUY },
  { id: 3, time: "02 Dec 09:16", agent: 252, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "0xb3f0…71c8", block: 84313422, memo: BUY },
  { id: 4, time: "02 Dec 10:02", agent: 255, host: "gateway.usebuy.ai", what: "X posts search “celo x402”", amount: 3600, tx: "0x4e77…0d1b", block: 84316181, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 5, time: "02 Dec 10:03", agent: 255, host: "gateway.usebuy.ai", what: "X posts search “agent vault”", amount: 3600, tx: "0x8a20…c5e3", block: 84316243, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 6, time: "02 Dec 11:40", agent: 253, host: "halifax-agent-desk.fly.dev", what: "tax check · listing 1", amount: 10000, tx: "0xd915…2f6a", block: 84322061, memo: "GET halifax-agent-desk.fly.dev" },
  { id: 7, time: "02 Dec 11:41", agent: 253, host: "halifax-agent-desk.fly.dev", what: "tax check · listing 2", amount: 10000, tx: "0x02cb…98e4", block: 84322120, memo: "GET halifax-agent-desk.fly.dev" },
  { id: 8, time: "02 Dec 13:27", agent: 256, host: "verdict-api-celo.vercel.app", what: "second opinion · shop listing", amount: 50000, tx: "0x6f3d…a417", block: 84328482, memo: "POST verdict-api-celo.vercel.app" },
  { id: 9, time: "02 Dec 13:29", agent: 256, host: "verdict-api-celo.vercel.app", what: "second opinion · refund policy", amount: 50000, tx: "0xe08b…5c22", block: 84328601, memo: "POST verdict-api-celo.vercel.app" },
  { id: 10, time: "02 Dec 15:05", agent: 258, host: "gateway.usebuy.ai", what: "Celo RPC batch · 12 calls", amount: 4000, tx: "0x3a6c…f1d0", block: 84334362, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 11, time: "02 Dec 15:35", agent: 258, host: "gateway.usebuy.ai", what: "Celo RPC batch", amount: 4000, tx: "0x91e4…07ab", block: 84336161, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 12, time: "02 Dec 16:12", agent: 255, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "0xc7b2…4e19", block: 84338382, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 13, time: "03 Dec 08:48", agent: 256, host: "verdict-api-celo.vercel.app", what: "deep check · seller history", amount: 40000, tx: "0x5d08…b3e7", block: 84398142, memo: "POST verdict-api-celo.vercel.app" },
  { id: 14, time: "03 Dec 09:02", agent: 253, host: "halifax-agent-desk.fly.dev", what: "tax check · listing 3", amount: 10000, tx: "0xa4f9…6c05", block: 84398982, memo: "GET halifax-agent-desk.fly.dev" },
  { id: 15, time: "03 Dec 09:03", agent: 253, host: "halifax-agent-desk.fly.dev", what: "tax check · listing 4", amount: 10000, tx: "0x2e51…d8a3", block: 84399041, memo: "GET halifax-agent-desk.fly.dev" },
  { id: 16, time: "03 Dec 09:40", agent: 258, host: "gateway.usebuy.ai", what: "Celo RPC batch", amount: 4000, tx: "0xf6a7…1b92", block: 84401262, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 17, time: "03 Dec 10:11", agent: 255, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "0x0b3e…7f64", block: 84403121, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 18, time: "03 Dec 10:12", agent: 255, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "0x87d4…e0c1", block: 84403182, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 19, time: "03 Dec 11:20", agent: 256, host: "verdict-api-celo.vercel.app", what: "second opinion · checkout page", amount: 50000, tx: "0x1c9f…a5d6", block: 84407261, memo: "POST verdict-api-celo.vercel.app" },
];

const H_TX = [
  "0x2f80…b14c", "0x95c2…07de", "0x4a1b…e93f", "0xd07e…5a21", "0x63f9…c8b0",
  "0x0e4d…71a6", "0xb8a3…2fd4", "0x7c55…9e02", "0x1ad6…4b7f", "0xe2f1…83c9",
  "0x58b0…d61e", "0xc94a…0f37",
];

/** Today's replay: agent #252 rents a browser by the minute, #253 and #256 buy one item each. */
export const TODAY: SampleDraw[] = [
  ...Array.from({ length: 10 }, (_, i) => ({
    id: 20 + i,
    time: `03 Dec 12:${String(4 + i).padStart(2, "0")}`,
    agent: 252,
    host: "gateway.usebuy.ai",
    what: `browser session · minute ${i + 1}`,
    amount: 50000,
    tx: H_TX[i]!,
    block: 84410101 + i * 60,
    memo: BUY,
  })),
  { id: 30, time: "03 Dec 12:21", agent: 253, host: "halifax-agent-desk.fly.dev", what: "tax check · listing 5", amount: 10000, tx: H_TX[10]!, block: 84411142, memo: "GET halifax-agent-desk.fly.dev" },
  { id: 31, time: "03 Dec 12:26", agent: 256, host: "verdict-api-celo.vercel.app", what: "second opinion · new seller", amount: 50000, tx: H_TX[11]!, block: 84411441, memo: "POST verdict-api-celo.vercel.app" },
];

export const SAMPLE_LIMIT = 1_000_000;
export const SAMPLE_RAISED_LIMIT = 1_250_000;
/** The meter track spans this much, so the end-stop has room to move when the limit grows. */
export const TRACK_SPAN = 1_250_000;

export const REFUSE_UNVERIFIED = {
  who: "0x9C1C…D29B",
  host: "verdict-api-celo.vercel.app",
  amount: 50000,
  status: 401,
  code: "not_human_backed",
  revert: "NotVerified",
};

export const REFUSE_SELFDEAL = {
  agent: 255,
  payTo: "0x5e1f…0c31",
  sellerAgent: 253,
  amount: 20000,
  status: 403,
  code: "self_dealing",
  revert: "SelfDealing",
};

export const REFUSE_FULL = {
  agent: 258,
  host: "verdict-api-celo.vercel.app",
  amount: 50000,
  status: 403,
  code: "line_full",
  revert: "OverLimit",
};

export const SETTLEMENT = {
  tx: "0x8f2c…a91e",
  block: 84412020,
};

export function sumByAgent(draws: SampleDraw[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const d of draws) out[d.agent] = (out[d.agent] ?? 0) + d.amount;
  return out;
}
