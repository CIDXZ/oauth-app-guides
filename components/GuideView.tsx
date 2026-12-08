import type { Evidence, Guide, GuideItem } from "@/lib/types";

const EV: Record<Evidence, { label: string; cls: string; tip: string }> = {
  tested: { label: "Tested", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", tip: "We tried this in a real setup attempt." },
  sourced: { label: "Sourced", cls: "bg-sky-50 text-sky-700 ring-sky-200", tip: "Backed by a quote found on the linked page." },
  uncertain: { label: "Uncertain", cls: "bg-amber-50 text-amber-800 ring-amber-200", tip: "No source confirmed this. Check before relying on it." },
};

export function EvidenceBadge({ ev }: { ev: Evidence }) {
  const e = EV[ev];
  return (
    <span title={e.tip} className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${e.cls}`}>
      {e.label}
    </span>
  );
}

const WHO: Record<string, { label: string; cls: string }> = {
  agent: { label: "Agent can do", cls: "bg-violet-50 text-violet-700 ring-violet-200" },
  you: { label: "You do", cls: "bg-zinc-100 text-zinc-700 ring-zinc-300" },
  both: { label: "Agent prepares, you confirm", cls: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200" },
};

const LEVEL: Record<string, string> = {
  Easy: "text-emerald-700",
  Medium: "text-amber-700",
  Hard: "text-red-700",
  Gated: "text-red-800",
};

function Refs({ g, item }: { g: Guide; item: GuideItem }) {
  const srcIds = [...new Set(item.factIds.map((id) => g.facts.find((f) => f.id === id)?.sourceId).filter(Boolean))] as string[];
  if (!srcIds.length) return null;
  return (
    <span className="ml-1 text-xs text-zinc-500">
      {srcIds.map((s) => (
        <a key={s} href={`#src-${s}`} className="ml-1 underline decoration-dotted hover:text-zinc-800">
          [{s}]
        </a>
      ))}
    </span>
  );
}

