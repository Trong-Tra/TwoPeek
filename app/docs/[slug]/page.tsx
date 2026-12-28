import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocShell } from "@/components/docs/DocShell";
import { PAGES } from "@/components/docs/nav";
import { BODIES } from "@/components/docs/pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return PAGES.filter((p) => p.slug).map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = PAGES.find((p) => p.slug === slug);
  return page ? { title: `${page.title} · TwoPeek Docs`, description: page.lead } : {};
}

export default async function DocPage({ params }: Props) {
  const { slug } = await params;
  const Body = BODIES[slug];
  if (!Body) notFound();
  return (
    <DocShell slug={slug}>
      <Body />
    </DocShell>
  );
}
