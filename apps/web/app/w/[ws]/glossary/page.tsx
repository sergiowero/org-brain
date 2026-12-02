import * as core from "@org-brain/core";
import { Glossary } from "@/components/glossary";
import { loadWorkspace } from "@/lib/data";

export default async function GlossaryPage({ params }: { params: Promise<{ ws: string }> }) {
  const ws = loadWorkspace((await params).ws);
  const coll = ["conceptos", "glosario", "concepts", "glossary"].map((c) => core.getCollection(ws.id, c)).find(Boolean) ?? null;
  const entries = coll ? core.listEntries(ws.id, { collection: coll.id, sort: "title" }) : [];
  return <Glossary entries={entries} wsSlug={ws.slug} workspaceId={ws.id} collectionId={coll?.id ?? "Conceptos"} />;
}
