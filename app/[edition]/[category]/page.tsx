import EditionPage from "@/components/EditionPage";
import { getConfig } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  const cfg = getConfig();
  return Object.keys(cfg.editions).flatMap((edition) =>
    cfg.categories.filter((c) => c !== "top").map((category) => ({ edition, category })),
  );
}

export default async function Page({ params }: { params: Promise<{ edition: string; category: string }> }) {
  const { edition, category } = await params;
  return <EditionPage edition={edition} category={category} />;
}
