"use client";

// The page's side of a 3D scene: a canvas, and the few numbers the scene
// follows. The scene itself runs in a worker (`engine.tsx`), so neither setting
// it up nor drawing it can hold up the page. Without WebGL the flat mark shows.
import { useInView, useReducedMotion, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { KeyholeMark } from "../KeyholeMark";
import type { FromEngine, LabelId, SceneName, ToEngine } from "./engine";

type Port = { send: (m: ToEngine, move?: Transferable[]) => void; close: () => void };

/** One worker for all scenes; it goes once the last scene has been gone for a while. */
let worker: Worker | null = null;
let last = 0;
let retire: ReturnType<typeof setTimeout> | undefined;
const heard = new Map<number, (m: FromEngine) => void>();

function fromWorker(id: number, hear: (m: FromEngine) => void): Port {
  clearTimeout(retire);
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<FromEngine>) => heard.get(e.data.id)?.(e.data);
    worker.onerror = () => [...heard].forEach(([i, f]) => f({ type: "failed", id: i }));
  }
  const w = worker;
  heard.set(id, hear);
  return {
    send: (m, move = []) => w.postMessage(m, move),
    close: () => {
      w.postMessage({ type: "close", id } satisfies ToEngine);
      heard.delete(id);
      if (heard.size) return;
      retire = setTimeout(() => {
        worker?.terminate();
        worker = null;
      }, 3000);
    },
  };
}

/** For browsers that can't draw from a worker: the same engine, on the page. */
async function onPage(hear: (m: FromEngine) => void): Promise<Port> {
  const { engine } = await import("./engine");
  const handle = engine(hear);
  let id = 0;
  return {
    send: (m) => {
      id = m.id;
      handle(m);
    },
    close: () => handle({ type: "close", id }),
  };
}

/** Scenes below the fold set up one after another, so no two share a moment. */
let queued = 0;

export type StageProps = {
  scene: SceneName;
  /** What the scene follows, by name. */
  values: Record<string, MotionValue<number>>;
  onLabel?: (id: LabelId, x: number, y: number) => void;
  /** Where the flat mark goes when there is no 3D. */
  flat: string;
};

export function Stage({ scene, values, onLabel, flat }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const port = useRef<Port | null>(null);
  const near = useInView(ref, { margin: "60% 0px", once: true });
  // A sliver at the edge of the window isn't worth a scene's work: it holds still there.
  const active = useInView(ref, { margin: "-10% 0px" });
  const still = useReducedMotion() ?? false;
  const [how, setHow] = useState<"worker" | "page" | "flat">("worker");
  // Below the fold, set up once the page has settled rather than mid-scroll.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 1500 + 1500 * queued++);
    return () => {
      clearTimeout(t);
      queued--;
    };
  }, []);

  const wanted = near || settled;
  const latest = useRef({ active, values, onLabel });
  useEffect(() => {
    latest.current = { active, values, onLabel };
    if (port.current) port.current.send({ type: "active", id: Number(ref.current?.dataset.stage), active });
  }, [active, values, onLabel]);

  useEffect(() => {
    const el = ref.current;
    if (!wanted || !el || how === "flat") return;
    const id = ++last;
    el.dataset.stage = String(id);
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "display:block;width:100%;height:100%";
    el.append(canvas);
    let gone = false;
    let link: Port | null = null;
    const undo: (() => void)[] = [];
    const hear = (m: FromEngine) => {
      if (gone) return;
      if (m.type === "label") latest.current.onLabel?.(m.label, m.x, m.y);
      else setHow(how === "worker" ? "page" : "flat");
    };

    const open = async () => {
      const offscreen = how === "worker" && typeof canvas.transferControlToOffscreen === "function";
      const got = offscreen ? fromWorker(id, hear) : await onPage(hear);
      if (gone) return got.close();
      link = port.current = got;
      const surface = offscreen ? canvas.transferControlToOffscreen() : canvas;
      const { width, height } = el.getBoundingClientRect();
      const now = Object.entries(latest.current.values);
      got.send(
        {
          type: "open",
          id,
          scene,
          canvas: surface,
          size: { width, height },
          dpr: Math.min(devicePixelRatio, 1.5),
          active: latest.current.active,
          still,
          values: Object.fromEntries(now.map(([k, v]) => [k, v.get()])),
        },
        offscreen ? [surface as OffscreenCanvas] : [],
      );
      now.forEach(([name, v]) => undo.push(v.on("change", (value) => got.send({ type: "value", id, name, value }))));
      const watch = new ResizeObserver(([e]) => got.send({ type: "size", id, size: { width: e.contentRect.width, height: e.contentRect.height } }));
      watch.observe(el);
      undo.push(() => watch.disconnect());
      let rest: ReturnType<typeof setTimeout> | undefined;
      const scroll = () => {
        if (!rest) got.send({ type: "scrolling", id, on: true });
        clearTimeout(rest);
        rest = setTimeout(() => {
          rest = undefined;
          got.send({ type: "scrolling", id, on: false });
        }, 200);
      };
      addEventListener("scroll", scroll, { passive: true });
      undo.push(() => {
        clearTimeout(rest);
        removeEventListener("scroll", scroll);
      });
      if (still) return;
      const move = (e: PointerEvent) => got.send({ type: "pointer", id, x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 });
      addEventListener("pointermove", move, { passive: true });
      undo.push(() => removeEventListener("pointermove", move));
    };
    void open().catch(() => !gone && setHow("flat"));

    return () => {
      gone = true;
      undo.forEach((f) => f());
      link?.close();
      port.current = null;
      canvas.remove();
    };
  }, [wanted, how, scene, still]);

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden" aria-hidden>
      {how === "flat" && <KeyholeMark className={`absolute top-[34%] h-[46%] ${flat}`} />}
    </div>
  );
}
