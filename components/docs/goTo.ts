// The way from a search result to its place. The page glides there, and for a
// moment everything around that place steps back, so the eye lands on it.
import { useEffect } from "react";
import { page, topOf } from "../landing/stops";
import { href } from "./nav";

export type Place = { slug: string; id?: string };

const EASE = "cubic-bezier(0.22,1,0.36,1)";
/** How far back things step. */
const DIM = 0.16;
/** One page out, the next one in. Long enough for the search box to close first. */
const OUT_MS = 320;
const IN_MS = 600;
/** The new page's title shows before the page moves on. */
const PAUSE_MS = 380;
const SPOT_MS = 2400;

/** Where the next docs page should go once it is in place. */
let next: Place | null = null;

const article = () => document.querySelector("article");

/** Glides to a section or question of this page, or to the top. */
function glideTo(id?: string) {
  const el = id ? document.getElementById(id) : null;
  page.to(el ? topOf(el) : 0);
  if (!el) return;
  el.tabIndex = -1;
  el.style.outline = "none";
  el.focus({ preventScroll: true });
  for (let at: Element = el; at !== article() && at.parentElement; at = at.parentElement) {
    for (const other of at.parentElement.children) {
      if (other === at) continue;
      other.animate({ opacity: [1, DIM, DIM, 1], offset: [0, 0.2, 0.6, 1], easing: ["ease-out", "linear", "ease-in-out"] }, { duration: SPOT_MS });
    }
  }
}

/** Goes to a place in the docs. `push` opens another page. */
export function goTo(to: Place, current: string, push: (path: string) => void) {
  if (to.slug === current) {
    history.pushState(null, "", to.id ? `#${to.id}` : location.pathname);
    glideTo(to.id);
    return;
  }
  article()?.animate({ opacity: [1, 0] }, { duration: OUT_MS, easing: "ease-out", fill: "forwards" });
  setTimeout(() => {
    next = to;
    push(href(to.slug));
  }, OUT_MS);
}

/** Finishes the way on the page that was opened. */
export function useArrival(slug: string) {
  useEffect(() => {
    if (next?.slug !== slug) return;
    const { id } = next;
    article()?.animate({ opacity: [0, 1] }, { duration: IN_MS, easing: EASE });
    const t = setTimeout(() => {
      next = null;
      if (!id) return;
      history.replaceState(null, "", `#${id}`);
      glideTo(id);
    }, PAUSE_MS);
    return () => clearTimeout(t);
  }, [slug]);
}
