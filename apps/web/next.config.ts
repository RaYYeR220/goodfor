import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@goodfor/issuer", "@goodfor/agent"],
  serverExternalPackages: ["@selfxyz/agent-sdk", "ethers"],
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
