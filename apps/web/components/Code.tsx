import type { ReactNode } from "react";

const KEYWORDS = new Set([
  "import", "from", "export", "const", "let", "await", "async", "function", "return", "new", "if", "else", "type",
  "interface", "true", "false", "null", "undefined", "default", "case", "switch", "throw",
]);

/** A tiny, quiet highlighter: comments, strings and keywords in three steps of the warm ink ramp. */
export function highlight(src: string, lang: "ts" | "sh" | "http" | "json" = "ts"): ReactNode[] {
  const out: ReactNode[] = [];
  const re =
    lang === "sh"
      ? /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'[^']*')|(\b[A-Za-z_][\w:-]*\b)/g
      : /((?<![:\w])\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b[A-Za-z_$][\w$]*\b)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index));
    if (m[1]) out.push(<span key={i++} className="c">{m[1]}</span>);
    else if (m[2]) out.push(<span key={i++} className="s">{m[2]}</span>);
    else if (m[3]) {
      const w = m[3];
      if (lang === "ts" && KEYWORDS.has(w)) out.push(<span key={i++} className="k">{w}</span>);
      else if (lang === "sh" && /^(pnpm|npx|curl|node|forge)$/.test(w)) out.push(<span key={i++} className="k">{w}</span>);
      else if (lang === "http" && /^(GET|POST|HTTP)$/.test(w)) out.push(<span key={i++} className="k">{w}</span>);
      else out.push(w);
    }
    last = re.lastIndex;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}

export function Code({ children, lang = "ts", label, className }: { children: string; lang?: "ts" | "sh" | "http" | "json"; label?: string; className?: string }) {
  return (
    <pre className={`code ${className ?? ""}`} aria-label={label}>
      <code>{highlight(children.replace(/^\n/, "").replace(/\s+$/, ""), lang)}</code>
    </pre>
  );
}