function Items({ g, items, numbered }: { g: Guide; items: GuideItem[]; numbered?: boolean }) {
  if (!items.length) return <p className="text-sm text-zinc-500">Nothing found in the sources.</p>;
  const Tag = numbered ? "ol" : "ul";
  return (
    <Tag className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          {numbered && (
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
              {i + 1}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-zinc-900">{it.text}</span>
              {it.who && <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${WHO[it.who].cls}`}>{WHO[it.who].label}</span>}
              <EvidenceBadge ev={it.evidence} />
              <Refs g={g} item={it} />
            </div>
            {it.detail && <p className="mt-1 text-sm text-zinc-600">{it.detail}</p>}
          </div>
        </li>
      ))}
    </Tag>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{title}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="mt-8">
      <h2 className="mb-3 text-lg font-semibold text-zinc-900">{title}</h2>
      {children}
    </section>
  );
}

export default function GuideView({ g }: { g: Guide }) {
  const tested = g.facts.filter((f) => f.evidence === "tested").length;
  const sourced = g.facts.filter((f) => f.evidence === "sourced").length;
  const uncertain = g.facts.filter((f) => f.evidence === "uncertain").length;
  return (
    <article className="text-zinc-800">
      <header className="flex flex-wrap items-center gap-3">
        {g.composio.logo && <img src={g.composio.logo} alt="" className="h-10 w-10 rounded-lg" />}
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">{g.appName}: OAuth app setup and approval</h1>
          <p className="text-sm text-zinc-500">
            {g.mode === "library" ? "Library guide, checked by hand" : "Generated live by the research agent"} on{" "}
            {new Date(g.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            {" · "}
            {tested} tested, {sourced} sourced, {uncertain} uncertain facts
          </p>
          {g.libraryVersion && (
            <p className="mt-1 text-sm text-zinc-600">
              A version checked by hand and with a real setup attempt is in the library:{" "}
              <a href={`/g/${g.libraryVersion}`} className="underline hover:text-zinc-900">
                /g/{g.libraryVersion}
              </a>
            </p>
          )}
        </div>
      </header>

      {g.summary && <p className="mt-4 text-[15px] leading-relaxed">{g.summary}</p>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Difficulty">
          <div className={`text-xl font-bold ${LEVEL[g.difficulty.level]}`}>{g.difficulty.level}</div>
          <ul className="mt-1 space-y-1 text-xs text-zinc-600">
            {g.difficulty.why.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Card>
        <Card title="Hands on time">
          <div className="text-lg font-semibold">{g.time.handsOn}</div>
          <p className="mt-1 text-xs text-zinc-600">Your own work: forms, settings, review material.</p>
        </Card>
        <Card title="Approval wait">
          <div className="text-lg font-semibold">{g.time.approvalWait}</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-zinc-600">
            <EvidenceBadge ev={g.time.waitEvidence} />
            <span>{g.time.basis}</span>
          </div>
        </Card>
        <Card title="Do you need your own OAuth app?">
          <p className="text-sm">{g.needOwnApp.verdict}</p>
          {g.needOwnApp.reasons.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-xs text-zinc-600">
              {g.needOwnApp.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {g.composio.redirectUri && (
        <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
          Using Composio? Add this redirect URI to your OAuth app:{" "}
          <code className="rounded bg-white px-1 py-0.5 text-zinc-900 ring-1 ring-zinc-200">{g.composio.redirectUri}</code>
        </div>
      )}

      <Section title="Before you start: what can block or delay approval">
        <Items g={g} items={g.blockers} />
      </Section>

      <Section title="Steps">
        <Items g={g} items={g.steps} numbered />
      </Section>

      <Section title="Who does what">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4">
            <div className="font-medium text-violet-800">An agent can do</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {g.agentCan.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="font-medium text-zinc-800">You take over for</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {g.youDo.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section title="Requirements and nuances">
        <Items g={g} items={g.nuances} />
      </Section>

      {g.checks && g.checks.length > 0 && (
        <Section title="What we checked by hand">
          <ul className="space-y-2">
            {g.checks.map((c, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <EvidenceBadge ev={c.evidence} />
                <span>{c.note}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {g.openQuestions.length > 0 && (
        <Section title="Still uncertain">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {g.openQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Evidence" id="evidence">
        <details className="rounded-xl border border-zinc-200 bg-white p-4">
          <summary className="cursor-pointer text-sm font-medium">
            All {g.facts.length} facts with their quotes
          </summary>
          <ul className="mt-3 space-y-3">
            {g.facts.map((f) => (
              <li key={f.id} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-zinc-400">{f.id}</span>
                  <EvidenceBadge ev={f.evidence} />
                  <span>{f.claim}</span>
                  {f.sourceId && (
                    <a href={`#src-${f.sourceId}`} className="text-xs text-zinc-500 underline decoration-dotted">
                      [{f.sourceId}]
                    </a>
                  )}
                </div>
                {f.quote && <blockquote className="mt-1 border-l-2 border-zinc-200 pl-3 text-xs italic text-zinc-500">{f.quote}</blockquote>}
                {f.note && <p className="mt-1 text-xs text-amber-700">{f.note}</p>}
              </li>
            ))}
          </ul>
        </details>
      </Section>

      <Section title="Sources">
        <ol className="space-y-1 text-sm">
          {g.sources.map((s) => (
            <li key={s.id} id={`src-${s.id}`} className="flex gap-2">
              <span className="font-mono text-xs text-zinc-400">[{s.id}]</span>
              <a href={s.url} target="_blank" rel="noreferrer" className="break-all text-sky-700 underline">
                {s.title}
              </a>
              <span className="text-xs text-zinc-400">{s.official ? "official" : "community"}</span>
            </li>
          ))}
        </ol>
      </Section>

      {g.stats && (
        <p className="mt-8 text-xs text-zinc-400">
          Agent run: {g.stats.searches} searches, {g.stats.pagesRead} pages read, {g.stats.llmCalls} model calls,{" "}
          {g.stats.droppedQuotes} quotes failed verification, {g.stats.seconds}s.
        </p>
      )}
    </article>
  );
}
