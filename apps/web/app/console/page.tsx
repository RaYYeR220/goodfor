import type { Metadata } from "next";
import { Console } from "@/components/app/Console";
import { demoConfigured } from "@/lib/facts";
import s from "@/components/app/app.module.css";

export const metadata: Metadata = {
  title: "Live console — Goodfor",
  description: "Run real agents against the live issuer on Celo mainnet and watch the contract pay, or refuse.",
};

export default function ConsolePage() {
  return (
    <main className="wrap">
      <header className={`${s.pageHead} rv`}>
        <p className="eyebrow">Live console</p>
        <h1 className={s.h1}>Make the contract say yes, and no.</h1>
        <p className="lede">
          Two agents of one verified person share one line on Celo mainnet. Each button runs a real agent against the live issuer and shows what the contract decided. No wallet, keys or funds needed.
        </p>
      </header>
      <Console configured={demoConfigured()} />
    </main>
  );
}
