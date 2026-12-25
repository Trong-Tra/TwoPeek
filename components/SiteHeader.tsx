import Image from "next/image";
import Link from "next/link";
import { FeedPill } from "@/components/feed/FeedPill";

/** Top bar shared by every page: mark, the live feed pill, and the way in. */
export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 bg-gradient-to-b from-bg/90 via-bg/60 to-transparent px-5 pb-6 pt-4 sm:px-8">
      <Link href="/" className="flex shrink-0 items-center gap-2.5">
        <Image src="/logo/TwoPeek-logo-light.svg" alt="" width={18} height={25} priority />
        <span className="font-display text-lg font-semibold tracking-tight">TwoPeek</span>
      </Link>
      <div className="flex items-center gap-3 sm:gap-5">
        <nav className="flex items-center gap-4 text-sm text-muted" aria-label="Main">
          <Link href="/" className="transition hover:text-text">
            How it works
          </Link>
          <Link href="/app" className="rounded-full border border-line px-3 py-1 text-text transition hover:border-muted">
            Open app
          </Link>
        </nav>
        <div className="hidden md:block">
          <FeedPill />
        </div>
      </div>
    </header>
  );
}
