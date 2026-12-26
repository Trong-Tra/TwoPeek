/** The docs page's sections, in reading order. The ids are its links. */
export const CONTENTS = [
  {
    group: "Start",
    items: [{ id: "overview", text: "How it works" }],
  },
  {
    group: "Life of an order",
    items: [
      { id: "seal", text: "Seal it" },
      { id: "open", text: "Open it" },
      { id: "price", text: "One price" },
      { id: "rollover", text: "Skipped blocks" },
    ],
  },
  {
    group: "Reference",
    items: [
      { id: "timing", text: "Slots and timing" },
      { id: "code", text: "In code" },
      { id: "questions", text: "Questions" },
      { id: "status", text: "What works today" },
    ],
  },
] as const;

export const IDS: readonly string[] = CONTENTS.flatMap((g) => g.items.map((i) => i.id));
