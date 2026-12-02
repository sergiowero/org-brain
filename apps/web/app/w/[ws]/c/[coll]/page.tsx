import * as core from "@org-brain/core";
import { notFound } from "next/navigation";
import { CollectionView } from "@/components/collection-view";
import { loadWorkspace } from "@/lib/data";

export default async function CollectionPage({ params }: { params: Promise<{ ws: string; coll: string }> }) {
  const p = await params;
  const ws = loadWorkspace(p.ws);
  const collection = core.getCollection(ws.id, decodeURIComponent(p.coll));
  if (!collection) notFound();
  const entries = core.listEntries(ws.id, { collection: collection.id, sort: "updated" });
  return <CollectionView key={collection.id} collection={collection} entries={entries} wsSlug={ws.slug} workspaceId={ws.id} />;
}
