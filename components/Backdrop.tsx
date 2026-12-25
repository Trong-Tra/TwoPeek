"use client";

// The page's ambient light: soft pools in the leader colours drifting slowly,
// a faint grid, and film grain, so the page is never flat black. Pools shift
// a little with scroll, so each section sits in slightly different light.
// Gradients only (no blur filters); animation is transform/opacity; still
// under reduced motion.
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

function Pool({ className, color, drift, y }: { className: string; color: string; drift: string; y: MotionValue<string> }) {
  return (
    <motion.div style={{ y }} className={`absolute ${className}`}>
      <div className={`h-full w-full rounded-full ${drift}`} style={{ background: `radial-gradient(closest-side, ${color}, transparent)` }} />
    </motion.div>
  );
}

export function Backdrop() {
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll();
  const p = useSpring(scrollYProgress, { stiffness: 60, damping: 30 });
  const y1 = useTransform(p, [0, 1], ["0vh", "40vh"]);
  const y2 = useTransform(p, [0, 1], ["10vh", "-35vh"]);
  const y3 = useTransform(p, [0, 1], ["0vh", "-20vh"]);
  // Warm price light grows toward the settle section near the end of the page.
  const warm = useTransform(p, [0.5, 0.75, 1], [0, 1, 0.4]);
  const drift = reduced ? "" : "backdrop-drift";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      {/* Base: a lifted navy at the top falling to the page colour. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,#0d1424_0%,transparent_60%)]" />
      <Pool y={y1} className="-left-[15vw] top-[-20vh] h-[85vh] w-[70vw]" color="rgba(79,141,255,0.2)" drift={`${drift} [animation-duration:38s]`} />
      <Pool y={y2} className="-right-[20vw] top-[30vh] h-[90vh] w-[75vw]" color="rgba(31,209,189,0.14)" drift={`${drift} [animation-duration:46s] [animation-direction:reverse]`} />
      <motion.div style={{ opacity: warm, y: y3 }} className="absolute left-[25vw] top-[55vh] h-[70vh] w-[60vw]">
        <div className={`h-full w-full rounded-full ${drift} [animation-duration:52s]`} style={{ background: "radial-gradient(closest-side, rgba(246,243,234,0.06), transparent)" }} />
      </motion.div>
      {/* Faint grid, fading out from the middle. */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: "linear-gradient(to right, #1b2232 1px, transparent 1px), linear-gradient(to bottom, #1b2232 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(70% 60% at 50% 40%, black, transparent)",
          WebkitMaskImage: "radial-gradient(70% 60% at 50% 40%, black, transparent)",
        }}
      />
      {/* Grain keeps the gradients from banding and gives the dark some texture. */}
      <div className="absolute inset-0 opacity-[0.06] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}
