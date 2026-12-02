"use client";

import { useEffect } from "react";

const EDITIONS = ["us", "gb", "hr", "fr", "de"];
const LANG_EDITION: Record<string, string> = { hr: "hr", fr: "fr", de: "de" };
const TZ_EDITION: Record<string, string> = {
  "Europe/London": "gb",
  "Europe/Zagreb": "hr",
  "Europe/Paris": "fr",
  "Europe/Berlin": "de",
  "Europe/Vienna": "de",
  "Europe/Zurich": "de",
};

export function detectEdition(): string {
  try {
    const saved = localStorage.getItem("edition");
    if (saved && EDITIONS.includes(saved)) return saved;
  } catch {}
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  const primary = (langs[0] || "en").toLowerCase();
  const base = primary.split("-")[0];
  if (LANG_EDITION[base]) return LANG_EDITION[base];
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {}
  if (TZ_EDITION[tz]) return TZ_EDITION[tz];
  if (primary === "en-gb" || primary === "en-ie") return "gb";
  return "us";
}

export default function Redirect({ links }: { links: { id: string; name: string }[] }) {
  useEffect(() => {
    window.location.replace(`/${detectEdition()}/`);
  }, []);
  return (
    <noscript>
      <ul>
        {links.map((l) => (
          <li key={l.id}>
            <a href={`/${l.id}/`}>{l.name}</a>
          </li>
        ))}
      </ul>
    </noscript>
  );
}
