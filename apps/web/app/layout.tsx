import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { body, display, mono } from "./fonts";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Reveal } from "@/components/Reveal";
import "./globals.css";

export const metadata: Metadata = {
  title: "Goodfor — your agent is good for it",
  description:
    "Credit for agents, backed by a real person. Prove once with your passport in Self; every agent you run pays any x402 API on Celo on credit, from one line per person.",
  metadataBase: new URL(process.env.GOODFOR_PUBLIC_URL ?? "https://goodfor-credit.vercel.app"),
};

export const viewport: Viewport = {
  themeColor: "#17120d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <div className="pool" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <div className="shell">
          <div className="wrap">
            <Nav />
          </div>
          {children}
          <div className="wrap">
            <Footer />
          </div>
        </div>
        <Reveal />
      </body>
    </html>
  );
}
