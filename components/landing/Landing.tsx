import { SiteHeader } from "@/components/SiteHeader";
import { Hero } from "./Hero";

export function Landing() {
  return (
    <main className="relative">
      <SiteHeader />
      <Hero />
      <div id="problem" />
    </main>
  );
}
