import Link from "next/link";
import type { CSSProperties } from "react";
import { LinePanel } from "@/components/hero/LinePanel";
import { Flow } from "@/components/landing/Flow";
import { RegistryField } from "@/components/landing/RegistryField";
import { BuilderTabs } from "@/components/landing/BuilderTabs";
import { Code } from "@/components/Code";
import { GITHUB } from "@/components/Footer";
import { attackResults, demoConfigured, deployment, reconcileResults, TEST_SUITES } from "@/lib/facts";
import { addrUrl, short, txUrl } from "@/lib/format";
import s from "@/components/landing/landing.module.css";

const d = (v: string) => ({ "--d": v }) as CSSProperties;

const SELLER_CODE = `
// your x402 route on Celo, exactly as it is today
import { encodePaymentRequiredHeader } from "@x402/core/http";

export async function GET(req: Request) {
  const paid = req.headers.get("payment-signature");
  if (!paid) {
    return new Response("{}", {
      status: 402,
      headers: {
        "PAYMENT-REQUIRED": encodePaymentRequiredHeader({
          x402Version: 2,
          resource: { url: req.url, description: "One report" },
          accepts: [{
            scheme: "exact",
            network: "eip155:42220",   // Celo
            asset: USDT,               // USD₮ or USDC
            amount: "10000",           // $0.01
            payTo: MY_WALLET,
            maxTimeoutSeconds: 120,
          }],
        }),
      },
    });
  }
  // verify + settle with the facilitator as you already do
  return Response.json(await report());
}`;

const STANDING_CODE = `
// optional: who stands behind this agent, before you serve it
const line = await fetch(
  \`https://goodfor-credit.vercel.app/api/v1/line?agent=\${agent}\`,
).then((r) => r.json());
// { ok, reason, agentId, limit, outstanding, available, dueAt }

// or read it from the contract, no Goodfor server involved
const s = await client.readContract({
  address: GOODFOR_BUREAU,
  abi: bureauAbi,
  functionName: "standing",
  args: [agent],
});
if (!s.ok) return new Response("not human-backed", { status: 403 });`;

const SDK_CODE = `
import { createGoodfor } from "@goodfor/agent";

const gf = createGoodfor({ privateKey: process.env.SELF_AGENT_KEY as \`0x\${string}\` });

// any x402 API: if it answers 402, Goodfor pays it on the person's line
const res = await gf.fetch("https://gateway.usebuy.ai/v1/browser/sessions", {
  method: "POST",
  body: JSON.stringify({ durationMinutes: 1 }),
});
res.goodfor?.draw;   // { id, tx, amount, seller, memo }
await gf.line();     // { limit, outstanding, available, dueAt }
await gf.freeze();   // any agent of the person freezes the whole line`;

const HTTP_CODE = `
POST https://goodfor-credit.vercel.app/api/v1/authorize
x-self-agent-signature: …    // Self Agent ID signature over the raw body
x-self-agent-timestamp: …
x-self-agent-address: 0x…
content-type: application/json

{ "resource": "<seller URL>", "method": "POST",
  "paymentRequired": { "header": "<seller's payment-required header>" } }

// 200 → payment.headers: retry the seller with PAYMENT-SIGNATURE
// 401 / 403 / 409 / 422 → { code, message }: no money moved`;

const MCP_CODE = `
# any agent runtime that speaks MCP
GOODFOR_AGENT_KEY=0x… npx tsx packages/mcp/src/index.ts

# tools
goodfor_pay         pay an x402 URL on the person's line
goodfor_line        limit, outstanding, available, due date
goodfor_statement   every draw, void and payment, from Celo logs
goodfor_settle      pay the statement over x402
goodfor_freeze      freeze the line for every agent of the person`;

const SKILL_CODE = `
# drop the skill file into any agent that reads skills
curl -s https://goodfor-credit.vercel.app/skill.md

# it covers: requirements (a Self Agent ID, nothing else),
# the fetch, raw HTTP, every refusal code, settle and freeze`;

const LADDER = [
  { who: "A unique human", how: "any Self Agent ID", from: 0, to: 250_000, add: "$0.25" },
  { who: "18+ and sanctions-screened", how: "disclosed in the Self proof", from: 250_000, to: 1_000_000, add: "$1.00" },
  { who: "Celo Agent Visa", how: "per tier", from: 1_000_000, to: 1_500_000, add: "+ $0.50" },
  { who: "Paid on time", how: "per statement", from: 1_500_000, to: 1_750_000, add: "+ $0.25" },
];

