"use client";
import { useEffect } from "react";
import { detectEdition } from "@/lib/editions";

export { detectEdition };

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
