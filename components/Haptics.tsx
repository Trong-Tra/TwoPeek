"use client";

// Every control on the site answers a finger with a light tick: buttons, links,
// questions that open, and sliders as they move. One listener for all pages, so
// new controls get it by themselves. Option bars tick on their own while the
// pill slides (`useSlide.ts`), and so does the progress bar.
import { useEffect } from "react";
import { tick } from "@/lib/haptics";

const CONTROLS = "button, a[href], summary, [role=radio], [role=switch], [role=tab]";
/** A slider dragged fast would run its ticks into one long buzz. */
const APART_MS = 70;

export function Haptics() {
  useEffect(() => {
    let finger = false;
    let last = 0;
    const down = (e: PointerEvent) => {
      finger = e.pointerType === "touch";
    };
    const click = (e: MouseEvent) => {
      // A key press or a script also makes clicks; those have no finger to answer.
      if (finger && e.detail && e.target instanceof Element && e.target.closest(CONTROLS)) tick();
    };
    const input = (e: Event) => {
      if (!finger || !(e.target instanceof HTMLInputElement) || e.target.type !== "range") return;
      if (e.timeStamp - last < APART_MS) return;
      last = e.timeStamp;
      tick();
    };
    addEventListener("pointerdown", down, { capture: true, passive: true });
    addEventListener("click", click);
    addEventListener("input", input);
    return () => {
      removeEventListener("pointerdown", down, true);
      removeEventListener("click", click);
      removeEventListener("input", input);
    };
  }, []);
  return null;
}
