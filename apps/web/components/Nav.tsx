"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#sellers", label: "For sellers" },
  { href: "/console", label: "Live console" },
  { href: "/proof", label: "Proof" },
  { href: "/docs", label: "Docs" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav rv" style={{ ["--d" as string]: "0s" }} aria-label="Main">
      <Link className="wordmark" href="/">
        Goodfor
      </Link>
      <div className="navlinks">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </div>
      <Link className="navcta" href="/line" aria-current={path === "/line" ? "page" : undefined}>
        Your line
      </Link>
    </nav>
  );
}
