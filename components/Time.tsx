"use client";

import { useEffect, useState } from "react";

export default function Time({ iso, lang }: { iso: string; lang: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    const abs = Math.abs(diff);
    if (abs < 3600) setText(rtf.format(Math.round(diff / 60), "minute"));
    else if (abs < 86400) setText(rtf.format(Math.round(diff / 3600), "hour"));
    else setText(rtf.format(Math.round(diff / 86400), "day"));
  }, [iso, lang]);
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
