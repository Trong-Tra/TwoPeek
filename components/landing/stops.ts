// Where sections sit in place: every element marked data-stop, shifted by its
// CSS scroll-margin-top.
export const limit = () => document.documentElement.scrollHeight - innerHeight;

export const topOf = (el: Element) => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);

/** Where each marked element sits in place, top to bottom. */
export const marks = () => Array.from(document.querySelectorAll("[data-stop]"), (el) => Math.round(Math.min(limit(), Math.max(0, topOf(el))))).sort((a, b) => a - b);

/** Every place the scroll slows down: the marks, plus the end of anything taller than the window. */
export function findStops(): number[] {
  const max = limit();
  const ends = Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"))
    .filter((el) => el.offsetHeight > innerHeight + 8)
    .map((el) => Math.min(max, Math.round(topOf(el) + el.offsetHeight - innerHeight)));
  return [0, ...marks(), ...ends, max].sort((a, b) => a - b);
}

/** Moves the page. SmoothScroll swaps in its glide while it runs. */
export const page = { to: (y: number) => scrollTo({ top: y }) };
