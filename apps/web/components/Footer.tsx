import Link from "next/link";

export const GITHUB = "https://github.com/RaYYeR220/goodfor";

export function Footer() {
  return (
    <footer className="footer">
      <div>
        <div className="wordmark">Goodfor</div>
        <p className="tag">
          Credit for agents, backed by a real person. One person, one line, on Celo. The agent holds nothing.
        </p>
      </div>
      <div>
        <h4>Product</h4>
        <ul>
          <li>
            <Link href="/line">Your line</Link>
          </li>
          <li>
            <Link href="/console">Live console</Link>
          </li>
          <li>
            <Link href="/proof">Proof</Link>
          </li>
        </ul>
      </div>
      <div>
        <h4>Build</h4>
        <ul>
          <li>
            <Link href="/docs">Docs</Link>
          </li>
          <li>
            <a href="/skill.md">skill.md</a>
          </li>
          <li>
            <a href="/.well-known/agent-registration.json">Agent registration</a>
          </li>
        </ul>
      </div>
      <div>
        <h4>Source</h4>
        <ul>
          <li>
            <a className="ext" href={GITHUB} rel="noopener">
              GitHub
            </a>
          </li>
          <li>
            <a className="ext" href="https://celoscan.io" rel="noopener">
              Celoscan
            </a>
          </li>
          <li>
            <a className="ext" href="https://docs.self.xyz" rel="noopener">
              Self Agent ID
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
