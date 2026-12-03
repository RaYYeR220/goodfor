import { freezeLine } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, json, toIssuerRequest } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Any agent of a person freezes (or unfreezes) the whole line. Signed with its Self key. */
export async function POST(req: Request) {
  const r = await freezeLine(issuer(), await toIssuerRequest(req));
  return json(r, r.status);
}

export const OPTIONS = CORS_PREFLIGHT;
