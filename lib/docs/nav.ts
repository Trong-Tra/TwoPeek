// The docs' table of contents: one entry per page, in tab order. Each page's
// sections are its h2 ids. Add a page here and in app/docs/.

export type DocSection = { id: string; title: string };
export type DocPage = {
  href: string;
  tab: string;
  title: string;
  sections: DocSection[];
};

export const DOCS: DocPage[] = [
  {
    href: "/docs",
    tab: "The basics",
    title: "How TwoPeek works",
    sections: [
      { id: "in-short", title: "In short" },
      { id: "anatomy", title: "Anatomy of a batch" },
      { id: "real-or-simulated", title: "Real or simulated" },
    ],
  },
  {
    href: "/docs/model",
    tab: "The model",
    title: "Batches, forks and one price",
    sections: [
      { id: "shapes", title: "Batch shapes" },
      { id: "fork-rule", title: "The fork rule" },
      { id: "one-price", title: "One price" },
    ],
  },
  {
    href: "/docs/leader-span",
    tab: "Leader span",
    title: "Ready for 2-slot leaders",
    sections: [
      { id: "in-short", title: "In short" },
      { id: "simd-0497", title: "SIMD-0497" },
      { id: "what-changes", title: "What changes for TwoPeek" },
      { id: "the-switch", title: "The switch" },
    ],
  },
  {
    href: "/docs/feed",
    tab: "Feed",
    title: "Where the data comes from",
    sections: [
      { id: "sources", title: "Three sources" },
      { id: "blood", title: "The Blood server" },
    ],
  },
  {
    href: "/docs/updates",
    tab: "Updates",
    title: "Updates",
    sections: [{ id: "log", title: "Log" }],
  },
];

export const pageOf = (path: string) =>
  DOCS.find(
    (d) =>
      d.href === path.replace(/\/$/, "") ||
      (d.href === "/docs" && path === "/docs/"),
  );
