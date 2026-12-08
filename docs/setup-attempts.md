# Setup attempts (8 Dec 2026)

These are the real setup attempts behind every "Tested" label in the library. They were run with a browser automation agent (Playwright) on my own accounts. Every test app was left in test mode, nothing was published, and all of them will be deleted after review.

## Slack (sandbox workspace)

| Step | What happened |
|---|---|
| Create app | api.slack.com/apps offers templates, "From scratch", "Paste a manifest", and a new "With a coding agent" option that points to a setup prompt. Took about 2 minutes end to end. |
| Manifest | The pasted manifest (name, bot scopes, Composio redirect URL) was not picked up when set programmatically, and the app was created with the default name "Demo App". An agent creating Slack apps should read the config back after creating it. |
| Credentials | Client ID, Client Secret and Signing Secret were available immediately under Basic Information. No review. |
| Redirect URLs | Added `https://backend.composio.dev/api/v1/auth-apps/add`. Also saved `http://localhost:3000/callback` with no error. |
| Public distribution | Checklist: enable features, add redirect URLs, remove hard coded information, use HTTPS. With the localhost URL present, the HTTPS item said "We require apps that are distributed to use HTTPS". After deleting it, the item cleared. There is no review to distribute; only a Slack Marketplace listing is reviewed. Distribution was not activated. |
| Scopes | Added `chat:write` as a bot scope from OAuth & Permissions. |

What this changed in the guide: the agent rated Slack Hard because one blog said sensitive scopes need a security review. For a normal integration there is no review at all, so the library rates it Easy and keeps the Marketplace review as an optional extra.

## Google (Gmail) (project `oauth-guide-test`)

| Step | What happened |
|---|---|
| Project | Created in Cloud Console. The console showed a quota of 18 more projects for this account. |
| Google Auth Platform | "Get started" wizard: app name, support email, audience (Internal or External), contact email, agree to the Google API Services User Data Policy. External apps "start in testing mode and will only be available to users you add to the list of test users". |
| Audience | Publishing status Testing. "Allowed user cap prior to app verification is 100, and is counted over the entire lifetime of the app." |
| Client | Web application client with Composio's redirect URI. The form has a new checkbox "Use this client for an AI-powered agent" and warns settings "may take 5 minutes to a few hours" to take effect. On creation: "You will no longer be able to view or download the client secret once you close this dialog." |
| Scopes | Adding `https://www.googleapis.com/auth/gmail.readonly` placed it under "Your restricted scopes". (Our automated save of the scope did not persist; the classification was shown before saving.) |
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

## Not tested

- LinkedIn, Spotify, X: hand checked against official docs, not attempted. Spotify development mode now needs a Premium owner account and X charges per API call, so both would have needed paid accounts.
