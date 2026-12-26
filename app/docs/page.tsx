import type { Metadata } from "next";
import { Docs } from "@/components/docs/Docs";

export const metadata: Metadata = {
  title: "TwoPeek · Docs",
  description: "How a sealed batch across two Solana leaders opens, closes, finds one price and settles.",
};

export default function DocsPage() {
  return <Docs />;
}
