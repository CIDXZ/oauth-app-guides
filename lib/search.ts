import { env } from "./env";
export interface SearchHit {
  url: string;
  title: string;
  content: string;
  score: number;
}

export async function tavilySearch(query: string, maxResults = 5, includeDomains?: string[]): Promise<SearchHit[]> {
  const key = env("TAVILY_API_KEY");
  if (!key) throw new Error("TAVILY_API_KEY missing");
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      max_results: maxResults,
      search_depth: "basic",
      ...(includeDomains?.length ? { include_domains: includeDomains } : {}),
    }),
  });
  if (res.status === 432 || res.status === 433) throw new Error("Search limit reached for this month");
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const json = await res.json();
  return (json.results ?? []).map((r: SearchHit) => ({
    url: r.url,
    title: r.title,
    content: r.content,
    score: r.score,
  }));
}

export interface PageText {
  url: string;
  text: string;
}

export async function extractPages(urls: string[]): Promise<PageText[]> {
  const key = env("TAVILY_API_KEY");
  const out: PageText[] = [];
  const missing = new Set(urls);
  if (key && urls.length) {
    try {
      const res = await fetch("https://api.tavily.com/extract", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
      });
      if (res.ok) {
        const json = await res.json();
        for (const r of json.results ?? []) {
          if (r.raw_content && r.raw_content.length > 200) {
            out.push({ url: r.url, text: r.raw_content });
            missing.delete(r.url);
          }
        }
      }
    } catch {}
  }
  // Fallback reader for pages Tavily could not extract (keyless Jina Reader, 20 rpm).
  await Promise.all(
    [...missing].map(async (url) => {
      try {
        const res = await fetch(`https://r.jina.ai/${url}`, {
          headers: { "X-Return-Format": "markdown" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.ok) {
          const text = await res.text();
          if (text.length > 200) out.push({ url, text });
        }
      } catch {}
    }),
  );
  return out;
}

const KEYWORDS = [
  "oauth", "client id", "client_id", "client secret", "redirect", "callback", "scope",
  "review", "verification", "verify", "verified", "approval", "approve", "submit",
  "business", "privacy policy", "terms of service", "production", "sandbox", "test",
  "development mode", "users", "partner", "days", "weeks", "security assessment",
  "consent screen", "app id", "developer", "register", "create an app", "new app",
  "publish", "distribution", "rate limit", "audit", "quota",
];

// Keep only the paragraphs that talk about app setup or approval, in page order.
export function trimPage(text: string, maxChars = 5500): string {
  const paras = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 30 && !/^!\[|^\[!\[/.test(p));
  const scored = paras.map((p, i) => {
    const low = p.toLowerCase();
    let s = 0;
    for (const k of KEYWORDS) if (low.includes(k)) s += 1;
    if (/^#+\s/.test(p)) s += 0.5;
    return { p: p.slice(0, 900), i, s };
  });
  const picked = scored
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  const keep: typeof scored = [];
  let total = 0;
  for (const x of picked) {
    if (total + x.p.length > maxChars) continue;
    keep.push(x);
    total += x.p.length;
  }
  return keep
    .sort((a, b) => a.i - b.i)
    .map((x) => x.p)
    .join("\n\n");
}

export function normalize(s: string): string {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .toLowerCase()
    .replace(/[*_`#>\[\]()|\\]/g, " ")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export function quoteFound(quote: string, page: string): boolean {
  const q = normalize(quote);
  const p = normalize(page);
  if (q.length < 12) return false;
  if (p.includes(q)) return true;
  // allow models that trimmed the ends: accept if a 70-char core is present
  if (q.length > 80) {
    const core = q.slice(Math.floor(q.length / 2) - 35, Math.floor(q.length / 2) + 35);
    return p.includes(core);
  }
  return false;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function baseDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const two = parts.slice(-2).join(".");
  if (/^(co|com|org|net|ac|gov)\.[a-z]{2}$/.test(two)) return parts.slice(-3).join(".");
  return two;
}
