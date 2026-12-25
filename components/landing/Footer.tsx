import Image from "next/image";
import Link from "next/link";

type Item = { label: string; href?: string; note?: string };
const COLS: { title: string; items: Item[] }[] = [
  {
    title: "Product",
    items: [
      { label: "How it works", href: "/#problem" },
      { label: "Swap", href: "/app" },
      { label: "How it's built", href: "/#stack" },
    ],
  },
  {
    title: "Built with",
    items: [
      { label: "Solana", href: "https://solana.com" },
      { label: "Pyth", href: "https://pyth.network" },
      { label: "Blood", href: "https://blood-lang.org", note: "v0.0.22" },
      { label: "Next.js", href: "https://nextjs.org" },
      { label: "Anchor", href: "https://www.anchor-lang.com", note: "next" },
    ],
  },
  {
    title: "Project",
    items: [
      { label: "Solana Winter Challenge", note: "Superteam VN" },
      {
        label: "SolMEV research",
        href: "https://github.com/TanVi3001/SolanaMEV",
      },
    ],
  },
];

function Entry({ i }: { i: Item }) {
  const body = (
    <>
      {i.label}
      {i.note && (
        <span className="ml-2 font-mono text-[11px] text-muted">{i.note}</span>
      )}
    </>
  );
  if (!i.href) return <span className="text-text/80">{body}</span>;
  const ext = i.href.startsWith("http");
  return ext ? (
    <a
      href={i.href}
      target="_blank"
      rel="noreferrer"
      className="text-text/80 transition-colors hover:text-text"
    >
      {body}
    </a>
  ) : (
    <Link
      href={i.href}
      className="text-text/80 transition-colors hover:text-text"
    >
      {body}
    </Link>
  );
}

/** Links, and the one line on what is real and what is simulated. */
export function Footer() {
  return (
    <footer className="border-t border-line px-5 pb-10 pt-20 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-x-8 gap-y-12 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="flex items-center gap-2.5"
              aria-label="TwoPeek home"
            >
              <Image
                src="/logo/TwoPeek-logo-light.svg"
                alt=""
                width={20}
                height={28}
              />
              <span className="font-display text-2xl font-semibold tracking-tight">
                TwoPeek
              </span>
            </Link>
            <p className="mt-4 max-w-[32ch] text-sm leading-relaxed text-muted">
              Sealed batches across two leaders. One price for every order.
            </p>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <p className="border-b border-line pb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                {c.title}
              </p>
              <ul className="mt-4 space-y-3 text-[15px]">
                {c.items.map((i) => (
                  <li key={i.label}>
                    <Entry i={i} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col gap-2 border-t border-line pt-6 font-mono text-[11px] tracking-wide text-muted sm:flex-row sm:justify-between">
          <span>© 2026 TwoPeek</span>
          <span>
            Devnet · slots, leaders and skips are real · orders are simulated
          </span>
        </div>
      </div>
    </footer>
  );
}
