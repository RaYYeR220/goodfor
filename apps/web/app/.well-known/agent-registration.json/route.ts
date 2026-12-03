export const runtime = "nodejs";

/** ERC-8004 registration file for the Goodfor issuer agent. */
export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const ids = (process.env.GOODFOR_8004_IDS ?? "").split(",").filter(Boolean);
  const body = {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: "Goodfor",
    description:
      "Credit for AI agents, backed by a real person. Agents with a Self Agent ID pay any x402 API on Celo on credit; the person settles one statement over x402. One person, one line, shared by all of their agents.",
    image: `${origin}/icon.png`,
    services: [
      { name: "web", endpoint: origin },
      { name: "x402-credit", endpoint: `${origin}/api/v1/authorize`, version: "2" },
      { name: "x402-settle", endpoint: `${origin}/api/v1/settle`, version: "2" },
      { name: "agent-skill", endpoint: `${origin}/skill.md` },
    ],
    x402Support: true,
    active: true,
    registrations: ids.map((id) => ({
      agentId: Number(id.split(":").pop()),
      agentRegistry: id.includes(":") ? id.split(":").slice(0, 3).join(":") : "eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432",
    })),
    supportedTrust: ["reputation"],
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
  });
}
