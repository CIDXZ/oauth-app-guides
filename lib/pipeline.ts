import { lookupToolkit } from "./composio";
import { chatJson } from "./llm";
import { scoreGuide } from "./score";
import { baseDomain, extractPages, hostOf, quoteFound, tavilySearch, trimPage, type SearchHit } from "./search";
import type { ComposioInfo, Evidence, Fact, Guide, GuideItem, PipelineEvent, Signal, Source, Topic } from "./types";

export const COMPOSIO_REASONS_URL = "https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app";
const OWN_APP_REASONS = [
  "You want your own app name and logo on the OAuth consent screen.",
  "You need scopes the managed app does not request.",
  "You are hitting rate limits on the shared managed app.",
  "You need faster polling triggers.",
  "You connect to a custom or self hosted instance of the app.",
];

// Providers whose developer docs live on a domain that does not match the app name.
const KNOWN_ROOTS: Record<string, string[]> = {
  twitter: ["x.com", "twitter.com"],
  x: ["x.com", "twitter.com"],
  gmail: ["google.com"],
  googlecalendar: ["google.com"],
  googledrive: ["google.com"],
  youtube: ["google.com"],
  linkedin: ["linkedin.com", "microsoft.com"],
  outlook: ["microsoft.com"],
  microsoftoutlook: ["microsoft.com"],
  microsoftteams: ["microsoft.com"],
  teams: ["microsoft.com"],
  onedrive: ["microsoft.com"],
  sharepoint: ["microsoft.com"],
  jira: ["atlassian.com"],
  confluence: ["atlassian.com"],
  trello: ["atlassian.com", "trello.com"],
  instagram: ["facebook.com", "meta.com", "instagram.com"],
  whatsapp: ["facebook.com", "meta.com", "whatsapp.com"],
};
const USER_CONTENT_ROOTS = new Set(["github.com", "gitlab.com", "medium.com", "dev.to", "reddit.com", "stackoverflow.com", "substack.com"]);
// App hosting domains: pages here are mostly AI generated setup guides (some built for this same task), so citing them is circular.
const GENERATED_HOSTS = /(^|\.)(vercel\.app|netlify\.app|pages\.dev|lovable\.app|replit\.app|onrender\.com|web\.app|bolt\.new)$/;
// Facts that name another provider (and not this one) usually come from a page about connecting this app to that provider.
const PROVIDERS = ["google", "microsoft", "apple", "amazon", "aws", "azure", "facebook", "meta", "slack", "github", "gitlab", "salesforce", "atlassian", "hubspot", "notion", "discord", "zoom", "dropbox", "twitter", "linkedin", "spotify", "shopify", "stripe", "okta", "auth0"];
const PARENT: Record<string, string[]> = {
  gmail: ["google"], youtube: ["google"], googledrive: ["google"], googlecalendar: ["google"], googlesheets: ["google"],
  outlook: ["microsoft", "azure"], microsoftoutlook: ["microsoft", "azure"], microsoftteams: ["microsoft", "azure"], teams: ["microsoft", "azure"], onedrive: ["microsoft", "azure"], sharepoint: ["microsoft", "azure"],
  jira: ["atlassian"], confluence: ["atlassian"], trello: ["atlassian"],
  instagram: ["facebook", "meta"], whatsapp: ["facebook", "meta"], twitter: ["twitter"], x: ["twitter"],
};

const TOPICS: Topic[] = ["where", "step", "requirement", "review", "review_time", "test_mode", "scopes", "redirect", "cost", "gotcha"];
const SIGNALS: Signal[] = [
  "review_required", "business_verification", "security_assessment", "partner_program", "paid_account",
  "test_user_cap", "test_token_expiry", "privacy_policy_required", "domain_verification", "https_redirect", "none",
];

// Keyword backup for a signal the small model often mislabels.
function fixSignal(claim: string, signal: Signal): Signal {
  if (/\b(verified domain|verify (your |the )?domain|domain verification)\b/i.test(claim) && /\b(required|must|need)/i.test(claim))
    return "domain_verification";
  return signal;
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\.[a-z.]+(\/.*)?$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "app";
}

