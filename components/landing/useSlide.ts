"use client";

// Slide a finger along a row of options: hold the bar, or move sideways, and
// the pill follows the finger, choosing each option it reaches. A tap still
// taps, and a swipe up or down that starts on the bar still scrolls the page.
import { useEffect, useRef, useState } from "react";
import { tick } from "@/lib/haptics";

/** How long a still finger takes to pick the pill up. */
const HOLD_MS = 160;
/** How far a finger strays before it means something. */
const SLOP = 6;
/** The bar's padding, `p-1`. */
const PAD = 4;

export function useSlide(count: number, chosen: number, choose: (i: number) => void) {
  const bar = useRef<HTMLDivElement>(null);
  /** Where the held pill is, counted in options from the left; null when let go. */
  const [held, setHeld] = useState<number | null>(null);
  const latest = useRef({ count, chosen, choose });
  useEffect(() => {
    latest.current = { count, chosen, choose };
  });

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    let finger: { id: number; x: number; y: number } | null = null;
    let sliding = false;
    let slid = false;
    let last = -1;
    let byTouch = false;
    let hold = 0;

    const follow = (x: number) => {
      const { count: n, choose: pick } = latest.current;
      const r = el.getBoundingClientRect();
      const at = Math.max(0, Math.min(n - 1, ((x - r.left - PAD) / (r.width - 2 * PAD)) * n - 0.5));
      setHeld(at);
      const i = Math.round(at);
      if (i === last) return;
      pick((last = i));
      if (byTouch) tick();
    };
    const start = (x: number) => {
      if (!finger) return;
      clearTimeout(hold);
      sliding = slid = true;
      last = latest.current.chosen;
      // The pill is in your hand.
      if (byTouch) tick();
      // Keeps the moves coming when the pointer leaves the bar.
      el.setPointerCapture(finger.id);
      follow(x);
    };
    const end = () => {
      clearTimeout(hold);
      finger = null;
      sliding = false;
      setHeld(null);
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button) return;
      slid = false;
      byTouch = e.pointerType === "touch";
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
      const x = e.clientX;
      if (e.pointerType !== "mouse") hold = window.setTimeout(() => start(x), HOLD_MS);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== finger?.id) return;
      if (sliding) return follow(e.clientX);
      const dx = Math.abs(e.clientX - finger.x);
      const dy = Math.abs(e.clientY - finger.y);
      if (dx > SLOP && dx > dy) start(e.clientX);
      else if (dy > SLOP) end();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === finger?.id) end();
    };
    // While the pill is held, the page stays put.
    const touch = (e: TouchEvent) => {
      if (sliding && e.cancelable) e.preventDefault();
    };
    // The slide has already chosen; the click that follows it must not choose again.
    const click = (e: MouseEvent) => {
      if (!slid || !e.detail) return;
      slid = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const menu = (e: Event) => {
      if (sliding) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("touchmove", touch, { passive: false });
    el.addEventListener("click", click, true);
    el.addEventListener("contextmenu", menu);
    return () => {
      clearTimeout(hold);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("touchmove", touch);
      el.removeEventListener("click", click, true);
      el.removeEventListener("contextmenu", menu);
    };
  }, []);

  return { bar, held };
}
