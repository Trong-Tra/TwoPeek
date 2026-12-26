// The moment an order is sealed: your ball leaves the button and drops
// into the batch. Plain Web Animations, so React doesn't render per frame.

import { palette } from "@/lib/palette";

export type Point = { x: number; y: number };
export const FLIGHT_MS = 620;

export function fly(from: Point, to: Point) {
  const outer = document.createElement("div");
  const ball = document.createElement("div");
  outer.setAttribute("aria-hidden", "true");
  outer.style.cssText = `position:fixed;left:0;top:0;z-index:50;pointer-events:none;will-change:transform`;
  ball.style.cssText = `width:25px;height:25px;margin:-12.5px;box-sizing:border-box;border:3px solid #fff;border-radius:99px;background:${palette.you};will-change:transform`;
  outer.append(ball);
  document.body.append(outer);
  // Sideways at a steady pace; up first, then down: a thrown ball.
  outer.animate([{ transform: `translateX(${from.x}px)` }, { transform: `translateX(${to.x}px)` }], { duration: FLIGHT_MS, easing: "cubic-bezier(0.35,0,0.65,1)", fill: "both" });
  const top = Math.min(from.y, to.y) - 90;
  ball.animate(
    [
      { transform: `translateY(${from.y}px) scale(0.4)`, easing: "cubic-bezier(0.2,0.7,0.5,1)" },
      { transform: `translateY(${top}px) scale(1.25)`, offset: 0.45, easing: "cubic-bezier(0.5,0,0.8,0.4)" },
      { transform: `translateY(${to.y}px) scale(1)` },
    ],
    { duration: FLIGHT_MS, fill: "both" },
  ).onfinish = () => outer.remove();
}
