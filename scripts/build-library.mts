// Builds the library: takes agent drafts from out/, adds our setup attempts (tested) and hand checks
// (sourced from official pages), applies corrections, and writes data/library/*.json.
import { readFileSync, writeFileSync } from "node:fs";
import { scoreGuide } from "../lib/score.ts";
import type { Evidence, Fact, Guide, GuideItem, Level, Signal, Source, Topic } from "../lib/types.ts";

const ATTEMPTS = "https://github.com/CIDXZ/oauth-app-guides/blob/main/docs/setup-attempts.md";
const CHECKED = "2026-12-08T12:00:00.000Z";

interface Add {
  claim: string;
  evidence: "tested" | "sourced";
  topic: Topic;
  signal?: Signal;
  quote?: string;
  url?: string;
  title?: string;
  daysMin?: number;
  daysMax?: number;
  nuance?: boolean;
}
interface Patch {
  slug: string;
  add: Add[];
  checks: { note: string; evidence: Evidence }[];
  difficulty?: { level: Level; why: string[] };
  time?: Guide["time"];
  open?: string[];
  summary?: string;
  steps?: { text: string; detail?: string; who?: "agent" | "you" | "both"; factIds: string[] }[];
  blockers?: { text: string; factIds: string[] }[];
}

const PATCHES: Patch[] = [
  {
    slug: "slack",
    add: [
      { evidence: "tested", topic: "step", claim: "Creating the app and getting a client ID and secret took about 2 minutes. Both appear right away under Basic Information, with no review.", nuance: true },
      { evidence: "tested", topic: "redirect", signal: "https_redirect", claim: "Slack saves an http://localhost redirect URL without complaint, but the Public Distribution checklist then says \"We require apps that are distributed to use HTTPS\". Removing the localhost URL cleared it.", nuance: true },
      { evidence: "tested", topic: "review", claim: "Public distribution (any workspace can install) is a 4 item checklist with no review: features, redirect URLs, no hard coded tokens, HTTPS. Only a Slack Marketplace listing goes through Slack's review. We did not activate distribution.", nuance: true },
      { evidence: "tested", topic: "scopes", claim: "Adding the bot scope chat:write under OAuth & Permissions worked immediately, with no approval.", nuance: false },
      { evidence: "tested", topic: "gotcha", claim: "Slack's create dialog offers \"With a coding agent\" and \"Paste a manifest\" options, so an agent can produce the whole app config. In our automated attempt the pasted manifest was not picked up and the app was created with the default name, so an agent should verify the result after creating.", nuance: true },
    ],
    checks: [
      { evidence: "tested", note: "Created a test app in a sandbox workspace on 8 Dec 2026, added Composio's redirect URL and the chat:write scope, and walked the Public Distribution checklist without activating it." },
      { evidence: "tested", note: "Corrected: the agent rated Slack Hard because one blog says sensitive scopes need a security review. For a normal integration (public distribution, standard scopes) there is no review at all. Review only applies to Marketplace listing, which Composio users do not need." },
      { evidence: "sourced", note: "Kept from sources: Marketplace review can take up to 10 business days (preliminary) and up to 10 weeks (functional) for new apps." },
      { evidence: "tested", note: "Corrected: a community guide (F32) says standard scope apps must pass an App Directory review before public launch. Our attempt showed public distribution only needs the checklist." },
      { evidence: "tested", note: "Corrected: the agent's first draft described the Marketplace submission path (10 active workspaces, two stage review) as if every integration needed it, and none of its steps cited a fact, so all were shown as Uncertain. The steps below were rewritten from the test and the sourced facts." },
    ],
    summary: "Slack is self serve. You can create an app, get its client ID and secret, and let any workspace install it without a review. The catch is that public distribution requires HTTPS redirect URLs, and only the optional Slack Marketplace listing goes through Slack's review, which can take weeks.",
    steps: [
      { text: "Create an app at api.slack.com/apps", detail: "Start from scratch or paste a manifest, and pick a development workspace. Slack now also offers a coding agent setup option.", who: "both", factIds: ["T5", "T1"] },
      { text: "Copy the client ID and secret", detail: "They are on Basic Information as soon as the app exists.", who: "you", factIds: ["T1"] },
      { text: "Add Composio's redirect URL under OAuth & Permissions", detail: "Use HTTPS only. An http:// URL saves fine but blocks public distribution later.", who: "agent", factIds: ["T2", "F10", "F38"] },
      { text: "Add the bot scopes your agent needs", detail: "For example chat:write or channels:read. The app can do nothing beyond its scopes.", who: "both", factIds: ["T4", "F8"] },
      { text: "Paste the client ID and secret into a Composio auth config", detail: "Only needed if you use your own app instead of Composio's managed Slack app.", who: "you", factIds: ["F38"] },
      { text: "Activate Public Distribution", detail: "Complete the 4 item checklist so any workspace can install the app. No review is involved.", who: "you", factIds: ["T3", "T2"] },
      { text: "Optional: submit to the Slack Marketplace", detail: "Only if you want a public listing. It needs 10 active workspaces and a two stage review.", who: "you", factIds: ["F1", "F3", "F4"] },
    ],
    blockers: [
      { text: "Any http:// redirect URL blocks public distribution until you remove it.", factIds: ["T2"] },
      { text: "The redirect_uri your app sends must match a configured Redirect URL.", factIds: ["F11"] },
      { text: "Requesting a scope that is not approved makes installation fail with unapproved_scope.", factIds: ["F13"] },
      { text: "A Marketplace listing (optional) needs 10 active workspaces and can take up to 10 weeks to review.", factIds: ["F1", "F4"] },
    ],
    difficulty: {
      level: "Easy",
      why: [
        "Self serve app and credentials in minutes, no review (tested).",
        "Distributing to other workspaces is a checklist, not a review (tested).",
        "Only a Slack Marketplace listing is reviewed, which is optional.",
      ],
    },
    time: { handsOn: "10 to 20 minutes", approvalWait: "none for public distribution; Marketplace listing up to about 10 weeks if you want one", waitEvidence: "tested", basis: "Our setup attempt, plus Slack's Marketplace review guide for the optional listing." },
  },
  {
    slug: "gmail",
    add: [
      { evidence: "tested", topic: "test_mode", signal: "test_user_cap", claim: "In Testing status only listed test users can sign in. The console says the cap before verification is 100 users \"counted over the entire lifetime of the app\", so removed test users still count.", nuance: true },
      { evidence: "tested", topic: "scopes", signal: "security_assessment", claim: "Adding https://www.googleapis.com/auth/gmail.readonly in Data Access puts it under \"Your restricted scopes\". Restricted scopes need restricted scope verification and a security assessment before you can publish.", nuance: true },
      { evidence: "tested", topic: "review", signal: "review_required", claim: "Verification Center shows \"Verification is not required since your app is configured with a Testing publishing status\", so you can build and demo with up to 100 test users before any review.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "The Branding page warns that after you upload a logo you must submit the app for verification (unless it is internal or still in Testing). Skip the logo until you are ready to verify.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "The client secret is shown once when the OAuth client is created and cannot be viewed again later. Copy it into Composio immediately.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "The client form notes that new settings can take 5 minutes to a few hours to take effect, so a fresh redirect URI may fail at first.", nuance: true },
    ],
    checks: [
      { evidence: "tested", note: "Created Google Cloud project oauth-guide-test on 8 Dec 2026: configured Google Auth Platform (External, Testing), created a Web client with Composio's redirect URI, and added gmail.readonly." },
      { evidence: "tested", note: "Corrected: one draft gave an approval wait of \"up to 12 months\". That figure is Google's yearly re-assessment interval for restricted scopes, not a wait. The scoring rule now ignores renewal intervals." },
    ],
  },
  {
    slug: "github",
    add: [
      { evidence: "sourced", topic: "redirect", claim: "An OAuth app can have up to 10 callback URLs.", quote: "You can enter up to 10 callback URLs.", url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app", title: "GitHub Docs: Creating an OAuth app", nuance: true },
      { evidence: "sourced", topic: "gotcha", claim: "Organizations can restrict OAuth app access, so an org owner may have to approve your app before it can read that org's data.", quote: "users can request owner approval for OAuth apps they'd like to use", url: "https://docs.github.com/en/organizations/managing-oauth-access-to-your-organizations-data/about-oauth-app-access-restrictions", title: "GitHub Docs: OAuth app access restrictions", nuance: true },
      { evidence: "sourced", topic: "gotcha", claim: "From 5 January 2027, new GitHub Apps and OAuth apps on GitHub.com only get expiring user access tokens, so plan for refresh tokens.", quote: "Starting January 5, 2027, newly registered GitHub Apps and OAuth apps on GitHub.com will only support expiring user access tokens.", url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app", title: "GitHub Docs: Creating an OAuth app", nuance: true },
      { evidence: "sourced", topic: "requirement", claim: "A user or organization can own up to 100 OAuth apps.", quote: "A user or organization can own up to 100 OAuth apps.", url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app", title: "GitHub Docs: Creating an OAuth app", nuance: true },
    ],
    checks: [
      { evidence: "sourced", note: "Hand checked against GitHub Docs on 8 Dec 2026. Confirmed: no approval step in registration, 100 apps per owner, org owners can restrict access." },
      { evidence: "sourced", note: "Corrected: a source implied a single callback URL. GitHub now allows up to 10. Added the January 2027 expiring token change, which the agent did not find." },
      { evidence: "uncertain", note: "Not tested: the GitHub account was not signed in in our test browser, so this guide has no tested steps." },
    ],
  },
  {
    slug: "spotify",
    add: [
      { evidence: "sourced", topic: "test_mode", signal: "test_user_cap", claim: "Development mode allows up to 5 authenticated users.", quote: "Up to 5 authenticated Spotify users can use an app that is in development mode.", url: "https://developer.spotify.com/documentation/web-api/concepts/quota-modes", title: "Spotify: Quota modes", nuance: true },
      { evidence: "sourced", topic: "requirement", signal: "partner_program", claim: "Since 15 May 2025 extended quota (all users) is only for organizations, not individuals: a legally registered business with at least 250k monthly active users, applied for through a partner application.", quote: "as of May 15th 2025, Spotify only accepts applications from organizations (not individuals)", url: "https://developer.spotify.com/documentation/web-api/concepts/quota-modes", title: "Spotify: Quota modes", nuance: true },
      { evidence: "sourced", topic: "review_time", signal: "review_required", claim: "After the partner application is accepted, the extended quota review can take up to six weeks.", quote: "This review process can take up to six weeks.", url: "https://developer.spotify.com/documentation/web-api/concepts/quota-modes", title: "Spotify: Quota modes", daysMin: 0, daysMax: 42, nuance: true },
      { evidence: "sourced", topic: "requirement", signal: "paid_account", claim: "Development mode apps need the app owner to have an active Spotify Premium subscription (new apps since 11 Feb 2026, existing apps since 9 Mar 2026).", quote: "All Development Mode apps require the app owner to have an active Spotify Premium subscription.", url: "https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide", title: "Spotify: February 2026 migration guide", nuance: true },
    ],
    checks: [
      { evidence: "sourced", note: "Hand checked against Spotify's quota modes page and February 2026 migration guide on 8 Dec 2026." },
      { evidence: "sourced", note: "Corrected: sources disagreed on 5 vs 25 users. 5 is the development mode user cap; 25 is the number of Client IDs a developer may have (raised in July 2026)." },
      { evidence: "sourced", note: "Added: the May 2025 rule that only registered businesses with 250k+ monthly users can leave development mode. For most developers this makes Spotify effectively gated." },
    ],
    open: ["Whether Spotify grants exceptions below 250k monthly users for B2B tools is not stated anywhere we could find."],
  },
  {
    slug: "twitter",
    add: [
      { evidence: "sourced", topic: "cost", signal: "paid_account", claim: "The X API is pay per usage with no subscription and no ongoing free tier. Reading a post costs $0.005 and creating one $0.015; the only free money is one time credits after a first card purchase.", quote: "The X API uses pay-per-usage pricing. No subscriptions—pay only for what you use.", url: "https://docs.x.com/x-api/getting-started/pricing", title: "X API pricing", nuance: true },
      { evidence: "sourced", topic: "gotcha", claim: "New apps use OAuth 2.0 only; OAuth 1.0a is disabled for new apps and retires on 31 January 2027.", quote: "Newly created apps use OAuth 2.0 only", url: "https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code", title: "X: OAuth 2.0 authorization code flow", nuance: true },
      { evidence: "sourced", topic: "redirect", signal: "https_redirect", claim: "The callback URL must match exactly what is registered on the app.", quote: "you will need to have exact match validation for your callback URL", url: "https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code", title: "X: OAuth 2.0 authorization code flow", nuance: true },
    ],
    checks: [
      { evidence: "sourced", note: "Hand checked against docs.x.com on 8 Dec 2026." },
      { evidence: "sourced", note: "Corrected: the agent rated X Easy from community posts about instant developer approval. X now charges per API call with no free tier, so any real use needs a card and a budget. Rating raised to Medium." },
      { evidence: "uncertain", note: "Could not confirm on an official page that a Website URL is required in app settings, which several guides claim." },
    ],
    difficulty: { level: "Medium", why: ["App setup is self serve, but every API call is billed (pay per usage, no free tier).", "Callback URLs must match exactly."] },
    summary: "Creating an X app with OAuth 2.0 is self serve in the developer console, but the X API is now pay per use with no free tier, so you need a card and a budget before your agent makes real calls. Callback URLs must match exactly, and new apps are OAuth 2.0 only.",
  },
  {
    slug: "linkedin",
    add: [
      { evidence: "sourced", topic: "requirement", claim: "Sign In with LinkedIn using OpenID Connect and Share on LinkedIn are open permissions you add yourself from the Products tab.", quote: "may be added via self-service through the LinkedIn Developer Portal, under the Products tab on your application page", url: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access", title: "LinkedIn: Getting access", nuance: true },
      { evidence: "sourced", topic: "review", signal: "partner_program", claim: "Most other permissions, such as Marketing, Sales and Talent APIs, need explicit approval from LinkedIn, often through a partner program.", quote: "Most permissions and partner programs require explicit approval from LinkedIn.", url: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access", title: "LinkedIn: Getting access", nuance: true },
      { evidence: "sourced", topic: "redirect", signal: "https_redirect", claim: "Redirect URLs must be absolute URLs.", quote: "URLs must be absolute", url: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow", title: "LinkedIn: Authorization code flow", nuance: true },
    ],
    checks: [
      { evidence: "sourced", note: "Hand checked against LinkedIn's docs on learn.microsoft.com (updated May and June 2026) on 8 Dec 2026." },
      { evidence: "sourced", note: "Kept Gated: sign in and posting are self serve, but anything beyond that needs LinkedIn's approval." },
      { evidence: "uncertain", note: "The agent's steps mention a \"Plus tier\" from community guides. We could not confirm that name on LinkedIn's own pages." },
      { evidence: "uncertain", note: "Could not confirm on an official page that every app must be verified by a LinkedIn Company Page admin, which several guides state. Whether http://localhost redirects are allowed is also not stated." },
    ],
    summary: "Creating a LinkedIn app is self serve, and Sign In with LinkedIn and Share on LinkedIn can be added yourself from the Products tab. Almost everything else, such as the marketing, sales and talent APIs, needs LinkedIn's approval, often through a partner program, so plan for a business case and an uncertain wait.",
  },
];

for (const p of PATCHES) {
  const g = JSON.parse(readFileSync(`out/${p.slug}.json`, "utf8")) as Guide;
  if (g.slug === "twitter") g.appName = "X (Twitter)";
  const srcByUrl = new Map<string, Source>(g.sources.map((s) => [s.url, s]));
  const newNuances: GuideItem[] = [];
  let hasTest = false;
  for (const a of p.add) {
    let sourceId: string;
    if (a.evidence === "tested") {
      hasTest = true;
      sourceId = "TEST";
    } else {
      let s = srcByUrl.get(a.url!);
      if (!s) {
        s = { id: `H${g.sources.filter((x) => x.id.startsWith("H")).length + 1}`, url: a.url!, title: a.title ?? a.url!, official: true };
        g.sources.push(s);
        srcByUrl.set(s.url, s);
      }
      sourceId = s.id;
    }
    const f: Fact = {
      id: `${a.evidence === "tested" ? "T" : "H"}${g.facts.filter((x) => x.id[0] === (a.evidence === "tested" ? "T" : "H")).length + 1}`,
      topic: a.topic,
      signal: a.signal ?? "none",
      claim: a.claim,
      quote: a.quote,
      sourceId,
      evidence: a.evidence,
      daysMin: a.daysMin,
      daysMax: a.daysMax,
      note: a.evidence === "tested" ? "Seen in our own setup attempt." : "Added in the hand check.",
    };
    g.facts.push(f);
    if (a.nuance) newNuances.push({ text: a.claim, factIds: [f.id], evidence: a.evidence });
  }
  if (hasTest) g.sources.unshift({ id: "TEST", url: ATTEMPTS, title: "Our setup attempt, 8 Dec 2026 (notes)", official: true });
  g.nuances = [...newNuances, ...g.nuances];
  const ev = (ids: string[]): Evidence => {
    const fs = ids.map((i) => g.facts.find((f) => f.id === i)).filter(Boolean) as Fact[];
    if (ids.length && fs.length !== ids.length) throw new Error(`${p.slug}: unknown fact id in ${ids.join(",")}`);
    if (fs.some((f) => f.evidence === "tested")) return "tested";
    if (fs.some((f) => f.evidence === "sourced")) return "sourced";
    return "uncertain";
  };
  if (p.summary) g.summary = p.summary;
  if (p.steps) g.steps = p.steps.map((x) => ({ ...x, evidence: ev(x.factIds) }));
  if (p.blockers) g.blockers = p.blockers.map((x) => ({ ...x, evidence: ev(x.factIds) }));
  const officialIds = new Set(g.sources.filter((s) => s.official).map((s) => s.id));
  const scored = scoreGuide(g.facts, officialIds);
  g.difficulty = p.difficulty ?? scored.difficulty;
  g.time = p.time ?? scored.time;
  g.checks = p.checks;
  g.openQuestions = [...(p.open ?? []), ...g.openQuestions];
  g.mode = "library";
  g.generatedAt = CHECKED;
  writeFileSync(`data/library/${g.slug}.json`, JSON.stringify(g, null, 2));
  console.log(g.slug, g.difficulty.level, "|", g.time.handsOn, "|", g.time.approvalWait, "| facts", g.facts.length);
}
