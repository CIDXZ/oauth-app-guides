// Re-applies the scoring rules to saved guides (same evidence), for comparing rule changes.
import { readFileSync } from "node:fs";
import { scoreGuide, classify } from "../lib/score.ts";
import type { Guide } from "../lib/types.ts";
for (const file of process.argv.slice(2)) {
  const g = JSON.parse(readFileSync(file, "utf8")) as Guide;
  for (const f of g.facts)
    if (/\b(verified domain|verify (your |the )?domain|domain verification)\b/i.test(f.claim) && /\b(required|must|need)/i.test(f.claim)) f.signal = "domain_verification";
  const off = new Set(g.sources.filter((s) => s.official).map((s) => s.id));
  const r = scoreGuide(g.facts, off);
  console.log(`${g.appName}: ${g.difficulty.level} -> ${r.difficulty.level} | wait ${g.time.approvalWait} -> ${r.time.approvalWait}`);
  console.log("   " + r.difficulty.why.join(" / "));
  const caveats = g.facts.filter((f) => f.evidence !== "uncertain" && classify(f) !== "normal").map((f) => `${classify(f)}: ${f.claim.slice(0, 90)}`);
  if (caveats.length) console.log("   " + caveats.join("\n   "));
}
