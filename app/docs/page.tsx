import type { Metadata } from "next";
import { DocShell } from "@/components/docs/DocShell";
import { Overview } from "@/components/docs/pages/Overview";

export const metadata: Metadata = {
  title: "TwoPeek · Docs",
  description: "How a sealed batch across two Solana leaders opens, closes, finds one price and settles.",
};

export default function DocsPage() {
  return (
    <DocShell slug="">
      <Overview />
    </DocShell>
  );
}
