# Setup attempts (8 Dec 2026)

These are the real setup attempts behind every "Tested" label in the library. They were run with a browser automation agent (Playwright) on my own accounts. Nothing was published. The Slack app and the Google project are still in test mode and will be deleted after review; the GitHub app was deleted right after its test, and no LinkedIn app was saved.

## Slack (sandbox workspace)

| Step | What happened |
|---|---|
| Create app | api.slack.com/apps offers templates, "From scratch", "Paste a manifest", and a new "With a coding agent" option that points to a setup prompt. Took about 2 minutes end to end. |
| Manifest | The pasted manifest (name, bot scopes, Composio redirect URL) was not picked up when set programmatically, and the app was created with the default name "Demo App". An agent creating Slack apps should read the config back after creating it. |
| Credentials | Client ID, Client Secret and Signing Secret were available immediately under Basic Information. No review. |
| Redirect URLs | Added `https://backend.composio.dev/api/v1/auth-apps/add`. Also saved `http://localhost:3000/callback` with no error. |
| Public distribution | Checklist: enable features, add redirect URLs, remove hard coded information, use HTTPS. With the localhost URL present, the HTTPS item said "We require apps that are distributed to use HTTPS". After deleting it, the item cleared. There is no review to distribute; only a Slack Marketplace listing is reviewed. Distribution was not activated. |
| Scopes | Added `chat:write` as a bot scope from OAuth & Permissions. |

What this changed in the guide: the agent rated Slack Hard because Slack's Marketplace pages describe a two stage review and a possible security review, and the draft read them as required for every app. For a normal integration there is no review at all, so the library rates it Easy and keeps the Marketplace review as an optional extra.

## Google (Gmail) (project `oauth-guide-test`)

| Step | What happened |
|---|---|
| Project | Created in Cloud Console. |
| Google Auth Platform | "Get started" wizard: app name, support email, audience (Internal or External), contact email, agree to the Google API Services User Data Policy. External apps "start in testing mode and will only be available to users you add to the list of test users". |
| Audience | Publishing status Testing. "Allowed user cap prior to app verification is 100, and is counted over the entire lifetime of the app." |
| Client | Web application client with Composio's redirect URI. The form has a new checkbox "Use this client for an AI-powered agent" and warns settings "may take 5 minutes to a few hours" to take effect. On creation: "You will no longer be able to view or download the client secret once you close this dialog." |
| Scopes | Adding `https://www.googleapis.com/auth/gmail.readonly` placed it under "Your restricted scopes". (My automated save of the scope did not persist; the classification was shown before saving.) |
| Verification | Verification Center: "Verification is not required since your app is configured with a Testing publishing status." |
| Branding | "After you upload a logo, you will need to submit your app for verification unless the app is configured for internal use only or has a publishing status of Testing." |

What this changed in the guide: confirmed Hard for Gmail (restricted scope), added the lifetime user cap, the logo trap, the one time secret, and corrected a draft that read Google's 12 month re-assessment interval as a 12 month wait.

## GitHub (personal account)

| Step | What happened |
|---|---|
| Register | Settings, Developer settings, OAuth Apps, New OAuth app. The form asks for a name, homepage URL, optional description and redirect URIs ("You may add up to 10 redirect URIs"), with options for wildcard matching, Device Flow and "Expire user access tokens", which was already ticked. Registering took about 10 seconds, and the Client ID was shown at once. |
| Secret | No secret exists until you click "Generate a new client secret". It is shown once ("You won't be able to see it again"). |
| Scopes | The app has no scope setting. Scopes come from the authorize request. |
| Token expiry | Optional features: "Access tokens will expire after 8 hours. A refresh token will be provided", with an Opt-out button. |
| Composio | Created a custom auth config through Composio's API with the client ID and secret, then a connection link. Composio redirected to GitHub with PKCE (S256) and the scopes repo, user, gist, notifications, project, workflow, codespace. |
| Consent | GitHub showed "Not owned or operated by GitHub", "Created less than a day ago" and "Fewer than 10 GitHub users", and a Request button for each organization. The Authorize button stayed disabled until it was scrolled into view. |
| Result | Composio's page said "Successfully connected". The account was ACTIVE with expires_in 28800 and a refresh token, and GITHUB_GET_THE_AUTHENTICATED_USER returned the right login. |
| Cleanup | Deleted the connection, the auth config and the GitHub app, which invalidates its tokens. |

What this changed in the guide: confirmed Easy with a tested, working Composio connection. It also removed the draft's "define scopes in the app" and "deploy to production" steps, which do not exist on GitHub, and showed that expiring tokens are already the default ahead of the January 2027 deadline.

## LinkedIn (create app form only)

I opened the real create app form on my personal account and stopped before saving, because saving ties an app to a LinkedIn Page for good.

| Step | What happened |
|---|---|
| Form | App name, LinkedIn Page, privacy policy URL, logo, and "I have read and agree to these terms" for the API Terms of Use. The page and the logo are required; the privacy policy URL is optional. |
| LinkedIn Page | "This cannot be a member profile page." For third party developers, "Verification can be done by a Page Admin." For individual developers, "API products available to individual developers have a default Company page associated with them and you must select that default Company page to proceed." |
| Page search | Typing "LinkedIn Developer" listed several look alike pages ("LinkedIn Developer", "Linkedin-Developers", "Linkedin Developer Testing", "LinkedIn Developers Page"). The form does not mark which is LinkedIn's default page. |
| Help page | "Your page super admin has 30 days to approve the request to associate an app with a LinkedIn Page." Apps "cannot be transferred to another page." |
| Result | No app was saved. The developer portal still shows "Ready to create your first app?" |

What this changed in the guide: resolved the Company Page question (needed, approved by the page's super admin, or LinkedIn's default page for individuals), added the permanent page link and the look alike page trap, and replaced the draft's unconfirmed "Plus tier" steps.

## Not tested

- Spotify, X: hand checked against official docs, not attempted. Spotify development mode now needs a Premium owner account and X charges per API call, so both would have needed paid accounts.
- LinkedIn: whether http://localhost redirect URLs work needs a saved app, so it is still unconfirmed.
