import Link from "next/link";
import { notFound } from "next/navigation";
import GuideView from "@/components/GuideView";
import ShareBar from "@/components/ShareBar";
import { loadGuide } from "@/lib/store";

// Guides are stored per request (live ones in Blob), so this page renders on demand.
export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await loadGuide(slug);
  return { title: g ? `${g.appName} OAuth app guide` : "Guide not found" };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await loadGuide(slug);
  if (!g) notFound();
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← All guides
        </Link>
        <ShareBar g={g} />
      </div>
      <GuideView g={g} />
    </main>
  );
}
