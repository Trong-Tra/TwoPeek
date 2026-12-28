// The frame of every docs page: pages on the left, the page's title and
// sections in the middle, and the next and previous pages at its foot.
import Link from "next/link";
import type { ReactNode } from "react";
import { Words } from "../landing/Reveal";
import { ScrollMeter } from "../landing/ScrollMeter";
import { SmoothScroll } from "../landing/SmoothScroll";
import { GUTTER, H2 } from "../landing/type";
import { around, href, pageOf, type DocPage } from "./nav";
import { Sidebar } from "./Sidebar";

function Step({ page, dir }: { page?: DocPage; dir: "prev" | "next" }) {
  if (!page) return <span />;
  const next = dir === "next";
  return (
    <Link
      href={href(page.slug)}
      className={`group/step flex flex-col gap-1 rounded-[28px] bg-mist px-6 py-5 transition-colors duration-300 hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink ${next ? "items-end text-right" : ""}`}
    >
      <span className="text-[15px] text-muted">{next ? "Next" : "Previous"}</span>
      <span className="flex items-center gap-2 text-xl font-medium tracking-[-0.02em]">
        {!next && <Arrow left />}
        {page.title}
        {next && <Arrow />}
      </span>
    </Link>
  );
}

function Arrow({ left }: { left?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`size-5 transition-transform duration-300 ${left ? "rotate-180 group-hover/step:-translate-x-1" : "group-hover/step:translate-x-1"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

export function DocShell({ slug, children, wide }: { slug: string; children: ReactNode; wide?: ReactNode }) {
  const page = pageOf(slug);
  const { prev, next } = around(slug);
  return (
    <SmoothScroll>
      <main data-look="light" className={`relative font-sans ${GUTTER}`}>
        {/* On a phone it would sit on the text. */}
        <div className="max-sm:hidden">
          <ScrollMeter />
        </div>
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 gap-x-12 lg:grid-cols-[13rem_minmax(0,1fr)] xl:gap-x-16">
          <div>
            <Sidebar current={slug} />
          </div>
          <article className="min-w-0 pb-16">
            {/* The site header floats over the top right. With room beside it, the title stands level with it; if not, below it. */}
            <header data-stop={page.title} className="pb-10 pt-10 lg:pt-24 min-[87.5rem]:pt-6">
              <h1 className={`max-w-[18ch] min-[87.5rem]:max-w-[calc(100%-20.5rem)] ${H2}`}>
                <Words text={page.title} now />
              </h1>
              <p className="mt-5 max-w-[60ch] text-[17px] leading-[1.5] text-pretty text-muted sm:text-xl sm:leading-[1.45]">{page.lead}</p>
            </header>
            {wide}
            {children}
            <nav aria-label="More docs" className="mt-8 grid grid-cols-1 gap-3 border-t border-line pt-10 sm:grid-cols-2">
              <Step page={prev} dir="prev" />
              <Step page={next} dir="next" />
            </nav>
          </article>
        </div>
      </main>
    </SmoothScroll>
  );
}
