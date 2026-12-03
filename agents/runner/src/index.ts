/**
 * Runner: an agent with nothing to steal, doing one real errand for its person.
 *
 *   1. Research on credit: it pays x402 data APIs through Goodfor. Its own wallet holds $0.
 *   2. One paid source from the person's own money: the Agent Vault wallet pays a Buy route,
 *      inside the spending rule the person set in Agent Vault. When the rule says stop, it stops.
 *   3. Delivery: it signs in to the person's account on a regular website through Agent Vault
 *      (mock tokens; it never sees the password) and saves the result there as a draft.
 *
 * Every step is written to results/runner-<time>.json.
 *
 * env: RUNNER_SELF_KEY (the agent's Self Agent ID key), SELF_AGENT_PAY_API_KEY (Agent Vault),
 *      SELF_AGENT_PAY_PROXY_URL, SELF_AGENT_PAY_API_URL, VENICE_API_KEY, RUNNER_TOPIC,
 *      GOODFOR_ISSUER, RUNNER_SITE (devto)
 */
import { chromium, listTokens, payRequest, tokensForUrl, SelfAgentPayError } from "@agentvault/playwright";
import { createGoodfor, CreditRefused } from "@goodfor/agent";
import { mkdirSync, writeFileSync } from "node:fs";

const TOPIC = process.env.RUNNER_TOPIC ?? "hackathon prize pool agents";
const BUY = "https://gateway.usebuy.ai";
const log: Record<string, unknown>[] = [];
const step = (name: string, data: Record<string, unknown>) => {
  const row = { at: new Date().toISOString(), step: name, ...data };
  log.push(row);
  console.log(`· ${name}`, JSON.stringify(data).slice(0, 300));
};

function need(k: string) {
  const v = process.env[k];
  if (!v) throw new Error(`missing ${k}`);
  return v;
}

