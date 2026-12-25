import { SiteHeader } from "@/components/SiteHeader";
import { Hero } from "./Hero";
import { Problem } from "./Problem";
import { SplitIt } from "./SplitIt";

export function Landing() {
  return (
    <main className="relative">
      <SiteHeader />
      <Hero />
      <Problem />
      <SplitIt />
    </main>
  );
}
