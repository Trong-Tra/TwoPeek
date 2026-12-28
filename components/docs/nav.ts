// The docs' pages, in reading order: their addresses, titles, one line each,
// and the sections on them. The sidebar, the page heads and next/previous all
// read this, so a page is added here once.

export type DocSection = { id: string; title: string };
export type DocPage = {
  /** The address under /docs; "" is /docs itself. */
  slug: string;
  title: string;
  /** One line under the title, and beside the link on the overview. */
  lead: string;
  sections: DocSection[];
};
export type DocGroup = { group: string; pages: DocPage[] };

export const GROUPS: DocGroup[] = [
  {
    group: "Start",
    pages: [
      {
        slug: "",
        title: "How TwoPeek works",
        lead: "A sealed batch auction on Solana. Each batch collects orders across two leaders’ turns, opens them after it closes, and fills them all at one price.",
        sections: [
          { id: "batch", title: "One batch, slot by slot" },
          { id: "next", title: "Read on" },
        ],
      },
      {
        slug: "why",
        title: "Why we built it",
        lead: "Sandwiches on Solana are measured, and the fixes tried so far leave a gap. This is the research behind TwoPeek.",
        sections: [
          { id: "measured", title: "Sandwiches, measured" },
          { id: "fixes", title: "What the fixes kept" },
          { id: "proof", title: "One price, proven" },
          { id: "gap", title: "The gap we work on" },
          { id: "paper", title: "The paper" },
        ],
      },
    ],
  },
  {
    group: "Life of an order",
    pages: [
      {
        slug: "seal",
        title: "Seal and open",
        lead: "Your order goes in as a hash while the batch is open, and opens once it closes.",
        sections: [
          { id: "seal", title: "Seal it" },
          { id: "open", title: "Open it" },
          { id: "bond", title: "The bond" },
        ],
      },
      {
        slug: "price",
        title: "One price",
        lead: "Every filled order in a batch gets the same price, worked out from the orders’ own limits.",
        sections: [
          { id: "rule", title: "How the price is picked" },
          { id: "fills", title: "Who fills" },
          { id: "leftover", title: "What doesn’t fill" },
        ],
      },
      {
        slug: "skipped",
        title: "Skipped blocks",
        lead: "If one leader could end up with the whole batch, the batch rolls over instead.",
        sections: [
          { id: "fork", title: "The fork rule" },
          { id: "roll", title: "Rolling over" },
          { id: "nobody", title: "If nobody settles" },
        ],
      },
    ],
  },
  {
    group: "Design",
    pages: [
      {
        slug: "timing",
        title: "Slots and timing",
        lead: "Where a batch sits on Solana’s leader schedule, and how long it takes.",
        sections: [
          { id: "handover", title: "A batch on a handover" },
          { id: "times", title: "How long it takes" },
          { id: "two-slot", title: "Ready for 2-slot leaders" },
        ],
      },
      {
        slug: "hash",
        title: "Why a hash, not ZK",
        lead: "Sealed orders use a salted hash on purpose. Here is why that is enough.",
        sections: [
          { id: "until", title: "Hidden until the batch closes" },
          { id: "cost", title: "What a proof would add" },
          { id: "leaders", title: "Where the protection comes from" },
        ],
      },
    ],
  },
  {
    group: "Build",
    pages: [
      {
        slug: "program",
        title: "The program",
        lead: "The on-chain program, in Rust with Anchor, on devnet.",
        sections: [
          { id: "where", title: "Where it is" },
          { id: "instructions", title: "Instructions" },
          { id: "accounts", title: "Accounts" },
          { id: "limits", title: "Limits" },
          { id: "tests", title: "How it is tested" },
        ],
      },
      {
        slug: "feed",
        title: "The feed server",
        lead: "A small server in Blood that follows Solana’s slots and streams them to the site.",
        sections: [
          { id: "what", title: "What it does" },
          { id: "events", title: "One event per slot" },
          { id: "blood", title: "Why Blood" },
        ],
      },
      {
        slug: "code",
        title: "In code",
        lead: "The batch rules and the clearing price are plain TypeScript, shared by every page.",
        sections: [
          { id: "rules", title: "Batch rules" },
          { id: "clear", title: "Clearing" },
          { id: "run", title: "Run it locally" },
        ],
      },
    ],
  },
  {
    group: "More",
    pages: [
      { slug: "questions", title: "Fair questions", lead: "What people ask first.", sections: [] },
      {
        slug: "status",
        title: "What works today",
        lead: "What is built, what is on devnet, and what comes next. Trading isn’t open yet.",
        sections: [],
      },
      { slug: "updates", title: "Updates", lead: "What changed, newest first.", sections: [] },
    ],
  },
];

export const PAGES: DocPage[] = GROUPS.flatMap((g) => g.pages);

export const href = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export function pageOf(slug: string): DocPage {
  const p = PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`no docs page "${slug}"`);
  return p;
}

/** The pages before and after, for the links at the foot of each page. */
export function around(slug: string): { prev?: DocPage; next?: DocPage } {
  const i = PAGES.findIndex((x) => x.slug === slug);
  return { prev: PAGES[i - 1], next: PAGES[i + 1] };
}