// ---------------------------------------------------------------- 1. research on credit
async function researchOnCredit() {
  const gf = createGoodfor({ privateKey: need("RUNNER_SELF_KEY") as `0x${string}`, issuer: process.env.GOODFOR_ISSUER });
  const posts: { text: string; url?: string; author?: string }[] = [];
  for (const query of [`${TOPIC} within_time:3d`, `${TOPIC} deadline within_time:7d`]) {
    try {
      const res = await gf.fetch(`${BUY}/v1/social/x/posts/search`, {
        method: "POST",
        body: JSON.stringify({ query, type: "latest" }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const items = ((body.posts ?? body.results ?? body.data ?? []) as Record<string, unknown>[]).slice(0, 12);
      for (const p of items) {
        posts.push({
          text: String(p.text ?? p.content ?? "").slice(0, 400),
          url: (p.url ?? p.link) as string | undefined,
          author: (p.author as Record<string, string> | undefined)?.username ?? (p.username as string | undefined),
        });
      }
      step("x402 on Goodfor credit", { seller: "buy · X posts search", status: res.status, draw: res.goodfor?.draw, line: res.goodfor?.line, posts: items.length });
    } catch (e) {
      if (e instanceof CreditRefused) step("credit refused", { code: e.code, message: e.message });
      else step("research error", { message: (e as Error).message });
    }
  }
  const line = await gf.line().catch(() => null);
  step("agent wallet", { address: gf.address, note: "the agent's own key: signs requests, holds no funds", line });
  return posts;
}

// ---------------------------------------------------------------- 2. the person's own money, inside the Vault rule
async function payFromVault(times: number) {
  const catalog = await listTokens();
  const wallet = catalog.wallets?.[0];
  if (!wallet) {
    step("vault wallet", { available: false, note: catalog.walletNote });
    return [];
  }
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < times; i++) {
    try {
      const r = await payRequest({
        card: wallet.card,
        url: `${BUY}/v1/social/reddit/posts/search`,
        method: "POST",
        body: { query: TOPIC, sort: "new", timeRange: "week" },
        maxAmount: "0.01",
        idempotencyKey: `runner-${Date.now()}-${i}`,
      } as never);
      const p = r as unknown as Record<string, unknown>;
      step("x402 from the Agent Vault wallet", { outcome: p.outcome, txHash: p.txHash, amount: p.amount, token: p.token });
      out.push(p);
    } catch (e) {
      if (e instanceof SelfAgentPayError) {
        step("Agent Vault rule stopped the payment", { code: (e as unknown as { code: string }).code, message: e.message });
        break; // the person's rule is final: no retry, no other wallet
      }
      throw e;
    }
  }
  return out;
}

// ---------------------------------------------------------------- 3. digest
async function digest(posts: { text: string; url?: string; author?: string }[]) {
  const key = process.env.VENICE_API_KEY;
  const lines = posts.map((p) => `- ${p.text.replace(/\s+/g, " ")} ${p.url ?? ""}`).join("\n");
  if (!key || posts.length === 0) return `Sources this week (${posts.length}):\n\n${lines}`;
  const r = await fetch("https://api.venice.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.RUNNER_MODEL ?? "llama-3.3-70b",
      max_tokens: 700,
      temperature: 0.2,
      messages: [
        { role: "system", content: "You write short, factual digests in Markdown. Only use facts from the posts. Keep links." },
        { role: "user", content: `Write a digest of open opportunities about "${TOPIC}" from these posts (newest first). One bullet each: name, prize if stated, deadline if stated, link.\n\n${lines}` },
      ],
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? lines;
}

// ---------------------------------------------------------------- 4. deliver via Agent Vault sign-in
async function deliverToDevTo(title: string, markdown: string) {
  const loginUrl = "https://dev.to/enter";
  const { logins } = await tokensForUrl(loginUrl);
  const login = logins[0];
  if (!login) {
    step("vault login", { site: "dev.to", found: false });
    return;
  }
  step("vault login", { site: "dev.to", tokens: { email: login.tokens.email, password: login.tokens.password }, note: "mock tokens; the proxy types the real values" });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(loginUrl);
    const emailSel = (await page.locator("#user_email").count()) ? "#user_email" : 'input[type="email"]';
    await page.fill(emailSel, (login.tokens.email ?? login.tokens.username)!);
    await page.fill("#user_password", login.tokens.password!);
    const shot = await page.screenshot();
    step("after the password fill", { screenshotRedaction: (shot as unknown as { redaction: string }).redaction, note: "the agent's view goes black once a vault value is on the page" });
    await page.click('input[type="submit"], button[type="submit"]');
    await page.waitForLoadState?.("domcontentloaded");
    const obs = (await page.observe()) as unknown as Record<string, unknown>;
    step("sign-in outcome", { accountControl: obs.accountControl, signInPrompt: obs.signInPrompt, errorText: obs.errorText });
    await page.goto("https://dev.to/new");
    await page.fill("#article-form-title", title);
    await page.fill("#article_body_markdown", markdown);
    const save = page.locator('button:has-text("Save draft")');
    if (await save.count()) {
      await save.first().click();
      step("delivered", { site: "dev.to", as: "draft", title });
    } else {
      step("delivery skipped", { reason: "no Save draft button visible" });
    }
  } finally {
    await browser.close();
  }
}

// ---------------------------------------------------------------- run
const posts = await researchOnCredit();
await payFromVault(Number(process.env.RUNNER_VAULT_PAYMENTS ?? 2));
const md = await digest(posts);
step("digest", { chars: md.length });
if ((process.env.RUNNER_SITE ?? "devto") === "devto") {
  const date = new Date().toISOString().slice(0, 10);
  await deliverToDevTo(`Open calls: ${TOPIC} (${date})`, `${md}\n\n*Collected by an agent that paid for its sources on credit.*`);
}
mkdirSync(new URL("../../../results", import.meta.url), { recursive: true });
const file = new URL(`../../../results/runner-${Date.now()}.json`, import.meta.url);
writeFileSync(file, JSON.stringify({ topic: TOPIC, log }, null, 2) + "\n");
console.log("report:", file.pathname);
