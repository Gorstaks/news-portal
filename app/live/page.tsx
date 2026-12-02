import type { Metadata } from "next";
import LiveBoard from "@/components/LiveBoard";

export const metadata: Metadata = { title: "Live scores · trach.info" };

export default function LivePage() {
  return <LiveBoard />;
}
