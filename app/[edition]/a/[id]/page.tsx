import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticlePage, { SITE } from "@/components/ArticlePage";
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
  if (!a) return {};
  const url = `${SITE}/${edition}/a/${a.id}/`;
  const description = a.shownSummary ? a.shownSummary.replace(/\s+/g, " ").slice(0, 300) : undefined;
  const images = a.image ? [a.image] : undefined;
  // link previews on social networks point back to trach.info, not to the publisher
  return {
    title: `${a.shownTitle} | trach.info`,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: a.shownTitle, description, images, siteName: "trach.info", publishedTime: a.published },
    twitter: { card: images ? "summary_large_image" : "summary", title: a.shownTitle, description, images },
  };
}

export default async function Page({ params }: { params: Promise<{ edition: string; id: string }> }) {
  const { edition, id } = await params;
  const a = allForEdition(edition).find((x) => x.id === id);
  if (!a) notFound();
  return <ArticlePage edition={edition} a={a} />;
}
