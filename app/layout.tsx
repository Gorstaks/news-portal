import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "trach.info",
  description: "News from your country and the world, translated into your language.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
