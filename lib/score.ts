import type { Evidence, Fact, Level, Signal } from "./types";

// Difficulty and time are decided by fixed rules over verified facts, not by the model,
// so two runs on the same evidence give the same answer and every rating can be explained.
// Signals count when they come from the provider's own docs, or from 2+ independent community sources.
// A claim that says a step is NOT required must never count as that step.
const NEGATED = /(\bnot\s+(be\s+)?(required|needed|necessary)\b|\b(does|do|did)\s*(n't|not)\s+(need|require)|n't\s+(need|require)|\bno\s+(\w+\s+)?(review|approval|verification)\b)/i;
// Reviews for an optional marketplace or directory listing do not gate a normal integration.
const LISTING = /(marketplace|app directory|app store|appexchange|app gallery|integrations? directory|\blisting\b|\blisted\b)/i;
// Approval that only applies to some scopes or features, kicks in once an app grows past a size threshold,
// repeats after the first approval, or restores a suspended app is a caveat, not the typical path.
const SCOPED = new RegExp(
  [
    /\b(certain|some|specific|select|particular|a few|special|privileged)\s+(\w+\s+)?(scopes?|permissions?|apis?|endpoints?|features?|intents?|products?)\b/.source,
    /\breach(es|ing)?\s+[\d,.]+k?\b|\b[\d,.]+k?\s+or more\b|\bgrows?\s+(to|past|beyond)\b/.source,
    /\b(reapply|reapplication|re-?verif|recertif|annual|annually|every year)\b/.source,
    /\b(suspend|suspended|suspension|restore|reinstate|incident|breach)\b/.source,
  ].join("|"),
  "i",
);
// Accepting terms or a policy is a click, not a review.
const AGREEMENT = /\b(sign|accept|agree to|agree with)\b[^.]{0,40}\b(policy|terms|agreement|aup)\b/i;
const GATES: Signal[] = ["review_required", "security_assessment", "business_verification", "domain_verification", "partner_program", "paid_account"];

export function classify(f: Fact): "negated" | "listing" | "scoped" | "normal" {
  if (!GATES.includes(f.signal)) return "normal";
  if (NEGATED.test(f.claim)) return "negated";
  if (f.signal === "review_required" && AGREEMENT.test(f.claim) && !/\breview/i.test(f.claim)) return "negated";
  // a redirect rule that mentions a domain is not domain ownership verification
  if (f.signal === "domain_verification" && !/(verif|txt record|dns|ownership)/i.test(f.claim)) return "negated";
  if (LISTING.test(f.claim)) return "listing";
  if (SCOPED.test(f.claim)) return "scoped";
  return "normal";
}

export function scoreGuide(allFacts: Fact[], officialIds: Set<string>) {
  const kind = new Map(allFacts.map((f) => [f.id, f.evidence === "tested" ? "normal" : classify(f)]));
  const facts = allFacts.filter((f) => kind.get(f.id) === "normal");
  const side = allFacts.filter((f) => f.evidence !== "uncertain" && (officialIds.has(f.sourceId ?? "") || f.evidence === "tested"));
  const hasListing = side.some((f) => kind.get(f.id) === "listing");
  const hasScoped = side.some((f) => kind.get(f.id) === "scoped");
  const verified = facts.filter((f) => f.evidence !== "uncertain");
  const communityCount = new Map<Signal, Set<string>>();
  for (const f of verified)
    if (!officialIds.has(f.sourceId ?? "")) {
      if (!communityCount.has(f.signal)) communityCount.set(f.signal, new Set());
      communityCount.get(f.signal)!.add(f.sourceId ?? "");
    }
  const usable = verified.filter(
    (f) => f.evidence === "tested" || officialIds.has(f.sourceId ?? "") || (communityCount.get(f.signal)?.size ?? 0) >= 2,
  );
  const has = (s: Signal) => usable.some((f) => f.signal === s);
  const why: string[] = [];

  let level: Level = "Easy";
  if (has("partner_program")) {
    level = "Gated";
    why.push("Access needs a partner program or business approval, not just a form.");
  } else if (
    has("security_assessment") ||
    (has("review_required") && (has("business_verification") || has("domain_verification")))
  ) {
    level = "Hard";
    if (has("security_assessment")) why.push("Some scopes need a security assessment.");
    if (has("review_required")) why.push("The app must pass a review before real users can connect.");
    if (has("business_verification")) why.push("The provider verifies your business or brand.");
    if (has("domain_verification")) why.push("You must prove you own your domain.");
  } else if (has("review_required") || has("business_verification") || has("paid_account") || has("domain_verification")) {
    level = "Medium";
    if (has("review_required")) why.push("A review or approval step comes before going live.");
    if (has("business_verification")) why.push("The provider verifies your business.");
    if (has("paid_account")) why.push("A paid account or plan is needed.");
    if (has("domain_verification")) why.push("You must prove you own your domain.");
  } else {
    why.push("Self serve registration. No source says the app needs a review or verification before your own users can connect.");
  }
  if (hasScoped) why.push("Some scopes or features, or later stages (growing past a size threshold, yearly renewal, reinstatement), need extra approval. See the nuances.");
  if (hasListing) why.push("An optional marketplace or directory listing has its own review. You do not need it to connect your own users.");
  if (has("test_user_cap") || has("test_token_expiry")) {
    why.push("You can build in test or development mode first, with limits, while approval is pending.");
  }

  const handsOn: Record<Level, string> = {
    Easy: "10 to 20 minutes",
    Medium: "30 to 90 minutes",
    Hard: "2 to 4 hours, mostly preparing review material",
    Gated: "1 to 2 hours to apply, then a business case",
  };

  // Review times: any verified fact that states a duration for a review, verification, or assessment.
  const timed = verified.filter(
    (f) =>
      (f.daysMin != null || f.daysMax != null) &&
      !/\b(every|annual|annually|recertif|reverif|renew|expire|valid for|reapp|to submit|deadline|from notification)/i.test(f.claim) &&
      !LISTING.test(f.claim) &&
      (f.topic === "review_time" || ["review_required", "security_assessment", "business_verification"].includes(f.signal)),
  );
  const timedOfficial = timed.some((f) => officialIds.has(f.sourceId ?? ""));
  const reviewish = has("review_required") || has("security_assessment") || has("business_verification") || has("partner_program");
  let approvalWait: string;
  let waitEvidence: Evidence;
  let basis: string;
  if (!reviewish) {
    // nothing to wait for: durations in the sources belong to optional listings or later stage reviews
    approvalWait = "none, usable right away";
    waitEvidence = "sourced";
    basis =
      "No source says the app needs a review before your own users can connect." +
      (hasListing || hasScoped ? " Review times in the sources apply to optional listings or later stage reviews, covered below." : "");
  } else if (timed.length) {
    const mins = timed.map((f) => f.daysMin ?? f.daysMax!).filter((n) => n >= 0);
    const maxs = timed.map((f) => f.daysMax ?? f.daysMin!).filter((n) => n >= 0);
    const lo = Math.min(...mins);
    const hi = Math.max(...maxs);
    approvalWait = lo === hi ? `about ${fmtDays(lo)}` : `${fmtDays(lo)} to ${fmtDays(hi)}`;
    waitEvidence = timed.some((f) => f.evidence === "tested") ? "tested" : "sourced";
    basis = timedOfficial
      ? "From review times stated in the sources below."
      : "From review times reported by developers (community sources), not the provider.";
  } else {
    const est: Record<Level, string> = {
      Easy: "none, usable right away",
      Medium: "a few days to 2 weeks (estimate)",
      Hard: "2 to 8 weeks (estimate)",
      Gated: "weeks to months, or no reply (estimate)",
    };
    approvalWait = est[level];
    waitEvidence = level === "Easy" && !has("review_required") ? "sourced" : "uncertain";
    basis =
      level === "Easy"
        ? "No source mentions a review step."
        : "No source gave a number, so this is a rule of thumb for this difficulty level.";
  }
  return { difficulty: { level, why }, time: { handsOn: handsOn[level], approvalWait, waitEvidence, basis } };
}

function fmtDays(d: number) {
  if (d === 0) return "same day";
  if (d < 1) return "under a day";
  if (d === 1) return "1 day";
  if (d < 14) return `${Math.round(d)} days`;
  if (d < 60) return `${Math.round(d / 7)} weeks`;
  return `${Math.round(d / 30)} months`;
}
