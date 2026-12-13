import type { Metadata } from "next";
import { EDITIONS } from "@/lib/editions";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://trach.info"),
  title: "trach.info",
  description: "News from your country and the world.",
};

// Editions whose language is not English, e.g. { hr: "hr" }
const NON_EN = Object.fromEntries(
  Object.entries(EDITIONS)
    .filter(([, e]) => e.lang !== "en")
    .map(([id, e]) => [id, e.lang]),
);

// The static export renders one root layout for every edition, so the page language is set from the URL
// before the body is parsed. Without it browsers guess the language (Edge offered to translate Croatian
// as Bosnian).
// Pages without an edition in the URL (/live/, /widget/, 404) follow the visitor's saved edition.
const setLang = `(function(){var m=${JSON.stringify(NON_EN)},ids=${JSON.stringify(Object.keys(EDITIONS))};var e=location.pathname.split("/")[1];if(ids.indexOf(e)<0){try{e=localStorage.getItem("edition")||""}catch(x){}}document.documentElement.lang=m[e]||"en";})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: setLang }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
