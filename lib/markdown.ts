import type { Guide, GuideItem } from "./types";

const who = { agent: "agent can do", you: "you do", both: "agent prepares, you confirm" } as const;

function refs(g: Guide, it: GuideItem) {
  const ids = [...new Set(it.factIds.map((id) => g.facts.find((f) => f.id === id)?.sourceId).filter(Boolean))];
  return ids.length ? " " + ids.map((i) => `[${i}]`).join("") : "";
}

export function toMarkdown(g: Guide, url?: string): string {
  const L: string[] = [];
  L.push(`# ${g.appName}: OAuth app setup and approval`, "");
  if (url) L.push(url, "");
  if (g.summary) L.push(g.summary, "");
  L.push(`- Difficulty: ${g.difficulty.level}. ${g.difficulty.why.join(" ")}`);
  L.push(`- Hands on time: ${g.time.handsOn}`);
  L.push(`- Approval wait: ${g.time.approvalWait} (${g.time.waitEvidence}). ${g.time.basis}`);
  L.push(`- Own OAuth app needed? ${g.needOwnApp.verdict}`);
  for (const r of g.needOwnApp.reasons) L.push(`  - ${r}`);
  if (g.composio.redirectUri) L.push(`- Composio redirect URI: ${g.composio.redirectUri}`);
  L.push("", "## Blockers");
  for (const b of g.blockers) L.push(`- ${b.text} (${b.evidence})${refs(g, b)}`);
  L.push("", "## Steps");
  g.steps.forEach((s, i) => L.push(`${i + 1}. ${s.text} (${s.who ? who[s.who] + ", " : ""}${s.evidence})${refs(g, s)}${s.detail ? `\n   ${s.detail}` : ""}`));
  L.push("", "## Agent can do");
  for (const a of g.agentCan) L.push(`- ${a}`);
  L.push("", "## You take over for");
  for (const a of g.youDo) L.push(`- ${a}`);
  L.push("", "## Nuances");
  for (const n of g.nuances) L.push(`- ${n.text} (${n.evidence})${refs(g, n)}`);
  if (g.checks?.length) {
    L.push("", "## Checked by hand");
    for (const c of g.checks) L.push(`- (${c.evidence}) ${c.note}`);
  }
  if (g.openQuestions.length) {
    L.push("", "## Still uncertain");
    for (const q of g.openQuestions) L.push(`- ${q}`);
  }
  L.push("", "## Sources");
  for (const s of g.sources) L.push(`- [${s.id}] ${s.title}: ${s.url}`);
  return L.join("\n");
}
