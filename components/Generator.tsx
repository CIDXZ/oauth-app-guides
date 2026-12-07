"use client";

import { useRef, useState } from "react";
import GuideView from "./GuideView";
import ShareBar from "./ShareBar";
import type { Fact, Guide, PipelineEvent, Source } from "@/lib/types";

const STAGES = [
  { id: "resolve", label: "Composio catalog" },
  { id: "search", label: "Search" },
  { id: "read", label: "Read pages" },
  { id: "extract", label: "Extract and verify quotes" },
  { id: "score", label: "Score" },
  { id: "write", label: "Write guide" },
];

export default function Generator() {
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [facts, setFacts] = useState<Fact[]>([]);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [error, setError] = useState("");
  const t0 = useRef(0);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || running) return;
    setRunning(true);
    setStage(null);
    setLog([]);
    setSources([]);
    setFacts([]);
    setGuide(null);
    setError("");
    t0.current = Date.now();
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as PipelineEvent;
          const secs = ((Date.now() - t0.current) / 1000).toFixed(0);
          if (ev.type === "stage") {
            setStage(ev.stage);
            setLog((l) => [...l, `${secs}s  ${ev.message}`]);
          } else if (ev.type === "log") setLog((l) => [...l, `${secs}s  ${ev.message}`]);
          else if (ev.type === "source") setSources((s) => [...s, ev.source]);
          else if (ev.type === "fact") setFacts((f) => [...f, ev.fact]);
          else if (ev.type === "done") setGuide(ev.guide);
          else if (ev.type === "error") setError(ev.message);
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
      setStage(null);
    }
  }

  const stageIdx = STAGES.findIndex((s) => s.id === stage);
  return (
    <div>
      <form onSubmit={run} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="App name or website, e.g. Calendly or zoom.us"
          className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none focus:border-zinc-900"
          maxLength={80}
        />
        <button
          disabled={running || !input.trim()}
          className="rounded-xl bg-zinc-900 px-5 py-3 font-medium text-white disabled:opacity-40"
        >
          {running ? "Researching..." : "Generate guide"}
        </button>
      </form>

      {(running || log.length > 0) && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex flex-wrap gap-2">
            {STAGES.map((s, i) => (
              <span
                key={s.id}
                className={`rounded-full px-2.5 py-1 text-xs ${
                  guide || (stageIdx > i)
                    ? "bg-emerald-50 text-emerald-700"
                    : stageIdx === i
                      ? "animate-pulse bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-500"
                }`}
              >
                {s.label}
              </span>
            ))}
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200">
              {log.join("\n")}
            </pre>
            <div className="max-h-56 overflow-auto text-xs">
              <div className="font-medium text-zinc-700">Pages read ({sources.length})</div>
              <ul className="mt-1 space-y-0.5">
                {sources.map((s) => (
                  <li key={s.id} className="truncate text-zinc-600">
                    {s.id} {s.official ? "" : "(community) "}
                    {s.url}
                  </li>
                ))}
              </ul>
              <div className="mt-2 font-medium text-zinc-700">
                Facts: {facts.filter((f) => f.evidence !== "uncertain").length} verified,{" "}
                {facts.filter((f) => f.evidence === "uncertain").length} unconfirmed
              </div>
            </div>
          </div>
        </div>
      )}

      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {guide && (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50/50 p-5">
          <ShareBar g={guide} />
          <div className="mt-5">
            <GuideView g={guide} />
          </div>
        </div>
      )}
    </div>
  );
}
