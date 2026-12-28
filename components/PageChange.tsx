"use client";

// The change between pages. Black spreads from where you clicked until it
// fills the window, the next page's name rises on it, the page swaps behind,
// and the black draws back to where it came from. It catches links and the
// browser's back and forward buttons in one place, so no page has to know
// about it. Only transforms move, so it stays smooth while the next page loads.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { DISPLAY } from "./landing/type";

const SPREAD_MS = 620;
const NAME_MS = 520;
/** How long the name stays once the new page is behind it. */
const HOLD_MS = 320;
const LEAVE_MS = 680;
/** Never leave the page covered, even if the next one fails to load. */
const GIVE_UP_MS = 5000;

type Point = { x: number; y: number };
/** Browsers keep their back and forward buttons at the top left. */
const BROWSER_BUTTONS: Point = { x: 40, y: 0 };

/** Moving between two pages of the docs is reading on, not changing place: no cover. */
const within = (from: string, to: string) => from.startsWith("/docs") && to.startsWith("/docs");

/** What the next page is called. */
const nextPage = (path: string, hash: string) => {
  if (path.startsWith("/app")) return "Swap";
  if (path.startsWith("/docs")) return "Docs";
  return hash === "#how" ? "How it works" : "TwoPeek";
};

export function PageChange() {
  const path = usePathname();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const blob = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const shown = useRef(path);
  /** Set while covered: called once the next page is in place. */
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => {
    shown.current = path;
    arrived.current?.();
  }, [path]);

  useEffect(() => {
    let busy = false;
    let covering = false;
    let resent = false;
    const scrolls = new Map<string, number>();
    const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

    async function pass(from: Point, to: string, swap: () => void, waits: () => boolean, restore: () => void) {
      const el = box.current;
      const b = blob.current;
      const n = name.current;
      if (!el || !b || !n) return swap();
      busy = covering = true;
      scrolls.set(shown.current, window.scrollY);
      // Reaches the farthest corner at scale 2, so the circle's layer stays small.
      const r = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y)) / 2 + 4;
      Object.assign(b.style, { left: `${from.x - r}px`, top: `${from.y - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
      n.textContent = to;
      el.style.visibility = "visible";
      try {
        const rise = n.animate({ transform: ["translateY(115%)", "none"] }, { duration: NAME_MS, delay: SPREAD_MS * 0.45, easing: "cubic-bezier(0.22,1,0.36,1)", fill: "both" });
        await b.animate({ transform: ["scale(0)", "scale(2)"] }, { duration: SPREAD_MS, easing: "cubic-bezier(0.6,0,0.2,1)", fill: "both" }).finished;
        covering = false;
        const here = new Promise<void>((done) => {
          arrived.current = done;
          setTimeout(done, GIVE_UP_MS);
        });
        const wait = waits();
        swap();
        if (wait) await here;
        arrived.current = null;
        restore();
        await rise.finished;
        await new Promise((ok) => setTimeout(ok, HOLD_MS));
        n.animate({ transform: ["none", "translateY(-115%)"] }, { duration: LEAVE_MS * 0.6, easing: "cubic-bezier(0.7,0,0.84,0)", fill: "both" });
        await b.animate({ transform: ["scale(2)", "scale(0)"] }, { duration: LEAVE_MS, delay: LEAVE_MS * 0.2, easing: "cubic-bezier(0.6,0,0.2,1)", fill: "both" }).finished;
      } finally {
        el.style.visibility = "hidden";
        busy = covering = false;
      }
    }

    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || still()) return;
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin || a.pathname === location.pathname) return;
      if (within(location.pathname, a.pathname)) return;
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      const { left, top, width, height } = a.getBoundingClientRect();
      // Pressed with the keyboard, a link has no pointer position: use its middle.
      const from = e.detail ? { x: e.clientX, y: e.clientY } : { x: left + width / 2, y: top + height / 2 };
      const to = a.pathname + a.search + a.hash;
      void pass(from, nextPage(a.pathname, a.hash), () => router.push(to), () => true, () => {});
    }

    // The address has already changed here, but the page hasn't: hold the event
    // back from the router until the page is covered, then send it on.
    function onPop(e: PopStateEvent) {
      if (resent || still()) return;
      if (busy) {
        // Pressed again mid-way. While covering, the held event picks up the
        // newest address; after that, the router simply follows.
        if (covering) e.stopImmediatePropagation();
        return;
      }
      if (location.pathname === shown.current || within(shown.current, location.pathname)) return;
      e.stopImmediatePropagation();
      void pass(
        BROWSER_BUTTONS,
        nextPage(location.pathname, ""),
        () => {
          resent = true;
          window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
          resent = false;
        },
        () => location.pathname !== shown.current,
        () => window.scrollTo({ top: scrolls.get(shown.current) ?? 0, behavior: "instant" }),
      );
    }

    window.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop, true);
    };
  }, [router]);

  return (
    <div ref={box} aria-hidden data-page-change className="invisible fixed inset-0 z-[100] overflow-hidden select-none">
      <div ref={blob} className="absolute rounded-full bg-ink will-change-transform" />
      <p className={`absolute inset-0 grid place-items-center text-center text-[clamp(3.5rem,11vw,11rem)] text-white ${DISPLAY}`} style={{ fontFamily: "var(--font-brand)" }}>
        <span className="overflow-hidden px-[0.1em] pb-[0.15em]">
          <span ref={name} className="block will-change-transform" />
        </span>
      </p>
    </div>
  );
}
