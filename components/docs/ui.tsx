// The parts every docs page is made of: a section with its text on the left
// and the thing it talks about on the right, a table, and a plain link.
import type { ReactNode } from "react";
import { Rise, Words } from "../landing/Reveal";
import { NUMBER } from "../landing/type";
import { CopyLink } from "./Copy";

const BODY = "max-w-[62ch] space-y-4 text-[17px] leading-[1.55] text-pretty text-muted [&_strong]:font-medium [&_strong]:text-text";
export const LINK = "font-medium text-text underline decoration-text/30 underline-offset-4 transition-[text-decoration-color] duration-300 hover:decoration-text";

/** One section: the text on the left, what it talks about on the right. */
export function Section({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} data-stop={title} className="group scroll-mt-24 border-t border-line pb-12 pt-14 lg:pt-16">
      <div className={aside ? "grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] xl:gap-14" : ""}>
        <div>
          <h2 className={`mb-5 text-balance ${NUMBER}`}>
            <Words text={title} />
            <CopyLink id={id} />
          </h2>
          <div className={aside ? BODY : BODY.replace("max-w-[62ch] ", "max-w-[72ch] ")}>{children}</div>
        </div>
        {aside && <Rise className="min-w-0">{aside}</Rise>}
      </div>
    </section>
  );
}

export function Table({ head, rows, label }: { head: string[]; rows: ReactNode[][]; label: string }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full text-left text-[15px] sm:min-w-[30rem] sm:text-[17px]">
        <thead>
          <tr className="text-[15px] text-muted">
            {head.map((h, i) => (
              <th key={i} scope="col" className="pb-3 pr-4 font-normal last:pr-0 sm:pr-6">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="py-3.5 pr-4 font-medium sm:pr-6">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="py-3.5 pr-4 leading-[1.45] text-muted tabular-nums last:pr-0 sm:pr-6">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A link off the site. */
export function Out({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${LINK} ${className}`}>
      {children}
    </a>
  );
}

/** A small source line under a figure or table. */
export function Source({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[15px] leading-[1.45] text-pretty text-muted">{children}</p>;
}
