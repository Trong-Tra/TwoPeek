import type { Metadata } from "next";
import { TradeApp } from "@/components/app/TradeApp";

export const metadata: Metadata = { title: "TwoPeek · Swap" };

export default function AppPage() {
  return <TradeApp />;
}
