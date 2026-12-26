"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EASE } from "./type";

/** A number that counts to each new value. */
export function Count({ to, digits }: { to: number; digits: number }) {
  const still = useReducedMotion() ?? false;
  const [shown, setShown] = useState(to);
  const last = useRef(to);
  useEffect(() => {
    const run = animate(last.current, to, {
      duration: still ? 0 : 0.8,
      ease: EASE,
      onUpdate: (v) => {
        last.current = v;
        setShown(v);
      },
    });
    return () => run.stop();
  }, [to, still]);
  return shown.toFixed(digits);
}
