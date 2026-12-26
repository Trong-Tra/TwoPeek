// Runs the 3D scenes away from the page.
import { engine, type FromEngine, type ToEngine } from "./engine";

const handle = engine((m: FromEngine) => postMessage(m));
addEventListener("message", (e: MessageEvent<ToEngine>) => handle(e.data));
