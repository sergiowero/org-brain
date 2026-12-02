import * as core from "@org-brain/core";
import { notFound } from "next/navigation";
import { EntryEditor } from "@/components/entry-editor";
import { loadWorkspace } from "@/lib/data";

export default async function EntryPage({ params }: { params: Promise<{ ws: string; id: string }> }) {
  const p = await params;
  const ws = loadWorkspace(p.ws);
  const entry = core.getEntryDetail(p.id);
  if (!entry || entry.workspaceId !== ws.id) notFound();
  return (
    <EntryEditor
      key={entry.id}
      initial={entry}
      wsSlug={ws.slug}
      collections={core.listCollections(ws.id)}
      allTags={core.listTags(ws.id).map((t) => t.name)}
      entries={core.listEntryRefs(ws.id)}
      linkLabels={core.listLinkLabels(ws.id)}
    />
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const e = core.getEntry((await params).id);
  return { title: e ? `${e.title} · Org Brain` : "Org Brain" };
}
