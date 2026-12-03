import { readActivity } from "@goodfor/issuer";
import { issuer } from "@/lib/issuer";
import { CORS_PREFLIGHT, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  return json(await readActivity(issuer()));
}

export const OPTIONS = CORS_PREFLIGHT;
