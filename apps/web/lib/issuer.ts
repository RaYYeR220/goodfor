import "server-only";
import { configFromEnv, type IssuerConfig } from "@goodfor/issuer";

let cfg: IssuerConfig | null = null;

export function issuer(): IssuerConfig {
  if (!cfg) cfg = configFromEnv(process.env);
  return cfg;
}

export function isConfigured(): boolean {
  return Boolean(process.env.GOODFOR_BUREAU && process.env.GOODFOR_FLOAT_PK && process.env.GOODFOR_OPERATOR_PK);
}
