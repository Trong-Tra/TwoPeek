import { Batch } from "./film/Batch";
import { Blood } from "./blood/Blood";
import { Closing } from "./Closing";
import { Contact } from "./Contact";
import { Hero } from "./Hero";
import { Problem } from "./Problem";
import { Questions } from "./Questions";
import { Sandwich } from "./Sandwich";
import { ScrollMeter } from "./ScrollMeter";
import { SmoothScroll } from "./SmoothScroll";
import { Write } from "./Write";

/** 3D at both ends and once in the middle; everything else is flat. */
export function Landing() {
  return (
    <SmoothScroll>
      <main data-look="light" className="relative font-sans">
        <ScrollMeter />
        <Hero />
        <Problem />
        <Batch />
        <Sandwich />
        <Write />
        <Blood />
        <Questions />
        <Contact />
        <Closing />
      </main>
    </SmoothScroll>
  );
}
