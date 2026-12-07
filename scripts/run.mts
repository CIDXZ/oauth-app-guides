import { writeFileSync } from "node:fs";
import { runPipeline } from "../lib/pipeline.ts";

const input = process.argv.slice(2).join(" ") || "GitHub";
const gen = runPipeline(input);
for await (const ev of gen) {
  if (ev.type === "fact") console.log(`  ${ev.fact.id} [${ev.fact.evidence}] ${ev.fact.signal} | ${ev.fact.claim}`);
  else if (ev.type === "source") console.log(`  ${ev.source.id} ${ev.source.official ? "official " : "community"} ${ev.source.url}`);
  else if (ev.type === "done") {
    writeFileSync(`out/${ev.guide.slug}.json`, JSON.stringify(ev.guide, null, 2));
    const g = ev.guide;
    console.log("\nSUMMARY", g.summary, "\nLEVEL", g.difficulty, "\nTIME", g.time, "\nSTATS", g.stats);
    for (const s of g.steps) console.log(` - [${s.who}/${s.evidence}] ${s.text}`);
  } else console.log(`${ev.type.toUpperCase()}: ${"message" in ev ? ev.message : ""}`);
}
