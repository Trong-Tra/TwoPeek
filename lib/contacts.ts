/** The two ways to reach the team, shown at the end of the landing page. */
export type Contact = {
  name: string;
  /** What the card shows: a handle or an address. */
  handle: string;
  /** Null until there is an address to open; the card then can't be clicked. */
  href: string | null;
};

export const X: Contact = { name: "X", handle: "@your-handle", href: null };
export const EMAIL: Contact = { name: "Gmail", handle: "your-address@gmail.com", href: null };
