"use client";
import { useEffect, useState } from "react";
import { detectEdition, editionLang } from "@/lib/editions";

export function useEdition() {
  const [edition, setEdition] = useState("us");
  useEffect(() => setEdition(detectEdition()), []);
  return { edition, lang: editionLang(edition) };
}
