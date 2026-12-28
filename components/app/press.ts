// Presses coins off the page's own thread. See `relief.ts`.
import { press, type Job } from "./relief";

onmessage = (e: MessageEvent<Job>) => {
  const p = press(e.data);
  postMessage(p, { transfer: [p.relief.buffer, p.colour.buffer, p.position.buffer, p.uv.buffer, p.normal.buffer, p.index.buffer] });
};
