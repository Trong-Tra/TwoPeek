import { buildScenario } from "@/lib/story/scenario";

/** The batch the page tells its story with: two slots from each leader. */
export const STORY = buildScenario({ batchLen: 4, leaderSpan: 2 });
/** Order 13 is yours: a buy that lands in leader A's slots and fills. */
export const YOU = 13;
