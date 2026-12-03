/**
 * Sample replay for the landing panel. Everything here is illustrative: agent ids, short addresses,
 * hashes, blocks and times are placeholders and are always shown under a "sample replay" label.
 * Hosts are real x402 sellers; amounts are illustrative 6-decimal units, not their live prices.
 */

export interface SampleAgent {
  id: number;
  job: string;
  address: string;
}

export const SAMPLE_AGENTS: SampleAgent[] = [
  { id: 901, job: "errand runner", address: "0x3b7e…91a4" },
  { id: 902, job: "researcher", address: "0x5e1f…0c31" },
  { id: 904, job: "scout", address: "0x41d9…c07b" },
  { id: 905, job: "travel desk", address: "0xe6a5…2d38" },
  { id: 907, job: "watcher", address: "0x07f3…b6c2" },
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
  { id: 1, time: "02 Dec 09:14", agent: 901, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "sample", block: 0, memo: BUY },
  { id: 2, time: "02 Dec 09:15", agent: 901, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "sample", block: 0, memo: BUY },
  { id: 3, time: "02 Dec 09:16", agent: 901, host: "gateway.usebuy.ai", what: "browser session · 1 min", amount: 50000, tx: "sample", block: 0, memo: BUY },
  { id: 4, time: "02 Dec 10:02", agent: 904, host: "gateway.usebuy.ai", what: "X posts search “celo x402”", amount: 3600, tx: "sample", block: 0, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 5, time: "02 Dec 10:03", agent: 904, host: "gateway.usebuy.ai", what: "X posts search “agent vault”", amount: 3600, tx: "sample", block: 0, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 6, time: "02 Dec 11:40", agent: 902, host: "gateway.usebuy.ai", what: "Reddit search · thread 1", amount: 10000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/social/reddit/posts/search" },
  { id: 7, time: "02 Dec 11:41", agent: 902, host: "gateway.usebuy.ai", what: "Reddit search · thread 2", amount: 10000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/social/reddit/posts/search" },
  { id: 8, time: "02 Dec 13:27", agent: 905, host: "gateway.usebuy.ai", what: "flights search · WAW → LIS", amount: 50000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/travel/flights/search" },
  { id: 9, time: "02 Dec 13:29", agent: 905, host: "gateway.usebuy.ai", what: "flights search · LIS → WAW", amount: 50000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/travel/flights/search" },
  { id: 10, time: "02 Dec 15:05", agent: 907, host: "gateway.usebuy.ai", what: "Celo RPC batch · 12 calls", amount: 4000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 11, time: "02 Dec 15:35", agent: 907, host: "gateway.usebuy.ai", what: "Celo RPC batch", amount: 4000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 12, time: "02 Dec 16:12", agent: 904, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "sample", block: 0, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 13, time: "03 Dec 08:48", agent: 905, host: "gateway.usebuy.ai", what: "LinkedIn job search", amount: 40000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/travel/flights/search" },
  { id: 14, time: "03 Dec 09:02", agent: 902, host: "gateway.usebuy.ai", what: "Reddit search · thread 3", amount: 10000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/social/reddit/posts/search" },
  { id: 15, time: "03 Dec 09:03", agent: 902, host: "gateway.usebuy.ai", what: "Reddit search · thread 4", amount: 10000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/social/reddit/posts/search" },
  { id: 16, time: "03 Dec 09:40", agent: 907, host: "gateway.usebuy.ai", what: "Celo RPC batch", amount: 4000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/chainstack/celo" },
  { id: 17, time: "03 Dec 10:11", agent: 904, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "sample", block: 0, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 18, time: "03 Dec 10:12", agent: 904, host: "gateway.usebuy.ai", what: "X posts search", amount: 3600, tx: "sample", block: 0, memo: "GET gateway.usebuy.ai/v1/social/x/posts/search" },
  { id: 19, time: "03 Dec 11:20", agent: 905, host: "gateway.usebuy.ai", what: "flights search · WAW → BCN", amount: 50000, tx: "sample", block: 0, memo: "POST gateway.usebuy.ai/v1/travel/flights/search" },
];

const H_TX = [
  "sample", "sample", "sample", "sample", "sample", 
  "sample", "sample", "sample", "sample", "sample", 
  "sample", "sample", 
];

/** Today's replay: agent #901 rents a browser by the minute, #902 and #905 buy one item each. */
export const TODAY: SampleDraw[] = [
  ...Array.from({ length: 10 }, (_, i) => ({
    id: 20 + i,
    time: `03 Dec 12:${String(4 + i).padStart(2, "0")}`,
    agent: 901,
    host: "gateway.usebuy.ai",
    what: `browser session · minute ${i + 1}`,
    amount: 50000,
    tx: H_TX[i]!,
    block: 0 + i * 60,
    memo: BUY,
  })),
  { id: 30, time: "03 Dec 12:21", agent: 902, host: "gateway.usebuy.ai", what: "Reddit search · thread 5", amount: 10000, tx: H_TX[10]!, block: 0, memo: "POST gateway.usebuy.ai/v1/social/reddit/posts/search" },
  { id: 31, time: "03 Dec 12:26", agent: 905, host: "gateway.usebuy.ai", what: "flights search · BCN → WAW", amount: 50000, tx: H_TX[11]!, block: 0, memo: "POST gateway.usebuy.ai/v1/travel/flights/search" },
];

export const SAMPLE_LIMIT = 1_000_000;
export const SAMPLE_RAISED_LIMIT = 1_250_000;
/** The meter track spans this much, so the end-stop has room to move when the limit grows. */
export const TRACK_SPAN = 1_250_000;

export const REFUSE_UNVERIFIED = {
  who: "0x9C1C…D29B",
  host: "gateway.usebuy.ai",
  amount: 50000,
  status: 401,
  code: "not_human_backed",
  revert: "NotVerified",
};

export const REFUSE_SELFDEAL = {
  agent: 904,
  payTo: "sample", 
  sellerAgent: 902,
  amount: 20000,
  status: 403,
  code: "self_dealing",
  revert: "SelfDealing",
};

export const REFUSE_FULL = {
  agent: 907,
  host: "gateway.usebuy.ai",
  amount: 50000,
  status: 403,
  code: "line_full",
  revert: "OverLimit",
};

export const SETTLEMENT = {
  tx: "sample",
  block: 0,
};

export function sumByAgent(draws: SampleDraw[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const d of draws) out[d.agent] = (out[d.agent] ?? 0) + d.amount;
  return out;
}
