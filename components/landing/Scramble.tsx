"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const HEX = "0123456789abcdef";
const MS = 650;

/** Hex text that churns, then settles left to right, whenever it changes. */
export function Scramble({ text, row }: { text: string; row: number }) {
  const still = useReducedMotion() ?? false;
  const [shown, setShown] = useState(text);
  const from = useRef(text);
  useEffect(() => {
    if (still || from.current === text) return;
    from.current = text;
    const start = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      const done = Math.floor(((now - start) / MS) * text.length);
      let out = text.slice(0, Math.max(0, done));
      while (out.length < text.length) out += HEX[(Math.random() * 16) | 0];
      setShown(out);
      if (done < text.length) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [text, still]);
  const line = still ? text : shown;
  const rows = [];
  for (let i = 0; i < line.length; i += row) rows.push(<span key={i} className="block">{line.slice(i, i + row)}</span>);
  return rows;
}
