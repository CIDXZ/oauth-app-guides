# OAuth app setup guides

Live: https://oauth-app-guides-lemon.vercel.app

A developer building an agent types an app name or website and gets a shareable guide that answers, in this order:

1. **Do I even need my own OAuth app?** Checked live against Composio's toolkit API. If Composio already manages an OAuth app for this provider, you can connect users today, and the guide lists the five reasons you would still want your own (consent screen branding, custom scopes, shared rate limits, faster triggers, custom instances).
2. **How hard is it?** Easy, Medium, Hard, or Gated (partner program or business approval).
3. **How long?** Hands on time and approval wait, shown separately, because the wait is what surprises people.
4. **What can block me?** Business verification, restricted scopes, security assessments, user caps in test mode, HTTPS rules.
5. **The steps**, each marked "Agent can do", "You do", or "Agent prepares, you confirm".
6. **Evidence on every claim**: Tested (tried in a real setup attempt), Sourced (a quote supporting it was found word for word on the linked page), or Uncertain.

The library has six guides chosen for different setup challenges: GitHub (easy, tested end to end with Composio), Slack (easy, tested; review only for an optional Marketplace listing), Gmail (hard, tested; restricted scopes and a security assessment), X (paid per API call), Spotify (gated to registered businesses with 250k users), LinkedIn (gated by partner approval).

## How the agent works

The research agent is a fixed pipeline run by code, not a free roaming agent. A free model (Groq free tier) is reliable when each call has one small job.

| Stage | What happens | Model? |
|---|---|---|
| Resolve | Look the app up in Composio's toolkit API: managed OAuth or not, auth modes, default redirect URI, docs domain | no |
| Search | 5 Tavily searches (setup, review, scopes, production access, developer reports) plus 1 search pinned to the provider's own domains | no |
| Read | Extract up to 7 pages (official first), keep only paragraphs about OAuth setup and approval (about 1,500 tokens each) | no |
| Extract | One small model call per page: facts as JSON, each with an exact quote and a signal (review required, security assessment, partner program, paid account, test user cap, ...) | yes, small |
| Verify | Code checks every quote appears on the page. If not, the fact is kept but marked Uncertain | no |
| Score | Fixed rules turn verified signals into difficulty and time. Community sources only count if two agree | no |
| Write | One larger model call writes the guide only from the fact list, citing fact ids. If most steps cite nothing, it retries on another model | yes, large |

Every stage streams to the page, so you can watch the agent work. A guide takes about 10 to 40 seconds. Guides are saved and get a share link (`/g/<app>`), and can be copied as Markdown. A live run of an app that is already in the library is saved as `/g/<app>-live` and links to the checked version.

## How the guidance was checked

- **Setup attempts** ([docs/setup-attempts.md](docs/setup-attempts.md)): I created a real GitHub OAuth app and connected it to Composio end to end (authorized, then made a test API call), a real Slack app, and a real Google Cloud OAuth client with a restricted Gmail scope. For LinkedIn I filled in the real create app form up to the save button, without saving. All of this was done with browser automation on my own accounts. The Slack app and the Google project are still in test mode, and the GitHub app has been deleted.
- **Hand checks**: every library guide's key claims were checked against the provider's official pages. The results are on each guide under "What we checked by hand".
- **Spot check of live guides**: ran the live agent on six apps reviewers are likely to try (Notion, HubSpot, Salesforce, Discord, Jira, Microsoft Outlook) and checked every rating against the facts behind it. This found five scoring bugs and one lookup bug, listed below. After the fixes, the first two runs (re-scored) and a fresh third run all give the same ratings, even though they read different pages. Notion, Salesforce, Discord, Jira and Outlook are Easy, and HubSpot is Medium (domain verification). `scripts/rescore.mts` re-applies the rules to saved guides, so rule changes can be compared on the same evidence.
- **Library build**: `scripts/build-library.mts` combines the agent's draft with the tested facts, the hand checked facts and the corrections, then scores the result with the same rules as live guides.

### What I learned and corrected

