import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticlePage from "@/components/ArticlePage";
import { allForEdition, getConfig } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(getConfig().editions).flatMap((edition) =>
    allForEdition(edition).map((a) => ({ edition, id: a.id })),
  );
}

export async function generateMetadata({ params }: { params: Promise<{ edition: string; id: string }> }): Promise<Metadata> {
  const { edition, id } = await params;
  const a = allForEdition(edition).find((x) => x.id === id);
  return a ? { title: `${a.shownTitle} | trach.info`, description: a.shownSummary || undefined } : {};
}

export default async function Page({ params }: { params: Promise<{ edition: string; id: string }> }) {
  const { edition, id } = await params;
  const a = allForEdition(edition).find((x) => x.id === id);
  if (!a) notFound();
  return <ArticlePage edition={edition} a={a} />;
}
