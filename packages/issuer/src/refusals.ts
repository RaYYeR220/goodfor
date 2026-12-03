import { BaseError, ContractFunctionRevertedError } from "viem";

export interface Refusal {
  status: number;
  code: string;
  message: string;
  available?: string;
}

const REASONS: Record<number, [string, string]> = {
  1: ["not_human_backed", "no fresh Self proof stands behind this agent"],
  2: ["proof_stale", "the agent's Self proof has expired; refresh it in the Self app"],
};

/** Map a bureau revert to the answer an agent gets. */
export function refusalFrom(err: unknown): Refusal | null {
  if (!(err instanceof BaseError)) return null;
  const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
  if (!(revert instanceof ContractFunctionRevertedError)) return null;
  const name = revert.data?.errorName;
  const args = (revert.data?.args ?? []) as readonly unknown[];
  switch (name) {
    case "NotVerified": {
      const [code, message] = REASONS[Number(args[0])] ?? REASONS[1]!;
      return { status: 401, code, message };
    }
    case "OverLimit":
      return {
        status: 403,
        code: "line_full",
        message: "this person's credit line is full; every agent of theirs shares it",
        available: String(args[0] ?? "0"),
      };
    case "OverDrawCap":
      return { status: 403, code: "over_draw_cap", message: "the price is above the per-purchase cap" };
    case "SelfDealing":
      return {
        status: 403,
        code: "self_dealing",
        message: "the seller belongs to the same person as the buyer; credit can't pay yourself",
      };
    case "LineFrozen":
      return { status: 403, code: "frozen", message: "this person froze their line" };
    case "LineDefaulted":
      return { status: 403, code: "defaulted", message: "this person has an overdue statement" };
    case "RefUsed":
      return { status: 409, code: "replay", message: "this signed request was already credited" };
    case "UnknownAsset":
      return { status: 422, code: "unsupported_payment", message: "Goodfor pays in USD₮ or USDC only" };
    case "MemoTooLong":
      return { status: 422, code: "bad_request", message: "resource description too long" };
    default:
      return { status: 403, code: "refused", message: name ?? "refused by the bureau" };
  }
}
