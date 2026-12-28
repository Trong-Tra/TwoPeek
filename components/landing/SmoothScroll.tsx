"use client";

// Eased scrolling whose speed depends on where you are: slow around a section
// in place, quick between two (lib/scroll/pace.ts). The page follows the input
// freely, so it only tends to rest near a section; it never snaps to one.
// Wheel, trackpad, keys and in-page links share it. Touch stays native.
//
// Mark a section's place with data-stop; CSS scroll-margin-top shifts it.
import { MotionConfig, cancelFrame, frame, useReducedMotion } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { chase, glide, pace } from "@/lib/scroll/pace";
import { findStops, limit, page, topOf } from "./stops";

/** Wheel input is stretched a little, since most of it is spent near sections. */
const SPEED = 1.605;
const NOTCH = 100;

function start(): () => void {
  let x = scrollY;
  let v = 0;
  let goal = x;
  let moving = false;
  // Links and the progress bar start gently; the wheel and keys answer at once.
  let gentle = false;
  let last = -1e3; // time of the last input
  let stops: number[] = [];

  const go = (to: number) => {
    goal = Math.min(limit(), Math.max(0, to));
    moving = true;
  };
  const push = (delta: number) => {
    const now = performance.now();
    if (now - last > 400) stops = findStops();
    last = now;
    if (!moving) x = goal = scrollY;
    gentle = false;
    v = 0;
    go(pace(goal, delta, stops, innerHeight));
  };
  const tick = ({ delta }: { delta: number }) => {
    if (!moving) return;
    const dt = Math.min(delta, 50) / 1000;
    if (gentle) ({ x, v } = glide(x, v, goal, dt));
    else x = chase(x, goal, dt);
    if (Math.abs(x - goal) < 0.4 && Math.abs(v) < 8) {
      x = goal;
      v = 0;
      moving = false;
    }
    scrollTo({ top: x, behavior: "instant" });
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    e.preventDefault();
    push(SPEED * e.deltaY * (e.deltaMode === 1 ? NOTCH / 3 : e.deltaMode === 2 ? innerHeight : 1));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable]")) return;
    const screen = innerHeight * 0.9;
    const step: Record<string, number> = { ArrowDown: SPEED * NOTCH, ArrowUp: -SPEED * NOTCH, PageDown: screen, PageUp: -screen };
    let delta = step[e.key];
    if (e.key === " " && !el.closest("button, a, summary")) delta = e.shiftKey ? -screen : screen;
    if (!delta) return;
    e.preventDefault();
    push(delta);
  };
  const onClick = (e: MouseEvent) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const hash = (e.target as Element).closest?.('a[href^="#"]')?.getAttribute("href");
    const to = hash && hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
    if (!to) return;
    e.preventDefault();
    history.pushState(null, "", hash);
    page.to(topOf(to));
  };
  const jump = page.to;
  page.to = (y) => {
    if (!moving) x = scrollY;
    gentle = true;
    go(y);
  };
  // Anything else that moves the page (touch, focus, find in page) wins.
  const onScroll = () => {
    if (Math.abs(scrollY - x) < 3) return;
    x = goal = scrollY;
    v = 0;
    moving = false;
  };

  addEventListener("wheel", onWheel, { passive: false });
  addEventListener("keydown", onKey);
  addEventListener("click", onClick);
  addEventListener("scroll", onScroll, { passive: true });
  frame.update(tick, true);
  return () => {
    page.to = jump;
    cancelFrame(tick);
    removeEventListener("wheel", onWheel);
    removeEventListener("keydown", onKey);
    removeEventListener("click", onClick);
    removeEventListener("scroll", onScroll);
  };
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const still = useReducedMotion() ?? false;
  useEffect(() => (still ? undefined : start()), [still]);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
