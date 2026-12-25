import { Backdrop } from "@/components/Backdrop";
import { SiteHeader } from "@/components/SiteHeader";
import { Block } from "./Block";
import { Footer } from "./Footer";
import { Forks } from "./Forks";
import { Hero } from "./Hero";
import { Problem } from "./Problem";
import { Seal } from "./Seal";
import { Settle } from "./Settle";
import { Stack } from "./Stack";
import { SplitIt } from "./SplitIt";
import { UnderTheHood } from "./UnderTheHood";

export function Landing() {
  return (
    <main className="relative isolate">
      <Backdrop />
      <SiteHeader />
      <Hero />
      <Problem />
      <SplitIt />
      <Seal />
      <Block />
      <Forks />
      <Settle />
      <UnderTheHood />
      <Stack />
      <Footer />
    </main>
  );
}
