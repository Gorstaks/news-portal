"use client";

import { useEffect, useState } from "react";
import { detectEdition } from "./Redirect";
import type { Lang } from "@/lib/i18n";

const EDITION_LANG: Record<string, Lang> = { us: "en", gb: "en", hr: "hr", fr: "fr", de: "de" };

export function useEdition() {
  const [edition, setEdition] = useState("us");
  useEffect(() => setEdition(detectEdition()), []);
  return { edition, lang: EDITION_LANG[edition] ?? "en" };
}
