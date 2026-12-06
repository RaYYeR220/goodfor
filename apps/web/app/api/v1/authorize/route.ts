import { authorize } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, json, toIssuerRequest } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

/** An agent got HTTP 402 from a seller and asks Goodfor to pay it on the person's credit line. */
export async function POST(req: Request) {
  const r = await authorize(issuer(), await toIssuerRequest(req));
  return json(r, r.status);
}

export const OPTIONS = CORS_PREFLIGHT;
