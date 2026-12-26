// Where sections sit in place: every element marked data-stop, shifted by its
// CSS scroll-margin-top.
export const limit = () => document.documentElement.scrollHeight - innerHeight;

export const topOf = (el: Element) => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);

export type Mark = { y: number; name: string };

/** Where each marked element sits in place, top to bottom, and what to call it: the value of data-stop, or its headline. */
export const marks = (): Mark[] =>
  Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"), (el) => ({
    y: Math.round(Math.min(limit(), Math.max(0, topOf(el)))),
    // React writes a bare data-stop as "true".
    name: (el.dataset.stop !== "true" && el.dataset.stop) || el.querySelector("h1, h2")?.textContent?.trim() || "",
  })).sort((a, b) => a.y - b.y);

/** Every place the scroll slows down: the marks, plus the end of anything taller than the window. */
export function findStops(): number[] {
  const max = limit();
  const ends = Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"))
    .filter((el) => el.offsetHeight > innerHeight + 8)
    .map((el) => Math.min(max, Math.round(topOf(el) + el.offsetHeight - innerHeight)));
  return [0, ...marks().map((m) => m.y), ...ends, max].sort((a, b) => a - b);
}

/** Moves the page. SmoothScroll swaps in its glide while it runs. */
export const page = { to: (y: number) => scrollTo({ top: y }) };
