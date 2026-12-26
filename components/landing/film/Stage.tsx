"use client";

// Mounts a 3D scene only where it is used, and falls back to the flat mark
// when the browser has no WebGL.
import { useInView, useReducedMotion } from "motion/react";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { KeyholeMark } from "../KeyholeMark";

let webgl: boolean | null = null;
const canDraw = () => {
  if (webgl === null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl;
};
/** Scenes below the fold set up one after another, so no two share a moment. */
let queued = 0;
const never = () => () => {};

export function Stage({ flat, children }: { flat: string; children: (s: { active: boolean; still: boolean }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "60% 0px", once: true });
  const active = useInView(ref);
  const still = useReducedMotion() ?? false;
  const gl = useSyncExternalStore(never, canDraw, () => null);
  // Below the fold, set up once the page has settled rather than mid-scroll.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 1500 + 1500 * queued++);
    return () => {
      clearTimeout(t);
      queued--;
    };
  }, []);
  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      {gl && (near || settled) && <Suspense fallback={null}>{children({ active, still })}</Suspense>}
      {gl === false && <KeyholeMark className={`absolute top-[34%] h-[46%] ${flat}`} />}
    </div>
  );
}
