import { SiteHeader } from "@/components/SiteHeader";
import { Block } from "./Block";
import { Forks } from "./Forks";
import { Hero } from "./Hero";
import { Problem } from "./Problem";
import { Seal } from "./Seal";
import { Settle } from "./Settle";
import { SplitIt } from "./SplitIt";

export function Landing() {
  return (
    <main className="relative">
      <SiteHeader />
      <Hero />
      <Problem />
      <SplitIt />
      <Seal />
      <Block />
      <Forks />
      <Settle />
    </main>
  );
}
