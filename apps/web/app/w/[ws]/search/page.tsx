import * as core from "@org-brain/core";
import { Hash, Search } from "lucide-react";
import Link from "next/link";
import { MatchBadges, Snippet } from "@/components/command-palette";
import { Tag } from "@/components/ui";
import { loadWorkspace } from "@/lib/data";

export default async function SearchPage({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ q?: string; tag?: string | string[] }> }) {
  const ws = loadWorkspace((await params).ws);
  const sp = await searchParams;
  const q = sp.q ?? "";
  const tags = [sp.tag ?? []].flat();
  const hits = await core.search(ws.id, q, { tags, limit: 100 });
  const base = `/w/${ws.slug}`;
  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          {tags.length ? <Hash className="h-7 w-7 text-subtle" /> : <Search className="h-7 w-7 text-subtle" />}
          {tags.length ? tags.join(", ") : `“${q}”`}
        </h1>
        <p className="mt-1 text-sm text-subtle">{hits.length} resultados</p>
      </header>
      <ul className="space-y-2">
        {hits.map((h) => (
          <li key={h.entry.id}>
            <Link href={`${base}/e/${h.entry.id}`} className="group flex items-start gap-3 rounded-xl border border-line bg-panel p-4 transition hover:border-accent/30">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-elevated">{h.entry.collection.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold group-hover:text-accent">{h.entry.title}</span>
                  <span className="text-xs text-subtle">{h.entry.collection.name}</span>
                </div>
                {h.snippet && <Snippet text={h.snippet} className="mt-0.5 whitespace-normal" />}
                {h.entry.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {h.entry.tags.map((t) => (
                      <Tag key={t} name={t} />
                    ))}
                  </div>
                )}
              </div>
              <MatchBadges by={h.matchedBy} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
