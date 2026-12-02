import type { Metadata } from "next";
import EmbedWidget from "@/components/EmbedWidget";

export const metadata: Metadata = { title: "trach.info widget", robots: { index: false } };

export default function EmbedPage() {
  return <EmbedWidget />;
}
