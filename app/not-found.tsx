"use client";
import Link from "next/link";
import { useEdition } from "@/components/useLang";
import { UI } from "@/lib/i18n";

/** Served by GitHub Pages as 404.html, e.g. for shared links to stories older than the archive. */
export default function NotFound() {
  const { edition, lang } = useEdition();
  const ui = UI[lang];
  return (
    <main className="wrap doc">
      <p>
        <Link href={`/${edition}/`} className="brand">
          trach.info
        </Link>
      </p>
      <h1>{ui.gone}</h1>
      <p>
        <Link href={`/${edition}/`}>{ui.home} →</Link>
      </p>
    </main>
  );
}
