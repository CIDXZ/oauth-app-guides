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
    time: { handsOn: "10 to 20 minutes", approvalWait: "none", waitEvidence: "tested", basis: "No review to distribute (tested). An optional Slack Marketplace listing can take up to about 10 weeks." },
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
      { evidence: "tested", topic: "step", claim: "Registering the app took under a minute: name, homepage URL, optional description and redirect URIs. The Client ID appeared as soon as the app was saved, with no review.", nuance: false },
      { evidence: "tested", topic: "gotcha", claim: "The client secret is not created with the app. You click \"Generate a new client secret\" on the app page, and it is shown only once.", nuance: true },
      { evidence: "tested", topic: "scopes", claim: "The app settings have no scope list. Scopes come from the authorize request, so they are chosen in Composio. Composio's default GitHub request was repo, user, gist, notifications, project, workflow and codespace, which includes full access to private repositories.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "\"Expire user access tokens\" is ticked by default on new apps. Our token expired after 8 hours (expires_in 28800) and came with a refresh token, which Composio stored. You can opt out under Optional features.", nuance: true },
      { evidence: "tested", topic: "redirect", claim: "With Composio's redirect URL registered, the full flow worked: Composio built the authorize link (with PKCE), we approved it, the connection became ACTIVE, and a test call through Composio returned the right GitHub user.", nuance: false },
      { evidence: "tested", topic: "gotcha", claim: "The consent screen warns users that the app is \"Not owned or operated by GitHub\", was \"Created less than a day ago\" and has \"Fewer than 10 GitHub users\". It also lists each organization with a Request button, so org data stays hidden until an org owner approves.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "The Authorize button stays disabled until it has been scrolled into view, as protection against clickjacking. A browser agent approving on the user's behalf has to scroll first, and the user should normally click it themselves.", nuance: true },
    ],
    checks: [
      { evidence: "tested", note: "Created a test OAuth app on 8 Dec 2026, connected it to Composio as a custom auth config, authorized it, made a test API call through Composio, then deleted the app, the auth config and the connection. About 5 minutes in total." },
      { evidence: "tested", note: "Corrected: the agent's draft had a step to define scopes in the app. GitHub OAuth apps have no scope setting; scopes are set in the authorize request, which Composio builds. The draft's final step, deploying the app to production, does not exist on GitHub either: the app works as soon as it is saved." },
      { evidence: "tested", note: "Updated: the docs say expiring tokens become mandatory on 5 January 2027. In our test they were already on by default, with 8 hour tokens and a refresh token." },
      { evidence: "sourced", note: "Hand checked against GitHub Docs on 8 Dec 2026. Confirmed: no approval step in registration, up to 10 callback URLs, 100 apps per owner, and org owners can restrict access." },
    ],
    summary: "GitHub OAuth apps are fully self serve. We registered one, connected it to Composio and made a real API call in about 5 minutes with no review. Scopes are chosen in the authorize request (Composio's defaults include full private repo access), new apps issue 8 hour tokens with refresh tokens, and an organization's data stays hidden until one of its owners approves your app.",
    steps: [
      { text: "Open Settings, Developer settings, OAuth Apps, New OAuth app", detail: "Register it under an organization instead if a team should own it.", who: "you", factIds: ["T1", "H4"] },
      { text: "Fill in the name, homepage URL and Composio's redirect URL", detail: "https://backend.composio.dev/api/v1/auth-apps/add. You can add up to 10 redirect URLs. Leave wildcard matching off.", who: "agent", factIds: ["T1", "H1", "F19", "F5"] },
      { text: "Register the app and copy the Client ID", detail: "It appears immediately, with no review.", who: "you", factIds: ["T1"] },
      { text: "Generate a client secret and copy it right away", detail: "GitHub shows it only once.", who: "you", factIds: ["T2"] },
      { text: "Leave token expiry on", detail: "Tokens last 8 hours and Composio refreshes them. Expiring tokens become mandatory for new apps on 5 January 2027.", who: "you", factIds: ["T4", "H3"] },
      { text: "Create a Composio auth config with the ID and secret", detail: "Choose the scopes here. GitHub has no scope setting on the app, and Composio's defaults include full private repo access.", who: "agent", factIds: ["T3", "T5", "F8"] },
      { text: "Approve the connection in the browser", detail: "Scroll to the Authorize button. Request access for any organization whose repositories the agent needs.", who: "you", factIds: ["T6", "T7", "H2"] },
      { text: "Check the connection with a test call", detail: "For example, fetch the authenticated user through Composio.", who: "agent", factIds: ["T5"] },
    ],
    blockers: [
      { text: "The redirect URI in the request must match a registered callback URL.", factIds: ["F5", "F14", "T5"] },
      { text: "Organizations that restrict OAuth apps hide their data until an owner approves your app.", factIds: ["H2", "T6"] },
      { text: "Without the right scopes in the auth config, the token can only read public data.", factIds: ["F7", "T3"] },
    ],
    difficulty: { level: "Easy", why: ["Self serve registration with credentials in under a minute (tested).", "A working Composio connection in about 5 minutes with no review (tested).", "Org data may need an org owner's approval."] },
    time: { handsOn: "5 to 10 minutes", approvalWait: "none", waitEvidence: "tested", basis: "Tested: app, secret and a working Composio connection in about 5 minutes with no review. An organization owner's approval, if needed, depends on that owner." },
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
      { evidence: "tested", topic: "requirement", claim: "The create app form requires an app name, a LinkedIn Page and a logo, and you must agree to the API Terms of Use. A privacy policy URL is optional at this stage.", nuance: true },
      { evidence: "tested", topic: "requirement", claim: "The LinkedIn Page cannot be a personal profile. Individual developers must instead select the default Company page that LinkedIn assigns to the API products open to individuals.", nuance: true },
      { evidence: "tested", topic: "gotcha", claim: "Searching for a page in the form shows several look alike pages (for example \"LinkedIn Developer\" and \"Linkedin-Developers\"), and the form does not mark which one is LinkedIn's default page. Check the exact page name in LinkedIn's docs first, because the choice cannot be changed.", nuance: true },
      { evidence: "sourced", topic: "review", claim: "The super admin of the LinkedIn Page you pick must approve linking the app to that page, and has 30 days to do so.", quote: "Your page super admin has 30 days to approve the request to associate an app with a LinkedIn Page.", url: "https://www.linkedin.com/help/linkedin/answer/102672", title: "LinkedIn Help: Associate an app with a LinkedIn Page", nuance: true },
      { evidence: "sourced", topic: "gotcha", claim: "An app is tied to its LinkedIn Page for good. After a rebrand, merger or page shutdown you have to create new apps.", quote: "Apps are permanently associated with a specific LinkedIn Page and cannot be transferred to another page.", url: "https://www.linkedin.com/help/linkedin/answer/102672", title: "LinkedIn Help: Associate an app with a LinkedIn Page", nuance: true },
    ],
    checks: [
      { evidence: "sourced", note: "Hand checked against LinkedIn's docs on learn.microsoft.com (updated May and June 2026) on 8 Dec 2026." },
      { evidence: "tested", note: "Opened LinkedIn's create app form on 8 Dec 2026 and stopped before saving, so no app or page was created. Confirmed a LinkedIn Page and a logo are required and a privacy policy URL is optional at creation." },
      { evidence: "sourced", note: "Resolved: several guides say every app must be verified by a Company Page admin. LinkedIn's help page confirms the page's super admin approves the link (within 30 days), and the form shows individual developers use LinkedIn's default page instead." },
      { evidence: "sourced", note: "Kept Gated: sign in and posting are self serve, but anything beyond that needs LinkedIn's approval." },
      { evidence: "uncertain", note: "The agent's steps mention a \"Plus tier\" from community guides. We could not confirm that name on LinkedIn's own pages." },
      { evidence: "uncertain", note: "Whether http://localhost redirect URLs are allowed is still not confirmed. Checking needs a saved app, which we chose not to create on a personal account." },
      { evidence: "sourced", note: "Corrected: the agent's draft steps included applying for a \"Plus tier\" that we could not find on LinkedIn's pages. The steps below were rewritten from the form and LinkedIn's own docs." },
    ],
    steps: [
      { text: "Create the app in the LinkedIn Developer Portal", detail: "You need an app name, a LinkedIn Page and a logo, and must accept the API Terms of Use. The privacy policy URL can wait.", who: "you", factIds: ["T1"] },
      { text: "Pick the LinkedIn Page carefully", detail: "Use your company's page, or LinkedIn's default page if you are an individual developer. Several look alike pages show up in search, and the choice is permanent.", who: "you", factIds: ["T2", "T3", "H5"] },
      { text: "Get the page's super admin to approve the link", detail: "They have 30 days. If you are the super admin, approve it yourself.", who: "you", factIds: ["H4"] },
      { text: "Add Composio's redirect URL in the Auth tab", detail: "It must be an absolute URL.", who: "agent", factIds: ["H3", "F41"] },
      { text: "Add the self serve products", detail: "Sign In with LinkedIn using OpenID Connect and Share on LinkedIn, from the Products tab.", who: "you", factIds: ["H1"] },
      { text: "Apply for any other product your agent needs", detail: "Marketing, Sales and Talent APIs need LinkedIn's approval, often through a partner program. Expect to make a business case.", who: "you", factIds: ["H2"] },
      { text: "Paste the client ID and secret into a Composio auth config", detail: "Only if you use your own app instead of Composio's managed LinkedIn app.", who: "agent", factIds: ["F41"] },
    ],
    blockers: [
      { text: "The LinkedIn Page's super admin has not approved the app within 30 days.", factIds: ["H4"] },
      { text: "Products beyond sign in and sharing are refused without a convincing business case or partner status.", factIds: ["H2"] },
      { text: "The wrong page was picked. Apps cannot be moved to another page.", factIds: ["H5", "T3"] },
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
