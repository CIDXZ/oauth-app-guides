import { get, put } from "@vercel/blob";
import { promises as fs } from "node:fs";
import path from "node:path";
import { LIBRARY } from "@/data/library";
import type { Guide } from "./types";

const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const localDir = path.join(process.cwd(), ".data", "guides");

export function libraryGuide(slug: string): Guide | undefined {
  return LIBRARY.find((g) => g.slug === slug);
}

export async function saveLiveGuide(g: Guide): Promise<void> {
  const body = JSON.stringify(g);
  if (hasBlob()) {
    await put(`guides/${g.slug}.json`, body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }
  await fs.mkdir(localDir, { recursive: true });
  await fs.writeFile(path.join(localDir, `${g.slug}.json`), body);
}

export async function loadLiveGuide(slug: string): Promise<Guide | null> {
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  try {
    if (hasBlob()) {
      const r = await get(`guides/${slug}.json`, { access: "private", useCache: false });
      if (!r) return null;
      return JSON.parse(await new Response(r.stream).text()) as Guide;
    }
    return JSON.parse(await fs.readFile(path.join(localDir, `${slug}.json`), "utf8")) as Guide;
  } catch {
    return null;
  }
}

export async function loadGuide(slug: string): Promise<Guide | null> {
  return libraryGuide(slug) ?? (await loadLiveGuide(slug));
}
