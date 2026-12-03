import type { Metadata } from "next";
import { LineLookup } from "@/components/app/LineLookup";
import { issuerConfigured } from "@/lib/facts";
import s from "@/components/app/app.module.css";

export const metadata: Metadata = {
  title: "Your line — Goodfor",
  description: "Look up any agent: the person behind it, their shared line, and every draw rebuilt from Celo.",
};

export default async function LinePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = (await searchParams).agent;
  const agent = typeof q === "string" ? q : "";
  return (
    <main className="wrap">
      <header className={`${s.pageHead} rv`}>
        <p className="eyebrow">Your line</p>
        <h1 className={s.h1}>One person, every agent, one statement.</h1>
        <p className="lede">Enter any agent&apos;s address. You get the person behind it, every agent they registered, the line they share and each purchase, rebuilt from Celo.</p>
      </header>
      <LineLookup configured={issuerConfigured()} initial={agent} />
    </main>
  );
}
