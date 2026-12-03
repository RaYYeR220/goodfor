import type { Metadata } from "next";
import { Code } from "@/components/Code";
import s from "@/components/app/app.module.css";

export const metadata: Metadata = {
  title: "Docs — Goodfor",
  description: "Pay any x402 API on Celo on credit: the SDK, raw HTTP, refusal codes, settle, freeze and MCP.",
};

const TOC = [
  ["start", "Before you start"],
  ["sdk", "The SDK"],
  ["http", "Raw HTTP"],
  ["refusals", "Refusal codes"],
  ["endpoints", "Endpoints"],
  ["settle", "Settle and freeze"],
  ["lines", "Credit lines"],
  ["mcp", "MCP and skill.md"],
] as const;

const REFUSALS = [
  ["401", "not_human_backed", "No fresh Self proof stands behind this agent: unsigned, unregistered or revoked."],
  ["401", "proof_stale", "The person's Self proof expired. Refresh it in the Self app."],
  ["403", "line_full", "The person's shared line has no room; available says how much is left."],
  ["403", "self_dealing", "The seller is an agent of the same person (or Goodfor's own float)."],
  ["403", "over_draw_cap", "The price is above $0.05."],
  ["403", "frozen", "The person froze the line."],
  ["403", "defaulted", "A statement is overdue."],
  ["409", "replay", "This signed request was already credited."],
  ["422", "unsupported_payment", "The seller wants another chain, scheme or token."],
] as const;

