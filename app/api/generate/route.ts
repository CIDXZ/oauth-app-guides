import { runPipeline } from "@/lib/pipeline";
import { libraryGuide, saveLiveGuide } from "@/lib/store";

export const maxDuration = 300;

const recent = new Map<string, number>();

export async function POST(req: Request) {
  const { input } = (await req.json().catch(() => ({}))) as { input?: string };
  const text = String(input ?? "").trim();
  if (text.length < 2 || text.length > 80) {
    return Response.json({ error: "Enter an app name or website (2 to 80 characters)." }, { status: 400 });
  }
  // light guard so one visitor cannot burn the free search credits
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const now = Date.now();
  if (now - (recent.get(ip) ?? 0) < 15000) {
    return Response.json({ error: "One guide at a time, please wait a few seconds." }, { status: 429 });
  }
  recent.set(ip, now);

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
      try {
        for await (const ev of runPipeline(text)) {
          if (ev.type === "done") {
            // /g/{slug} serves the library first, so a live run of a library app needs its own link
            if (libraryGuide(ev.guide.slug)) {
              ev.guide.libraryVersion = ev.guide.slug;
              ev.guide.slug = `${ev.guide.slug}-live`;
            }
            await saveLiveGuide(ev.guide).catch((e) => send({ type: "log", message: `Could not save share link: ${e.message}` }));
          }
          send(ev);
        }
      } catch (e) {
        send({ type: "error", message: (e as Error).message });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
