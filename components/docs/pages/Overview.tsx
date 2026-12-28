import Link from "next/link";
import { Rise } from "../../landing/Reveal";
import { BatchFigure } from "../BatchFigure";
import { GROUPS, href } from "../nav";
import { Section } from "../ui";

export function Overview() {
  return (
    <>
      <section id="batch" data-stop="One batch" className="scroll-mt-24 pb-14">
        <Rise now delay={0.25} className="lg:flex lg:h-[clamp(480px,calc(100svh-330px),640px)] lg:flex-col">
          <BatchFigure />
        </Rise>
        <p className="mt-6 max-w-[68ch] text-[17px] leading-[1.55] text-pretty text-muted">
          Orders go in sealed while two leaders take turns. Once the batch closes, they open, one price is found, and every order that fills gets it. Trading
          isn’t open yet.
        </p>
      </section>
      <Section id="next" title="Read on">
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {GROUPS.map((g) => (
            <div key={g.group}>
              <p className="text-[15px] text-muted">{g.group}</p>
              <ul className="mt-2">
                {g.pages
                  .filter((p) => p.slug)
                  .map((p) => (
                    <li key={p.slug} className="border-t border-line">
                      <Link href={href(p.slug)} className="group/read block py-3.5 focus-visible:outline-2 focus-visible:outline-ink">
                        <span className="text-lg font-medium text-text transition-colors group-hover/read:underline group-hover/read:decoration-text/30 group-hover/read:underline-offset-4">
                          {p.title}
                        </span>
                        <span className="mt-0.5 block text-[15px] leading-[1.45] text-muted">{p.lead}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