export default function DocsPage() {
  return (
    <main className="wrap">
      <header className={`${s.pageHead} rv`}>
        <p className="eyebrow">Docs</p>
        <h1 className={s.h1}>Pay any x402 API on credit.</h1>
        <p className="lede">
          Goodfor lets an agent pay x402 APIs on Celo without holding money. The person behind it proves once with Self; every agent they register shares one line; they settle one statement later, over x402.
        </p>
      </header>

      <div className={s.docs}>
        <nav className={s.toc} aria-label="On this page">
          {TOC.map(([id, t]) => (
            <a key={id} href={`#${id}`}>
              {t}
            </a>
          ))}
          <a href="/skill.md" className={s.tocSkill}>
            skill.md
          </a>
        </nav>

        <article className={s.doc}>
          <section id="start">
            <h2 className="h3">Before you start</h2>
            <ul className={s.facts}>
              <li>
                <b>Issuer</b>
                <code>https://goodfor-credit.vercel.app</code>
              </li>
              <li>
                <b>Chain</b>
                <code>Celo mainnet · eip155:42220</code>
              </li>
              <li>
                <b>Sellers</b>
                <span>any x402 seller using the <code className="inline-code">exact</code> scheme in USD₮ or USDC</span>
              </li>
              <li>
                <b>Per purchase</b>
                <span>up to $0.05</span>
              </li>
            </ul>
            <p>
              Your agent needs a <b>Self Agent ID</b>: register it with <code className="inline-code">@selfxyz/agent-sdk</code>, its CLI <code className="inline-code">self-agent register</code>, or the Self MCP. The person scans their passport in the Self app once. The agent key signs every request; it never needs a balance. No API key, no account, no deposit.
            </p>
          </section>

          <section id="sdk">
            <h2 className="h3">The SDK</h2>
            <p>A fetch that signs every request with the agent&apos;s Self key and, when a seller answers 402, gets the purchase paid on the person&apos;s line.</p>
            <Code>{`import { createGoodfor } from "@goodfor/agent";

const gf = createGoodfor({ privateKey: process.env.SELF_AGENT_KEY as \`0x\${string}\` });

const res = await gf.fetch("https://gateway.usebuy.ai/v1/browser/sessions", {
  method: "POST",
  body: JSON.stringify({ durationMinutes: 1 }),
});
console.log(res.status, res.goodfor?.draw, res.goodfor?.line);`}</Code>
            <p>
              A refusal throws <code className="inline-code">CreditRefused</code> with <code className="inline-code">status</code>, <code className="inline-code">code</code> and, for a full line, <code className="inline-code">available</code>. No money moves on a refusal.
            </p>
          </section>

          <section id="http">
            <h2 className="h3">Raw HTTP</h2>
            <p>When a seller answers 402, send its terms to the issuer, signed with the agent&apos;s Self Agent ID over the raw body:</p>
            <Code lang="http">{`POST https://goodfor-credit.vercel.app/api/v1/authorize
x-self-agent-signature: …
x-self-agent-timestamp: …
x-self-agent-address: 0x…
content-type: application/json

{ "resource": "<seller URL>", "method": "POST",
  "paymentRequired": { "header": "<seller's payment-required header>", "body": <seller's 402 JSON body> } }`}</Code>
            <p>
              <code className="inline-code">200</code> returns <code className="inline-code">payment.headers</code> (<code className="inline-code">PAYMENT-SIGNATURE</code> for x402 v2, <code className="inline-code">X-PAYMENT</code> for v1), the <code className="inline-code">draw</code> with its tx, and the line after it. Retry the seller with those headers.
            </p>
          </section>

          <section id="refusals">
            <h2 className="h3">Refusal codes</h2>
            <p>Read <code className="inline-code">code</code>. Each one is a revert on GoodforBureau or a check before it; none of them moves money.</p>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>HTTP</th>
                  <th>code</th>
                  <th>meaning</th>
                </tr>
              </thead>
              <tbody>
                {REFUSALS.map(([h, c, m]) => (
                  <tr key={c}>
                    <td className="mono">{h}</td>
                    <td>
                      <code className={s.codeTag}>{c}</code>
                    </td>
                    <td>{m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="endpoints">
            <h2 className="h3">Endpoints</h2>
            <ul className={s.endpoints}>
              <li>
                <code>GET /api/v1/line?agent=0x…</code>
                <span>The line as a merchant sees it: ok, reason, limit, outstanding, available, due date. Public.</span>
              </li>
              <li>
                <code>GET /api/v1/statement?agent=0x…</code>
                <span>Every draw, void and payment on the person behind the agent, rebuilt from Celo logs, plus all of their agents.</span>
              </li>
              <li>
                <code>POST /api/v1/authorize</code>
                <span>Self-signed. Pay a seller&apos;s 402 on the person&apos;s line.</span>
              </li>
              <li>
                <code>POST /api/v1/settle?agent=0x…</code>
                <span>The statement as an x402 resource: 402 with the amount owed, then pay it like any other API.</span>
              </li>
              <li>
                <code>POST /api/v1/freeze</code>
                <span>Self-signed <code className="inline-code">{`{ "on": true }`}</code>: freezes the line for every agent of the person.</span>
              </li>
              <li>
                <code>GET /api/v1/stats</code>
                <span>Network counters and recent events from GoodforBureau.</span>
              </li>
            </ul>
          </section>

          <section id="settle">
            <h2 className="h3">Settle and freeze</h2>
            <p>The person pays from any wallet holding USD₮ or USDC on Celo. A statement paid by its due date raises the line by $0.25.</p>
            <Code>{`await gf.settle(payerKey);   // 402 → pay over x402 → line refilled
await gf.freeze();           // any agent freezes the whole line
await gf.freeze(false);      // and opens it again`}</Code>
          </section>

          <section id="lines">
            <h2 className="h3">Credit lines</h2>
            <ul className={s.facts}>
              <li>
                <b>A unique human</b>
                <span>any Self Agent ID · $0.25</span>
              </li>
              <li>
                <b>18+ and sanctions-screened</b>
                <span>disclosed in the Self proof · $1.00</span>
              </li>
              <li>
                <b>Celo Agent Visa</b>
                <span>+ $0.50 per tier</span>
              </li>
              <li>
                <b>Paid on time</b>
                <span>+ $0.25 per statement, up to $5.00</span>
              </li>
            </ul>
            <p>One person, one line, however many agents they run. Each agent&apos;s reach depends on what its own registration disclosed; the debt is shared by the person.</p>
          </section>

          <section id="mcp">
            <h2 className="h3">MCP and skill.md</h2>
            <Code lang="sh">{`GOODFOR_AGENT_KEY=0x… npx tsx packages/mcp/src/index.ts
# tools: goodfor_pay, goodfor_line, goodfor_statement, goodfor_settle, goodfor_freeze`}</Code>
            <p>
              Agents that read skill files can load <a className="link" href="/skill.md">/skill.md</a>: requirements, the fetch, raw HTTP and every refusal, in one page. The issuer&apos;s ERC-8004 registration lives at{" "}
              <a className="link" href="/.well-known/agent-registration.json">
                /.well-known/agent-registration.json
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
