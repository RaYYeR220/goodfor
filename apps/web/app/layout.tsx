import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Goodfor — credit for AI agents, backed by a real person",
  description:
    "Agents with a Self Agent ID pay any x402 API on Celo on credit. One person, one line, shared by all of their agents.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
