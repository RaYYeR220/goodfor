/** Amounts on Goodfor are 6-decimal integers (USD₮ / USDC units): "50000" = $0.05. */
export const UNIT = 1_000_000;

function toNum(units: string | number | bigint | undefined | null): number {
  if (units === undefined || units === null || units === "") return 0;
  return Number(units);
}

/** $0.0500 style: four decimals, the way a line reads at sub-cent prices. */
export function usd4(units: string | number | bigint | undefined | null): string {
  return "$" + (toNum(units) / UNIT).toFixed(4);
}

/** $0.05 when exact to the cent, otherwise $0.0036. */
export function usd(units: string | number | bigint | undefined | null): string {
  const n = toNum(units);
  const cents = n / 10_000;
  if (Number.isInteger(cents)) return "$" + (n / UNIT).toFixed(2);
  return "$" + (n / UNIT).toFixed(4);
}

export function short(addr?: string | null, head = 6, tail = 4): string {
  if (!addr) return "—";
  if (addr.length <= head + tail + 1) return addr;
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}

export const EXPLORER = "https://celoscan.io";
export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addrUrl = (addr: string) => `${EXPLORER}/address/${addr}`;

export function isFullHash(h?: string | null): h is string {
  return Boolean(h && /^0x[0-9a-fA-F]{64}$/.test(h));
}

export function isAddress(a?: string | null): a is string {
  return Boolean(a && /^0x[0-9a-fA-F]{40}$/.test(a));
}

export function dateShort(unixSeconds?: number | null): string {
  if (!unixSeconds) return "—";
  const d = new Date(unixSeconds * 1000);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "POST gateway.usebuy.ai/v1/browser/sessions" → "gateway.usebuy.ai" */
export function hostFromMemo(memo?: string | null): string | null {
  if (!memo) return null;
  const part = memo.split(" ").pop() ?? "";
  const host = part.split("/")[0];
  return host && host.includes(".") ? host : null;
}

export function fmtInt(n: number | string | undefined | null): string {
  if (n === undefined || n === null || n === "") return "—";
  return Number(n).toLocaleString("en-US");
}
