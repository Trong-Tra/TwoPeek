"use client";

// A click lands like an order: a thin ring spreads from the pointer while a few
// tiny orders drift out, blue to the left and aqua to the right. Plain elements
// that live for half a second, so it costs nothing between clicks and React
// never renders.
import { useEffect } from "react";
import { palette } from "@/lib/palette";

const MS = 560;
const RING = 36;
const BALL = 5;
/** Where each ball goes: degrees from the right, and how far. Uneven, so it feels loose. */
const BALLS: readonly [number, number][] = [
  [-38, 25],
  [12, 29],
  [58, 23],
  [128, 27],
  [176, 24],
  [222, 29],
];
const SOFT = "cubic-bezier(0.22,1,0.36,1)";

function dot(size: number, look: string) {
  const el = document.createElement("div");
  el.style.cssText = `position:absolute;box-sizing:border-box;left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;border-radius:50%;${look}`;
  return el;
}

function mark(x: number, y: number) {
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.dataset.clickMark = "";
  // Above everything, header and page change included, and never in the way of a click.
  box.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:120;pointer-events:none`;
  // The middle grey shows on white, grey and black alike.
  const ring = dot(RING, `border:2px solid color-mix(in srgb,${palette.muted},${palette.steel})`);
  box.append(ring);
  const spread = ring.animate(
    [
      { transform: "scale(0.15)", easing: SOFT },
      { transform: "scale(1)" },
    ],
    { duration: MS, fill: "both" },
  );
  // The ring keeps its strength while it grows, then lets go.
  ring.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: MS, fill: "both" });
  for (const [deg, far] of BALLS) {
    const a = (deg * Math.PI) / 180;
    const to = `translate(${Math.cos(a) * far}px,${Math.sin(a) * far}px)`;
    const ball = dot(BALL, `background:${Math.cos(a) < 0 ? palette.leaderA : palette.leaderB}`);
    box.append(ball);
    ball.animate([{ transform: "scale(0.4)", easing: SOFT }, { transform: to, offset: 0.7, easing: "ease-in" }, { transform: `${to} scale(0)` }], { duration: MS, fill: "both" });
  }
  document.body.append(box);
  spread.onfinish = spread.oncancel = () => box.remove();
}

export function ClickMark() {
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    // Fingers have no cursor, and slide along switches; this is for the mouse.
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button === 0 && !still.matches) mark(e.clientX, e.clientY);
    };
    window.addEventListener("pointerdown", down, { capture: true, passive: true });
    return () => window.removeEventListener("pointerdown", down, true);
  }, []);
  return null;
}
