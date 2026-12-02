import type { Metadata } from "next";
import MatchView from "@/components/MatchView";

export const metadata: Metadata = { title: "Match · trach.info" };

export default function MatchPage() {
  return <MatchView />;
}
