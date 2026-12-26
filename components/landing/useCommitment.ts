"use client";

import { useEffect, useState } from "react";

const toHex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
export const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export type Commitment = { salt: string; hash: string };

/** SHA-256 of an order and a salt, both made in this browser. The program's exact encoding comes later. */
export function useCommitment(order: string): Commitment | null {
  const [v, setV] = useState<Commitment | null>(null);
  useEffect(() => {
    let on = true;
    const salt = newSalt();
    // Only on https or localhost; elsewhere the page simply shows no hash.
    void crypto.subtle?.digest("SHA-256", new TextEncoder().encode(`${order}|${salt}`)).then((h) => on && setV({ salt, hash: toHex(h) }));
    return () => {
      on = false;
    };
  }, [order]);
  return v;
}