| App | Agent said | Reality | How found |
|---|---|---|---|
| Slack | Hard; every app needs a two stage review and 10 active workspaces | No review to let any workspace install your app. Review is only for an optional Marketplace listing | Setup attempt |
| Slack | Redirect URLs must be HTTPS | Slack saves http://localhost fine, but then blocks public distribution until you remove it | Setup attempt |
| Slack | (first draft) steps cited no facts, one invented "10 to 12 months" | Labels showed every step as Uncertain. Added the writer retry | Review of draft |
| Gmail | Approval wait up to 12 months | 12 months is Google's yearly re-assessment interval, not a wait. Scoring now ignores renewal intervals | Review of draft |
| Gmail | (not found) | Test user cap of 100 is counted over the app's lifetime; uploading a logo forces verification; client secret is shown only once | Setup attempt |
| GitHub | One callback URL | Up to 10. Also, new apps get only expiring tokens from 5 Jan 2027 | Official docs |
| GitHub | Define scopes in the app, then deploy it to production | The app has no scope setting (Composio sets scopes in the authorize request) and no production step. Expiring 8 hour tokens are already the default | Setup attempt |
| LinkedIn | Apply for a "Plus tier"; unclear if a Company Page is needed | No Plus tier found on LinkedIn's pages. A LinkedIn Page is required and its super admin approves the app within 30 days; individuals pick LinkedIn's default page, and the choice is permanent | Create app form and LinkedIn Help |
| Spotify | 5 or 25 user cap (sources disagreed) | 5 users; 25 is the Client ID limit. Since May 2025 only registered businesses with 250k+ monthly users can go live | Official docs |
| X | Easy, approval within hours | Pay per API call with no free tier. Raised to Medium | Official docs |
| Composio | Callback `/api/v1/auth-apps/add` | Composio's white labeling page recommends `/api/v3/toolkits/auth/callback` and calls the v1 path legacy but supported. Guides show what Composio's API returns for each toolkit. My GitHub test used the v1 path and connected fine | Docs comparison |

### Rule fixes from the live spot check

| Bug | Example | Fix |
|---|---|---|
| A sentence saying a step is not required counted as that step | Notion: "Marketplace submission or review is not required" made Notion Medium | Negated claims never count |
| Optional listing reviews counted as required | HubSpot Marketplace and Discord App Directory reviews made them Hard and Gated | Listing reviews are shown as optional and do not change the rating or the wait |
| Approvals that only apply to special scopes, large apps, yearly renewal or suspended apps counted as the normal path | Discord "certain scopes", "apps with 10,000 or more users"; Salesforce "to restore a suspended app" | Shown as caveats, not the rating |
| Facts about a different provider | Jira: a page about connecting Jira to Google gave "Google verification, may have to pay" | Extraction skips pages about other providers, and facts naming only another provider are dropped |
| Other AI generated guides used as sources | Two `*.vercel.app` guide sites were cited for Notion | App hosting domains are excluded from search results |
| Composio lookup missed renamed toolkits | "Microsoft Outlook" is `outlook` in Composio | Falls back to single words, exact matches only |

Early runs also counted third party sites as "official" (twitterapi.io, a user's GitHub repo, X's community forum). Official now means the provider's own domain or docs domain, and never forum or user content paths.

## Key decisions

- **Start with "do you need your own app"**. Composio manages OAuth for many apps, so the most useful first answer is often "not yet". Generic setup guides do not answer it.
- **Rules decide difficulty, not the model.** The same evidence always gives the same rating, and every rating lists its reasons.
- **Evidence labels are computed, never written by the model.** A step is Sourced only if it cites a fact whose quote was found on the page.
- **A free model with a tight pipeline** instead of a frontier model with freedom. Small calls, quotes checked in code, model rotation across Groq's free models to stay inside 8k tokens per minute each.
- **Separate hands on time from waiting time.** A Gmail integration is a few hours of work and possibly weeks of waiting; one number hides that.

## Limitations

- Only GitHub, Slack and Google were set up for real, and LinkedIn up to the save button. Spotify and X would need paid accounts, and LinkedIn's gated products need a business case.
- Live guides depend on what search finds. Two runs can read different pages and give slightly different facts. Library guides are the checked versions. Example: a live run for Slack still rates it Medium, because Slack's Marketplace review guide gives review times in sentences that never say "Marketplace", so the rules cannot tell the review is optional. The tested library guide (Easy) is linked from that page.
- Quote checking proves a sentence is on the page, not that the model read it correctly, and not that the written steps say only what their facts say. Signals from a single community source do not change the rating.
- Review times are rarely published by providers. When no source gives one, the guide says it is an estimate and marks it Uncertain.
- The agent researches and plans the setup; it does not log into your provider account. The setup attempts show where an agent with a browser could take over (creating the app, redirect URIs, scopes) and where you must (login, 2FA, legal agreement, business details, submitting for review).
- Free tiers: Tavily 1,000 credits a month (about 8 per guide), Groq 1,000 requests a day per model. A simple per IP cooldown protects them.

## Run it locally

```bash
npm install
# .env.local
# GROQ_API_KEY=...        free at console.groq.com
# TAVILY_API_KEY=...      free at tavily.com
# COMPOSIO_API_KEY=...    free at composio.dev (optional; without it every app is treated as "not in catalog")
# BLOB_READ_WRITE_TOKEN=  optional; without it guides are saved to .data/
npm run dev
```

Command line run: `npx tsx --env-file=.env.local scripts/run.mts "Calendly"` writes `out/<app>.json`. Rebuild the library with `npx tsx scripts/build-library.mts`.

Stack: Next.js 16 on Vercel, Groq (gpt-oss-20b, gpt-oss-120b, qwen3.8-27b), Tavily search and extract, Jina Reader as fallback, Composio toolkit API, Vercel Blob for share links.