function parseInput(input: string) {
  const raw = input.trim();
  const looksUrl = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(raw);
  if (looksUrl) {
    const host = hostOf(raw.startsWith("http") ? raw : `https://${raw}`);
    const label = baseDomain(host).split(".")[0];
    return { appName: label.charAt(0).toUpperCase() + label.slice(1), website: host };
  }
  return { appName: raw.replace(/\s+/g, " ").slice(0, 60), website: undefined as string | undefined };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

interface RawFact {
  topic: string;
  signal: string;
  claim: string;
  quote: string;
  days_min?: number | null;
  days_max?: number | null;
}

export async function* runPipeline(input: string): AsyncGenerator<PipelineEvent, Guide | null> {
  const t0 = Date.now();
  const { appName, website } = parseInput(input);
  let llmCalls = 0;
  yield { type: "stage", stage: "resolve", message: `Looking up ${appName} in Composio's toolkit catalog` };

  const composio: ComposioInfo = await lookupToolkit(appName);
  const name = composio.name ?? appName;
  if (composio.found) {
    yield {
      type: "log",
      message: composio.managedOAuth
        ? `Composio has a managed OAuth app for ${name}. Auth modes: ${composio.authModes.join(", ")}.`
        : composio.oauthSupported
          ? `${name} supports OAuth in Composio but has no managed app, so a developer must bring their own.`
          : `${name} is in Composio with ${composio.authModes.join(", ") || "no listed auth"}, not OAuth.`,
    };
  } else {
    yield { type: "log", message: `${name} is not in Composio's catalog. Researching the provider directly.` };
  }

  // ---- search
  yield { type: "stage", stage: "search", message: "Searching official docs and developer reports" };
  const queries = [
    `${name} create OAuth app developer portal client ID redirect URI`,
    `${name} OAuth app review verification approval process publish`,
    `${name} OAuth scopes permissions developer app`,
    `${name} API production access requirements app review criteria ${new Date().getFullYear()}`,
    `${name} OAuth app approval how long did review take developer`,
  ];
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const officialRoots = new Set<string>(KNOWN_ROOTS[key] ?? []);
  if (website) officialRoots.add(baseDomain(website));
  if (composio.docsUrl) officialRoots.add(baseDomain(hostOf(composio.docsUrl)));
  const isOfficial = (url: string) => {
    const h = hostOf(url);
    if (/(^|\.)(community|devcommunity|forum|forums|support-forum|discuss|discussions|answers|stackoverflow|devforum|devforums)\./.test(h + ".")) return false;
    let path = "";
    try {
      path = new URL(url).pathname;
    } catch {}
    if (/\/(discussions|community|forum|forums|t5|t|questions)\//.test(path + "/")) return false;
    const root = baseDomain(h);
    // user content on code hosts is not the provider speaking, unless it is the docs subdomain
    if (USER_CONTENT_ROOTS.has(root) && !/^(docs|developer|developers)\./.test(h)) return false;
    return officialRoots.has(root) || (key.length > 2 && root.split(".")[0] === key);
  };
  // one search is pinned to the provider's own domains so official docs are always in the mix
  const pinned = [...officialRoots];
  if (key.length > 2 && !pinned.some((r) => r.split(".")[0] === key)) pinned.push(`${key}.com`);
  const results = await Promise.all([
    ...queries.map((q) => tavilySearch(q, 5).catch(() => [] as SearchHit[])),
    tavilySearch(`${name} OAuth app registration verification review requirements limits`, 6, pinned).catch(() => [] as SearchHit[]),
  ]);
  const byUrl = new Map<string, SearchHit & { hits: number }>();
  const canon = (u: string) => {
    try {
      const x = new URL(u);
      x.hash = "";
      for (const k of [...x.searchParams.keys()]) if (/^(utm_|source$|ref$)/.test(k)) x.searchParams.delete(k);
      x.pathname = x.pathname.replace(/\.md$/, "").replace(/\/$/, "");
      return x.toString().replace(/\?$/, "");
    } catch {
      return u;
    }
  };
  for (const list of results)
    for (const raw of list) {
      const h = { ...raw, url: canon(raw.url) };
      if (/youtube\.com|\.pdf$|linkedin\.com\/posts/.test(h.url)) continue;
      if (GENERATED_HOSTS.test(hostOf(h.url))) continue;
      const cur = byUrl.get(h.url);
      if (cur) {
        cur.hits += 1;
        cur.score = Math.max(cur.score, h.score);
      } else byUrl.set(h.url, { ...h, hits: 1 });
    }
  const ranked = [...byUrl.values()].sort((a, b) => b.hits + b.score - (a.hits + a.score));
  const official = ranked.filter((h) => isOfficial(h.url)).slice(0, 5);
  const others = ranked.filter((h) => !isOfficial(h.url)).slice(0, official.length >= 3 ? 2 : 4);
  const chosen = [...official, ...others];
  yield { type: "log", message: `${byUrl.size} results from ${queries.length + 1} searches (one pinned to ${pinned.join(", ")}). Reading ${official.length} official and ${others.length} community pages.` };
  if (!chosen.length) {
    yield { type: "error", message: `No sources found for ${name}. Try the app's website instead of its name.` };
    return null;
  }

  // ---- read
  yield { type: "stage", stage: "read", message: "Reading pages and keeping the parts about OAuth setup and approval" };
  const pages = await extractPages(chosen.map((c) => c.url));
  const sources: Source[] = [];
  const pageText = new Map<string, string>();
  const seen = new Set<string>();
  for (const c of chosen) {
    const p = pages.find((x) => x.url === c.url);
    const text = p ? trimPage(p.text) : trimPage(c.content);
    if (text.length < 150) continue;
    const sig = text.slice(0, 400);
    if (seen.has(sig)) continue;
    seen.add(sig);
    const s: Source = { id: `S${sources.length + 1}`, url: c.url, title: c.title || hostOf(c.url), official: isOfficial(c.url) };
    sources.push(s);
    pageText.set(s.id, (p?.text ?? c.content));
    yield { type: "source", source: s };
  }

  // ---- extract
  yield { type: "stage", stage: "extract", message: `Extracting facts with exact quotes from ${sources.length} pages` };
  const facts: Fact[] = [];
  let dropped = 0;
  const system = `You extract facts about registering an OAuth app (developer app) with ${name} and getting it approved for real users. Use ONLY the page text given. Every fact needs a "quote" copied word for word from the page, 8 to 40 words, no paraphrase. Ignore facts unrelated to ${name}'s developer app setup, review, scopes, limits or redirect URIs.
Only extract facts about apps registered on ${name}'s own developer platform. If the page explains how to set up OAuth with a different provider (for example configuring Google or Microsoft sign in inside ${name}), return {"facts":[]}.
Set a signal only when the page says the step is required before other people can use the app. If the page says a step is not required, use signal none. If a review only applies to a marketplace, directory or store listing, or only to certain scopes, say so in the claim.
Return JSON: {"facts":[{"topic":one of ${JSON.stringify(TOPICS)},"signal":one of ${JSON.stringify(SIGNALS)},"claim":"one plain sentence","quote":"exact text","days_min":number|null,"days_max":number|null}]}
signal meanings: review_required = the provider must review or approve the app before public/production use; business_verification = verify a company/brand; security_assessment = third party security audit; partner_program = access only through a partner program or application; paid_account = needs a paid plan; test_user_cap = development/test mode limits who can sign in; test_token_expiry = tokens expire early in test mode; privacy_policy_required; domain_verification; https_redirect = redirect URI rules; none = anything else.
days_min/days_max only for review_time facts that state a duration (convert weeks to days). At most 8 facts. If the page has nothing relevant return {"facts":[]}.`;
  const perPage = await pool(sources, 3, async (s) => {
    try {
      llmCalls++;
      const { data } = await chatJson<{ facts: RawFact[] }>({
        system,
        user: `Page: ${s.title}\nURL: ${s.url}\n\n${trimPage(pageText.get(s.id)!)}`,
        size: "small",
        maxTokens: 1800,
      });
      return { s, facts: Array.isArray(data.facts) ? data.facts.slice(0, 8) : [] };
    } catch {
      return { s, facts: [] as RawFact[] };
    }
  });
  const own = new Set<string>([
    key,
    ...name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1),
    ...[...officialRoots].map((r) => r.split(".")[0]),
    ...(composio.slug ? [composio.slug.toLowerCase()] : []),
    ...(PARENT[key] ?? []),
  ]);
  const aboutOther = (claim: string) => {
    const words = new Set(claim.toLowerCase().split(/[^a-z0-9]+/));
    const named = PROVIDERS.filter((p) => words.has(p));
    return named.length > 0 && !named.some((p) => own.has(p)) && ![...own].some((w) => words.has(w));
  };
  let offTopic = 0;
  for (const { s, facts: raw } of perPage) {
    for (const r of raw) {
      if (!r || typeof r.claim !== "string") continue;
      if (aboutOther(r.claim)) {
        offTopic++;
        continue;
      }
      const ok = typeof r.quote === "string" && quoteFound(r.quote, pageText.get(s.id)!);
      if (!ok) dropped++;
      const f: Fact = {
        id: `F${facts.length + 1}`,
        topic: (TOPICS.includes(r.topic as Topic) ? r.topic : "gotcha") as Topic,
        signal: fixSignal(r.claim, (SIGNALS.includes(r.signal as Signal) ? r.signal : "none") as Signal),
        claim: r.claim.slice(0, 300),
        quote: typeof r.quote === "string" ? r.quote.slice(0, 400) : undefined,
        sourceId: s.id,
        evidence: ok ? "sourced" : "uncertain",
        daysMin: typeof r.days_min === "number" ? r.days_min : undefined,
        daysMax: typeof r.days_max === "number" ? r.days_max : undefined,
        note: ok ? (s.official ? undefined : "Community source, not the provider's own docs.") : "The quote could not be found on the page, so this is unconfirmed.",
      };
      facts.push(f);
      yield { type: "fact", fact: f };
    }
  }
  if (composio.redirectUri) {
    const f: Fact = {
      id: `F${facts.length + 1}`,
      topic: "redirect",
      signal: "none",
      claim: `If you connect this app through Composio, add Composio's callback URL to your OAuth app's allowed redirect URIs: ${composio.redirectUri}`,
      quote: `oauth_redirect_uri default: ${composio.redirectUri}`,
      sourceId: "COMPOSIO",
      evidence: "sourced",
    };
    facts.push(f);
  }
  const verified = facts.filter((f) => f.evidence !== "uncertain").length;
  yield { type: "log", message: `${verified} facts verified against page text, ${dropped} dropped to "uncertain" because the quote was not on the page.${offTopic ? ` ${offTopic} skipped because they were about a different provider.` : ""}` };

  // ---- score
  yield { type: "stage", stage: "score", message: "Scoring difficulty and time with fixed rules" };
  const officialIds = new Set(sources.filter((s) => s.official).map((s) => s.id).concat("COMPOSIO"));
  const { difficulty, time } = scoreGuide(facts, officialIds);
  yield { type: "log", message: `Difficulty ${difficulty.level}. Hands on ${time.handsOn}. Approval wait ${time.approvalWait}.` };

  // ---- write
  yield { type: "stage", stage: "write", message: "Writing the guide from verified facts only" };
  const factList = facts
    .map((f) => `${f.id} [${f.evidence}${f.sourceId && sources.find((s) => s.id === f.sourceId)?.official === false ? ", community" : ""}] (${f.topic}) ${f.claim}`)
    .join("\n");
  llmCalls++;
  let written: {
    summary?: string;
    steps?: { text: string; detail?: string; who?: string; factIds?: string[] }[];
    blockers?: { text: string; factIds?: string[] }[];
    nuances?: { text: string; factIds?: string[] }[];
    agentCan?: string[];
    youDo?: string[];
    openQuestions?: string[];
  } = {};
  const writeOnce = (offset: number) =>
    chatJson<typeof written>({
      offset,
      size: "large",
      maxTokens: 3500,
      system: `You write a practical guide for a developer who must register an OAuth app with ${name} and get it approved so their AI agent's users can connect ${name}. Write plain, direct sentences for developers. Use ONLY the facts provided and cite their ids in factIds. If you add a step that no fact supports, give it factIds [] (it will be shown as uncertain). Never invent numbers, prices, or durations. Prefer facts marked sourced over uncertain ones, and official sources over community ones. If two facts disagree (for example different user caps or review times), say so plainly in nuances and add it to openQuestions.
"who" for each step: "agent" if an AI agent with a browser or API could do it for the developer (finding the right settings page, filling redirect URIs and scopes, drafting a privacy policy or scope justification text, checking the config, testing the connection); "you" if it needs the developer's own login, 2FA, legal or business identity, payment, or submitting for review; "both" if the agent prepares and the developer confirms.
Return JSON: {"summary":"2 to 3 sentences: what this takes and the main catch","steps":[{"text":"short imperative step","detail":"1 to 2 sentences","who":"agent|you|both","factIds":["F1"]}],"blockers":[{"text":"something that can stop or delay approval","factIds":[]}],"nuances":[{"text":"limits, test mode rules, scope tiers, gotchas","factIds":[]}],"agentCan":["..."],"youDo":["..."],"openQuestions":["what the sources did not settle"]}
Give 5 to 9 steps in order, from creating the developer account to going live. Up to 5 blockers, up to 6 nuances, 3 to 5 agentCan, 3 to 5 youDo, up to 4 openQuestions.`,
      user: `App: ${name}${website ? ` (${website})` : ""}
Composio: ${composio.found ? (composio.managedOAuth ? "has a managed OAuth app" : composio.oauthSupported ? "supports OAuth, bring your own app" : `uses ${composio.authModes.join(", ")}`) : "not in catalog"}
Difficulty (fixed by rules): ${difficulty.level}. ${difficulty.why.join(" ")}
Time: hands on ${time.handsOn}; approval wait ${time.approvalWait}.

Facts:
${factList}`,
    });
  const cited = (w: typeof written) =>
    (w.steps ?? []).filter((x) => (x.factIds ?? []).some((i) => facts.some((f) => f.id === i))).length;
  try {
    const first = await writeOnce(0);
    written = first.data;
    // A guide whose steps cite no facts would show as all "uncertain". Retry once on a different model.
    const steps = written.steps ?? [];
    if (steps.length && cited(written) < steps.length / 2) {
      yield { type: "log", message: `Only ${cited(written)} of ${steps.length} steps cited a fact (${first.model}). Rewriting with another model.` };
      llmCalls++;
      const second = await writeOnce(1).catch(() => null);
      if (second && cited(second.data) > cited(written)) written = second.data;
    }
  } catch (e) {
    yield { type: "log", message: `Writer failed (${(e as Error).message}). Showing the facts without a written summary.` };
  }

  const factById = new Map(facts.map((f) => [f.id, f]));
  const evOf = (ids: string[]): Evidence => {
    const fs = ids.map((i) => factById.get(i)).filter(Boolean) as Fact[];
    if (fs.some((f) => f.evidence === "tested")) return "tested";
    if (fs.some((f) => f.evidence === "sourced")) return "sourced";
    return "uncertain";
  };
  const item = (x: { text: string; detail?: string; who?: string; factIds?: string[] }): GuideItem => {
    const ids = (x.factIds ?? []).filter((i) => factById.has(i));
    return {
      text: String(x.text ?? "").slice(0, 200),
      detail: x.detail ? String(x.detail).slice(0, 500) : undefined,
      who: x.who === "agent" || x.who === "you" || x.who === "both" ? x.who : undefined,
      factIds: ids,
      evidence: evOf(ids),
    };
  };

  if (composio.found) sources.push({ id: "COMPOSIO", url: `https://docs.composio.dev/toolkits/${composio.slug}`, title: `Composio toolkit API: ${name}`, official: true });
  sources.push({ id: "COMPOSIO-DOCS", url: COMPOSIO_REASONS_URL, title: "Composio docs: managed app vs your own app", official: true });

  const needOwnApp = !composio.found
    ? { verdict: `Composio does not list ${name}, so you would register your own OAuth app with ${name} and build a custom integration.`, reasons: [] }
    : composio.managedOAuth
      ? { verdict: `Not to get started. Composio already has a managed OAuth app for ${name}, so your users can connect today. Register your own app when any of these apply:`, reasons: OWN_APP_REASONS }
      : composio.oauthSupported
        ? { verdict: `Yes. Composio has no managed OAuth app for ${name}. Register your own, then paste its client ID and secret into a Composio auth config.`, reasons: [] }
        : { verdict: `Composio connects ${name} with ${composio.authModes.join(", ") || "non OAuth auth"}, so users paste credentials instead. You only need an OAuth app if you build the integration yourself.`, reasons: [] };

  const guide: Guide = {
    slug: slugify(composio.slug ?? name),
    appName: name,
    input,
    mode: "live",
    generatedAt: new Date().toISOString(),
    summary: written.summary ?? "",
    composio,
    needOwnApp,
    difficulty,
    time,
    blockers: (written.blockers ?? []).map(item),
    steps: (written.steps ?? []).map(item),
    nuances: (written.nuances ?? []).map(item),
    agentCan: (written.agentCan ?? []).map(String),
    youDo: (written.youDo ?? []).map(String),
    openQuestions: (written.openQuestions ?? []).map(String),
    facts,
    sources,
    stats: {
      searches: queries.length + 1,
      pagesRead: pages.length,
      llmCalls,
      seconds: Math.round((Date.now() - t0) / 1000),
      droppedQuotes: dropped,
    },
  };
  yield { type: "done", guide };
  return guide;
}
