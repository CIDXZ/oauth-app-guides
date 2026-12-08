import type { ComposioInfo } from "./types";
import { env } from "./env";

const BASE = "https://backend.composio.dev/api/v3.1";

interface AuthDetail {
  mode: string;
  fields?: {
    auth_config_creation?: {
      optional?: { name: string; default?: string }[];
    };
  };
}

interface ToolkitDetail {
  slug: string;
  name: string;
  composio_managed_auth_schemes?: string[];
  auth_config_details?: AuthDetail[];
  composio_managed_auth?: { mode: string; is_default?: boolean; scopes?: { available?: string[] } }[];
  docs_url?: string;
  meta?: { logo?: string };
}

async function get<T>(path: string): Promise<T | null> {
  const key = env("COMPOSIO_API_KEY");
  if (!key) return null;
  try {
    const res = await fetch(BASE + path, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function simplify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export async function lookupToolkit(appName: string): Promise<ComposioInfo> {
  const empty: ComposioInfo = { found: false, managedOAuth: false, oauthSupported: false, authModes: [] };
  const find = async (q: string, loose: boolean) => {
    const list = await get<{ items: { slug: string; name: string }[] }>(`/toolkits?search=${encodeURIComponent(q)}&limit=10`);
    const target = simplify(q);
    return (
      list?.items.find((i) => simplify(i.name) === target || simplify(i.slug) === target) ??
      (loose ? list?.items.find((i) => simplify(i.name).startsWith(target)) : undefined)
    );
  };
  let match = await find(appName, true);
  // "Microsoft Outlook" is listed as "Outlook": try single words, product name (last word) first, exact matches only
  if (!match) {
    const words = appName.split(/\s+/).filter((w) => w.length > 2);
    if (words.length > 1)
      for (const w of words.reverse()) {
        match = await find(w, false);
        if (match) break;
      }
  }
  if (!match) return empty;
  const d = await get<ToolkitDetail>(`/toolkits/${match.slug}`);
  if (!d) return empty;
  const modes = (d.auth_config_details ?? []).map((a) => a.mode);
  const oauth = d.auth_config_details?.find((a) => a.mode === "OAUTH2" || a.mode === "OAUTH1");
  const redirect = oauth?.fields?.auth_config_creation?.optional?.find((f) => f.name === "oauth_redirect_uri")?.default;
  const managed = (d.composio_managed_auth_schemes ?? []).some((m) => m.startsWith("OAUTH"));
  const scopes = d.composio_managed_auth?.find((m) => m.is_default)?.scopes?.available;
  return {
    found: true,
    slug: d.slug,
    name: d.name,
    managedOAuth: managed,
    oauthSupported: !!oauth,
    authModes: modes,
    redirectUri: redirect,
    managedScopes: scopes?.slice(0, 12),
    docsUrl: d.docs_url,
    logo: d.meta?.logo,
  };
}
