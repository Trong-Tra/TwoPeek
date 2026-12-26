// Writes tests/vectors/clearing.json from lib/clearing.ts (the Anchor
// program's tests read it) and tests/vectors/batch.json from lib/batch.ts (the
// Blood feed server's tests read it). Run: npm run vectors
import { writeFileSync } from "node:fs";
import { vectors } from "../lib/vectors";
import { batchVectors } from "../lib/batchVectors";

writeFileSync("tests/vectors/clearing.json", JSON.stringify(vectors(), null, 1) + "\n");
console.log(`wrote ${vectors().length} vectors`);
writeFileSync("tests/vectors/batch.json", JSON.stringify(batchVectors(), null, 1) + "\n");
console.log(`wrote ${batchVectors().length} batch schedules`);
