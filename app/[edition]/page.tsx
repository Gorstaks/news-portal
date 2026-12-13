import EditionPage from "@/components/EditionPage";
import { getConfig } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(getConfig().editions).map((edition) => ({ edition }));
}

export default async function Page({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  return <EditionPage edition={edition} category={getConfig().categories[0]} />;
}