export default function Home() {
  const dep = deployment();
  const attacks = attackResults();
  const rec = reconcileResults();
  const pct = (u: number) => `${(u / 5_000_000) * 100}%`;

  return (
    <main>
      {/* hero */}
      <div className="wrap">
        <section className={s.hero}>
          <div className={s.claim}>
            <h1 className={`${s.h1} rv`} style={d(".05s")}>
              Your agent is good for it.
            </h1>
            <p className={`${s.sub} rv`} style={d(".15s")}>
              Prove once with your passport in Self. Every agent you run can pay any x402 API on Celo on credit, from one line per person, and you settle one statement later.
            </p>
            <div className={`${s.ctas} rv`} style={d(".22s")}>
              <Link className="btn primary" href="/console">
                Run the live demo <span aria-hidden="true">→</span>
              </Link>
              <a className="btn ghost" href="#how">
                How the line works
              </a>
            </div>
            <p className={`${s.proofLine} rv`} style={d(".3s")}>
              <b>228</b> human-backed agents on Celo belong to <b>107</b> people → <b>107</b> lines, not 228 · agent wallet <b>$0.00</b>
            </p>
          </div>
          <div className={`${s.object} rv`} style={d(".18s")}>
            <LinePanel probe={demoConfigured()} />
          </div>
        </section>
      </div>

      {/* how */}
      <section id="how" className={s.section}>
        <div className="wrap">
          <div className={`${s.head} reveal`}>
            <p className="eyebrow">How a purchase works</p>
            <h2 className="h2">Ask, decide, pay. The deciding happens on Celo.</h2>
            <p className="lede">
              The seller sees an ordinary x402 payment. Everything Goodfor adds sits between the 402 and the retry, and the step that says yes or no is a contract, not a server promise.
            </p>
          </div>
          <div className="reveal">
            <Flow />
          </div>
          <ol className={`${s.verbs} reveal`}>
            <li>
              <span className={s.vn}>01</span>
              <h3 className="h3">Ask</h3>
              <p>The agent calls any x402 API, signing with its Self Agent ID key. The seller answers 402 with its price, at most $0.05.</p>
            </li>
            <li>
              <span className={s.vn}>02</span>
              <h3 className="h3">Decide</h3>
              <p>The issuer checks that a real, unique person stands behind the signature. GoodforBureau on Celo records the draw on that person&apos;s line, or reverts.</p>
            </li>
            <li>
              <span className={s.vn}>03</span>
              <h3 className="h3">Pay</h3>
              <p>Goodfor&apos;s float signs an EIP-3009 transfer for exactly the price. The agent retries, Celo&apos;s facilitator settles, the seller serves.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* one person one line */}
      <section className={s.section}>
        <div className="wrap">
          <div className={`${s.headSplit} reveal`}>
            <div>
              <p className="eyebrow">One person, one line</p>
              <h2 className="h2">Credit follows the person, not the wallet.</h2>
            </div>
            <p className="lede">
              Agents already outnumber the people behind them. In the public Self registry, 228 agents with a human proof belong to 107 people; two of them run ten agents each. Lend per wallet and you open 228 lines. Goodfor opens 107, each shared by all of that person&apos;s agents.
            </p>
          </div>
          <div className="reveal">
            <RegistryField />
          </div>
        </div>
      </section>

      {/* nothing to steal */}
      <section className={s.section}>
        <div className="wrap">
          <div className={`${s.head} reveal`}>
            <p className="eyebrow">Nothing to steal</p>
            <h2 className="h2">The agent holds a key, and nothing else.</h2>
            <p className="lede">An agent that buys things today carries a balance any leaked key or bad instruction can empty. On Goodfor the balance stays at zero and the exposure is capped by the line.</p>
          </div>
          <div className={`${s.versus} reveal`}>
            <article className={s.vsCard}>
              <header>
                <span className={s.vsWho}>An agent on Goodfor</span>
                <span className={s.vsBig}>$0.00</span>
                <span className={s.vsSub}>
                  wallet · <span className="mono">USD₮ $0.00 · CELO $0.00</span>
                </span>
              </header>
              <dl>
                <div>
                  <dt>Holds</dt>
                  <dd>a signing key only</dd>
                </div>
                <div>
                  <dt>Passwords</dt>
                  <dd>held by Agent Vault, filled at sign-in</dd>
                </div>
                <div>
                  <dt>Card</dt>
                  <dd>none: the float pays the seller</dd>
                </div>
                <div>
                  <dt>Personal data</dt>
                  <dd>a Self ZK proof: unique, 18+, sanctions-clear</dd>
                </div>
                <div className={s.vsLine}>
                  <dt>A leaked key loses</dt>
                  <dd>at most the room left on the line, and any agent of the person freezes it in one call</dd>
                </div>
                <div>
                  <dt>Five agents, one person</dt>
                  <dd>one line</dd>
                </div>
                <div>
                  <dt>Who authorized a purchase</dt>
                  <dd>the agent&apos;s signed request, bound on-chain to the draw</dd>
                </div>
              </dl>
            </article>
            <article className={`${s.vsCard} ${s.vsOld}`}>
              <header>
                <span className={s.vsWho}>A prepaid x402 agent</span>
                <span className={`${s.vsBig} ${s.vsBigOld}`}>a balance</span>
                <span className={s.vsSub}>a hot wallet someone topped up</span>
              </header>
              <dl>
                <div>
                  <dt>Holds</dt>
                  <dd>a hot wallet with a balance</dd>
                </div>
                <div>
                  <dt>Passwords</dt>
                  <dd>wherever its operator put them</dd>
                </div>
                <div>
                  <dt>Card</dt>
                  <dd>the wallet is the card</dd>
                </div>
                <div>
                  <dt>Personal data</dt>
                  <dd>none, and no person to stand behind it</dd>
                </div>
                <div>
                  <dt>A leaked key loses</dt>
                  <dd>the whole balance</dd>
                </div>
                <div>
                  <dt>Five agents, one person</dt>
                  <dd>five balances, five limits</dd>
                </div>
                <div>
                  <dt>Who authorized a purchase</dt>
                  <dd>no record beyond the transfer</dd>
                </div>
              </dl>
            </article>
          </div>
        </div>
      </section>

      {/* ladder */}
      <section className={s.section}>
        <div className={`wrap ${s.ladderGrid}`}>
          <div className="reveal">
            <p className="eyebrow">What you proved is what you can spend</p>
            <h2 className="h2">The line grows with what you disclose and how you pay.</h2>
            <p className="lede" style={{ marginTop: 22 }}>
              Each agent&apos;s reach depends on what its registration disclosed; the debt is shared by the person. Every purchase is capped at $0.05.
            </p>
          </div>
          <div className={`${s.ladder} reveal`}>
            <div className={s.lScale} aria-hidden="true">
              <span style={{ left: 0 }}>$0</span>
              <span style={{ left: pct(1_000_000) }}>$1</span>
              <span style={{ left: pct(2_000_000) }}>$2</span>
              <span style={{ left: pct(3_000_000) }}>$3</span>
              <span style={{ left: pct(4_000_000) }}>$4</span>
              <span style={{ left: pct(5_000_000) }}>$5</span>
            </div>
            {LADDER.map((r) => (
              <div className={s.lRow} key={r.who}>
                <div className={s.lText}>
                  <b>{r.who}</b>
                  <span>{r.how}</span>
                </div>
                <div className={s.lTrack}>
                  <span className={s.lPrev} style={{ left: 0, width: pct(r.from) }} />
                  <span className={s.lStep} style={{ left: pct(r.from), width: pct(r.to - r.from) }} />
                  <span className={s.lAmt} style={{ left: pct(r.to) }}>
                    {r.add}
                  </span>
                </div>
              </div>
            ))}
            <div className={`${s.lRow} ${s.lMax}`}>
              <div className={s.lText}>
                <b>Ceiling</b>
                <span>per person, however many agents</span>
              </div>
              <div className={s.lTrack}>
                <span className={s.lCeil} style={{ left: 0, width: "100%" }} />
                <span className={`${s.lAmt} ${s.lAmtEnd}`}>$5.00 max</span>
              </div>
            </div>
            <p className={s.lNote}>
              Per purchase <b className="num">$0.05</b> · these are the contract&apos;s constants, not a policy page
            </p>
          </div>
        </div>
      </section>

      {/* sellers */}
      <section id="sellers" className={s.section}>
        <div className="wrap">
          <div className={`${s.headSplit} reveal`}>
            <div>
              <p className="eyebrow">For sellers</p>
              <h2 className="h2">Change nothing.</h2>
            </div>
            <p className="lede">
              Goodfor pays you an ordinary x402 payment in USD₮ or USDC on Celo, settled by Celo&apos;s facilitator, the moment your 402 is answered. Keep your route as it is. If you want to know who stands behind an agent, ask the line.
            </p>
          </div>
          <div className={`${s.codePair} reveal`}>
            <div>
              <p className={s.codeLab}>Your x402 route, unchanged</p>
              <Code>{SELLER_CODE}</Code>
            </div>
            <div>
              <p className={s.codeLab}>Optional: check the line first</p>
              <Code>{STANDING_CODE}</Code>
              <ul className={s.sellerFacts}>
                <li>Paid from Goodfor&apos;s float, not by the agent, so a refused draw never reaches you.</li>
                <li>Sellers that are agents of the buyer&apos;s own person are refused on-chain.</li>
                <li>The memo on every draw names the route that was bought.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* builders */}
      <section className={s.section}>
        <div className={`wrap ${s.builders}`}>
          <div className="reveal">
            <p className="eyebrow">For agent builders</p>
            <h2 className="h2">One fetch. No balance to fund.</h2>
            <p className="lede" style={{ marginTop: 22 }}>
              Your agent needs a Self Agent ID and nothing else: no API key, no account, no deposit. When a seller answers 402, the fetch asks Goodfor, retries with the payment and hands you the draw.
            </p>
            <div className={s.builderLinks}>
              <Link className="btn ghost small" href="/docs">
                Read the docs
              </Link>
              <a className="btn ghost small" href="/skill.md">
                skill.md
              </a>
            </div>
          </div>
          <div className="reveal">
            <BuilderTabs
              tabs={[
                { id: "sdk", label: "SDK", body: <Code>{SDK_CODE}</Code> },
                { id: "http", label: "Raw HTTP", body: <Code lang="http">{HTTP_CODE}</Code> },
                { id: "mcp", label: "MCP", body: <Code lang="sh">{MCP_CODE}</Code> },
                { id: "skill", label: "skill.md", body: <Code lang="sh">{SKILL_CODE}</Code> },
              ]}
            />
          </div>
        </div>
      </section>

      {/* proof */}
      <section className={s.section}>
        <div className="wrap">
          <div className={`${s.headSplit} reveal`}>
            <div>
              <p className="eyebrow">Proof</p>
              <h2 className="h2">Check it from a public RPC.</h2>
            </div>
            <p className="lede">
              Every draw, void and settlement is an event on GoodforBureau. The statement is rebuilt from those logs, and every float payment has to match a recorded draw.
            </p>
          </div>
          <div className={`${s.proofStrip} reveal`}>
            {TEST_SUITES.map((t) => (
              <div key={t.what} className={s.pCell}>
                <span className={s.pNum}>{t.n}</span>
                <span className={s.pLab}>{t.what}</span>
              </div>
            ))}
          </div>
          <div className={`${s.proofRow} reveal`}>
            <dl className={s.addrs}>
              <div>
                <dt>GoodforBureau</dt>
                <dd>
                  {dep.bureau ? (
                    <a className="link mono" href={addrUrl(dep.bureau)} target="_blank" rel="noopener">
                      {short(dep.bureau)}
                    </a>
                  ) : (
                    <span className="faint">deploying to Celo mainnet</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Float</dt>
                <dd>
                  {dep.float ? (
                    <a className="link mono" href={addrUrl(dep.float)} target="_blank" rel="noopener">
                      {short(dep.float)}
                    </a>
                  ) : (
                    <span className="faint">published with the contract</span>
                  )}
                </dd>
              </div>
              {dep.bureauTx && (
                <div>
                  <dt>Deploy tx</dt>
                  <dd>
                    <a className="link mono" href={txUrl(dep.bureauTx)} target="_blank" rel="noopener">
                      {short(dep.bureauTx, 8, 6)}
                    </a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Self registry</dt>
                <dd>
                  <a className="link mono" href={addrUrl("0xaC3DF9ABf80d0F5c020C06B04Cced27763355944")} target="_blank" rel="noopener">
                    0xaC3D…5944
                  </a>
                </dd>
              </div>
              {attacks && (
                <div>
                  <dt>Attack scoreboard</dt>
                  <dd>
                    <span className="num">
                      {attacks.refusedAsExpected}/{attacks.attacks}
                    </span>{" "}
                    refused as expected · control purchase {attacks.control.ok ? "went through" : "failed"}
                  </dd>
                </div>
              )}
              {rec && (
                <div>
                  <dt>Reconcile</dt>
                  <dd>
                    <span className="num">{rec.verdict}</span> · {rec.draws} draws · {rec.floatPaymentsWithoutADraw} float payments without a draw
                  </dd>
                </div>
              )}
            </dl>
            <div className={s.verify}>
              <p className={s.codeLab}>Verify it yourself</p>
              <Code lang="sh">{`pnpm --filter @goodfor/scripts verify:onchain\npnpm test:fork`}</Code>
              <Link href="/proof" className={s.more}>
                Open the proof page <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* close */}
      <section className={s.close}>
        <div className={`wrap ${s.closeIn} reveal`}>
          <h2 className="h2">Watch the contract say no.</h2>
          <div className={s.ctas}>
            <Link className="btn primary" href="/console">
              Open the live console <span aria-hidden="true">→</span>
            </Link>
            <Link className="btn ghost" href="/line">
              Look up a line
            </Link>
            <a className="btn ghost ext" href={GITHUB} rel="noopener">
              GitHub
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
