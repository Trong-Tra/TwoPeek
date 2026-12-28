// Which component fills each docs page.
import type { ComponentType } from "react";
import { InCode } from "./Code";
import { Feed } from "./Feed";
import { Hash } from "./Hash";
import { Questions, Status, Updates } from "./More";
import { Overview } from "./Overview";
import { Price } from "./Price";
import { Program } from "./Program";
import { Seal } from "./Seal";
import { Skipped } from "./Skipped";
import { Timing } from "./Timing";
import { Why } from "./Why";

export const BODIES: Record<string, ComponentType> = {
  "": Overview,
  why: Why,
  seal: Seal,
  price: Price,
  skipped: Skipped,
  timing: Timing,
  hash: Hash,
  program: Program,
  feed: Feed,
  code: InCode,
  questions: Questions,
  status: Status,
  updates: Updates,
};
