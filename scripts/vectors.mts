// Writes tests/vectors/clearing.json from lib/clearing.ts. The Anchor program's
// tests read the same file. Run: npm run vectors
import { writeFileSync } from "node:fs";
import { vectors } from "../lib/vectors";

writeFileSync("tests/vectors/clearing.json", JSON.stringify(vectors(), null, 1) + "\n");
console.log(`wrote ${vectors().length} vectors`);
