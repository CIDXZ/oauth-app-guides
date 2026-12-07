"use client";

import { useState } from "react";
import { toMarkdown } from "@/lib/markdown";
import type { Guide } from "@/lib/types";

export default function ShareBar({ g }: { g: Guide }) {
  const [msg, setMsg] = useState("");
  const url = typeof window !== "undefined" ? `${window.location.origin}/g/${g.slug}` : `/g/${g.slug}`;
  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setMsg(label);
    setTimeout(() => setMsg(""), 2000);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <a href={`/g/${g.slug}`} className="rounded-lg bg-zinc-900 px-3 py-1.5 font-medium text-white hover:bg-zinc-700">
        Open share page
      </a>
      <button onClick={() => copy(url, "Link copied")} className="rounded-lg border border-zinc-300 px-3 py-1.5 hover:bg-zinc-50">
        Copy link
      </button>
      <button onClick={() => copy(toMarkdown(g, url), "Markdown copied")} className="rounded-lg border border-zinc-300 px-3 py-1.5 hover:bg-zinc-50">
        Copy as Markdown
      </button>
      {msg && <span className="text-emerald-700">{msg}</span>}
    </div>
  );
}
