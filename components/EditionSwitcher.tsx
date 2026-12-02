"use client";

import { useRouter } from "next/navigation";

export default function EditionSwitcher({
  current,
  label,
  editions,
  category,
}: {
  current: string;
  label: string;
  editions: { id: string; name: string }[];
  category: string | null;
}) {
  const router = useRouter();
  return (
    <label className="switcher">
      <span>{label}</span>
      <select
        value={current}
        onChange={(e) => {
          try {
            localStorage.setItem("edition", e.target.value);
          } catch {}
          router.push(`/${e.target.value}/${category ? category + "/" : ""}`);
        }}
      >
        {[...editions].sort((a, b) => a.name.localeCompare(b.name)).map((ed) => (
          <option key={ed.id} value={ed.id}>
            {ed.name}
          </option>
        ))}
      </select>
    </label>
  );
}
