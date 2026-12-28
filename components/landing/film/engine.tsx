// Runs the 3D scenes and knows nothing of the page: messages in, messages out.
// Normally it lives in a worker (`worker.ts`); the page can also run it itself.
import type { ReactNode } from "react";
import { Story } from "./BatchScene";
import { Door } from "./HeroScene";
import { openStudio, type Canvas3D, type Size, type Studio } from "./Studio";
import { STORY, YOU } from "./story";
import { darkness } from "./timeline";

export type SceneName = "door" | "closing" | "batch";
export type LabelId = "a" | "b";

export type ToEngine =
  | { type: "open"; id: number; scene: SceneName; canvas: Canvas3D; size: Size; dpr: number; active: boolean; still: boolean; values: Record<string, number> }
  | { type: "size"; id: number; size: Size }
  | { type: "active"; id: number; active: boolean }
  | { type: "scrolling"; id: number; on: boolean }
  | { type: "value"; id: number; name: string; value: number }
  | { type: "pointer"; id: number; x: number; y: number }
  | { type: "close"; id: number };
export type FromEngine = { type: "label"; id: number; label: LabelId; x: number; y: number } | { type: "failed"; id: number };

type Running = { studio: Studio; values: Record<string, number>; pointer: { x: number; y: number } };

export function engine(post: (m: FromEngine) => void) {
  const running = new Map<number, Running>();
  return (m: ToEngine) => {
    if (m.type === "open") {
      const { id, still } = m;
      const values = { ...m.values };
      const pointer = { x: 0, y: 0 };
      const value = (name: string) => ({ get: () => values[name] ?? 0 });
      const p = value("p");
      const scenes: Record<SceneName, () => ReactNode> = {
        door: () => <Door p={p} still={still} pointer={pointer} />,
        closing: () => <Door p={p} still={still} pointer={pointer} closing={{ shut: value("shut"), through: value("through") }} />,
        batch: () => <Story p={p} still={still} scenario={STORY} youId={YOU} place={(label, x, y) => post({ type: "label", id, label, x, y })} />,
      };
      const studio = openStudio({
        canvas: m.canvas,
        size: m.size,
        dpr: m.dpr,
        active: m.active,
        dark: m.scene === "batch" ? () => darkness(p.get()) : undefined,
        scene: scenes[m.scene](),
        onFail: () => post({ type: "failed", id }),
      });
      running.set(id, { studio, values, pointer });
      return;
    }
    const r = running.get(m.id);
    if (!r) return;
    if (m.type === "size") r.studio.resize(m.size);
    else if (m.type === "active") r.studio.setActive(m.active);
    else if (m.type === "scrolling") r.studio.setScrolling(m.on);
    else if (m.type === "value") r.values[m.name] = m.value;
    else if (m.type === "pointer") Object.assign(r.pointer, { x: m.x, y: m.y });
    else {
      r.studio.close();
      running.delete(m.id);
    }
  };
}
