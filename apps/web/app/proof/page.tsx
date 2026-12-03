import type { Metadata } from "next";
import { ProofLive } from "@/components/app/ProofLive";
import { Code } from "@/components/Code";
import { GITHUB } from "@/components/Footer";
import { attackResults, deployment, issuerConfigured, reconcileResults, TEST_SUITES } from "@/lib/facts";
import { addrUrl, short, txUrl } from "@/lib/format";
import s from "@/components/app/app.module.css";

export const metadata: Metadata = {
  title: "Proof — Goodfor",
  description: "Live counters from GoodforBureau on Celo, the contract and float addresses, test suites and how to verify it yourself.",
};

const CONSTANTS = [
  ["Self Agent registry", "0xaC3DF9ABf80d0F5c020C06B04Cced27763355944"],
  ["Celo Agent Visa", "0xCa97f7586CF9De62B8ca516d7Ee25f6AEae5e109"],
  ["USD₮ on Celo", "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e"],
  ["USDC on Celo", "0xcebA9300f2b948710d2653dD7B07f33A8B32118C"],
] as const;

export default function ProofPage() {
  const dep = deployment();
  const attacks = attackResults();
  const rec = reconcileResults();
  return (
    <main className="wrap">
      <header className={`${s.pageHead} rv`}>
        <p className="eyebrow">Proof</p>
        <h1 className={s.h1}>Don&apos;t take our word for it.</h1>
        <p className="lede">Every number on this page is read from GoodforBureau&apos;s events on Celo mainnet or produced by a script in the repository you can run yourself.</p>
      </header>

      <section className={s.pBlock}>
        <div className={s.blockHead}>
          <h2 className={s.blockT}>On Celo, right now</h2>
          <span className={s.blockS}>from GET /api/v1/stats · refreshed every 20s</span>
        </div>
        <ProofLive configured={issuerConfigured()} />
      </section>

      <section className={s.pBlock}>
        <div className={s.blockHead}>
          <h2 className={s.blockT}>Contracts and wallets</h2>
          <span className={s.blockS}>Celo mainnet · chain 42220</span>
        </div>
        <dl className={s.addrList}>
          <div>
            <dt>GoodforBureau</dt>
            <dd>
              {dep.bureau ? (
                <a className="link mono" href={addrUrl(dep.bureau)} target="_blank" rel="noopener">
                  {dep.bureau}
                </a>
              ) : (
                <span className="faint">being deployed to Celo mainnet; the address lands here with its deploy tx</span>
              )}
              {dep.bureauTx && (
                <>
                  {" "}
                  <a className="link mono faint" href={txUrl(dep.bureauTx)} target="_blank" rel="noopener">
                    deploy tx {short(dep.bureauTx, 6, 4)}
                  </a>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Float</dt>
            <dd>
              {dep.float ? (
                <a className="link mono" href={addrUrl(dep.float)} target="_blank" rel="noopener">
                  {dep.float}
                </a>
              ) : (
                <span className="faint">published with the contract</span>
              )}
            </dd>
          </div>
          {CONSTANTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                <a className="link mono" href={addrUrl(v)} target="_blank" rel="noopener">
                  {v}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={s.pBlock}>
        <div className={s.blockHead}>
          <h2 className={s.blockT}>Tests in the repository</h2>
          <span className={s.blockS}>run them from a clean checkout</span>
        </div>
        <div className={s.suites}>
          {TEST_SUITES.map((t) => (
            <div key={t.what} className={s.suite}>
              <span className={s.sNum}>{t.n}</span>
              <span className={s.sWhat}>{t.what}</span>
              <code className={s.sCmd}>{t.cmd}</code>
            </div>
          ))}
        </div>
      </section>

      {(attacks || rec) && (
        <section className={s.pBlock}>
          <div className={s.blockHead}>
            <h2 className={s.blockT}>Against the live deployment</h2>
            <span className={s.blockS}>results files from the repository</span>
          </div>
          <div className={s.results2}>
            {attacks && (
              <div className={s.scoreCard}>
                <div className={s.scoreTop}>
                  <span className={s.scoreNum}>
                    {attacks.refusedAsExpected}/{attacks.attacks}
                  </span>
                  <span>attacks refused with the expected code · control purchase {attacks.control.ok ? "went through" : "did not go through"}</span>
                </div>
                <ul className={s.attackList}>
                  {attacks.rows.map((r) => (
                    <li key={r.id}>
                      <span className="mono">{r.id}</span>
                      <span>{r.attack}</span>
                      <span className="mono">{r.got}</span>
                      <span className={r.pass ? s.passMark : s.failMark}>{r.pass ? "refused ✓" : "check"}</span>
                    </li>
                  ))}
                </ul>
                <p className={s.small}>run {new Date(attacks.at).toUTCString().slice(5, 22)} UTC · pnpm --filter @goodfor/scripts attacks</p>
              </div>
            )}
            {rec && (
              <div className={s.scoreCard}>
                <div className={s.scoreTop}>
                  <span className={s.scoreNum}>{rec.verdict}</span>
                  <span>every float payment matched against a recorded draw · as of block {Number(rec.asOfBlock).toLocaleString("en-US")}</span>
                </div>
                <dl className={s.addrList}>
                  <div>
                    <dt>draws</dt>
                    <dd className="mono">{rec.draws}</dd>
                  </div>
                  <div>
                    <dt>collected by sellers</dt>
                    <dd className="mono">{rec.drawsCollectedBySeller}</dd>
                  </div>
                  <div>
                    <dt>voided</dt>
                    <dd className="mono">{rec.drawsVoided}</dd>
                  </div>
                  <div>
                    <dt>float payments without a draw</dt>
                    <dd className="mono">{rec.floatPaymentsWithoutADraw}</dd>
                  </div>
                  <div>
                    <dt>settlements confirmed by the token</dt>
                    <dd className="mono">
                      {rec.settlementsConfirmedByToken}/{rec.settlements}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </section>
      )}

      <section className={s.pBlock}>
        <div className={s.blockHead}>
          <h2 className={s.blockT}>Verify it yourself</h2>
          <span className={s.blockS}>
            from{" "}
            <a className="link" href={GITHUB} rel="noopener">
              the repository
            </a>
          </span>
        </div>
        <div className={s.verifyGrid}>
          <div>
            <p className={s.colP}>Reconcile the live deployment from a public RPC: every draw, every float payment, every settlement.</p>
            <Code lang="sh">{`pnpm install\npnpm --filter @goodfor/scripts verify:onchain`}</Code>
          </div>
          <div>
            <p className={s.colP}>Run the bureau against the real Self registry, Agent Visa and tokens on a Celo mainnet fork.</p>
            <Code lang="sh">{`pnpm test:fork\npnpm --filter @goodfor/issuer test:fork`}</Code>
          </div>
        </div>
      </section>
    </main>
  );
}
