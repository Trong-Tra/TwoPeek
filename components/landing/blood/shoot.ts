// Photographs the card's code and its last word, for the show to take apart.
// On the page, because only the page has the fonts.
import { BLOOD } from "@/lib/blood";
import type { Box, Shots } from "./burst";

export type Bit = [color: string, text: string];
type Scene = { size: { w: number; h: number }; dpr: number; box: Box; code: Bit[][]; word: string; mono: string; display: string };

function paintCode(g: CanvasRenderingContext2D, { box, code, mono }: Scene) {
  const longest = Math.max(...code.map((l) => l.reduce((n, [, text]) => n + text.length, 0)));
  const row = box.h / code.length;
  g.font = `500 100px ${mono}`;
  const px = Math.min((box.w / (longest * g.measureText("0").width)) * 100, row * 0.74);
  g.font = `500 ${px}px ${mono}`;
  g.textBaseline = "middle";
  const wide = g.measureText("0").width;
  code.forEach((line, n) => {
    let at = 0;
    for (const [color, text] of line) {
      g.fillStyle = color;
      g.fillText(text, box.x + at * wide, box.y + row * (n + 0.5));
      at += text.length;
    }
  });
}

function paintWord(g: CanvasRenderingContext2D, { box, word, display }: Scene) {
  g.font = `600 100px ${display}`;
  g.letterSpacing = "-4px";
  const px = Math.min((box.w / g.measureText(word).width) * 100, box.h * 0.8);
  g.font = `600 ${px}px ${display}`;
  g.letterSpacing = `${-px * 0.04}px`;
  g.textBaseline = "alphabetic";
  const m = g.measureText(word);
  g.fillStyle = BLOOD.red;
  g.fillText(word, box.x + (box.w - m.width) / 2, box.y + box.h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

export function shoot(scene: Scene): Shots {
  const { size, dpr, box } = scene;
  const photo = (paint: typeof paintCode) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.scale(dpr, dpr);
    paint(g, scene);
    return g.getImageData(0, 0, c.width, c.height);
  };
  return { size, dpr, box, code: photo(paintCode), word: photo(paintWord) };
}
