import * as core from "@org-brain/core";
import { GraphView } from "@/components/graph-view";
import { loadWorkspace } from "@/lib/data";

export default async function GraphPage({ params }: { params: Promise<{ ws: string }> }) {
  const ws = loadWorkspace((await params).ws);
  return <GraphView data={core.graph(ws.id)} collections={core.listCollections(ws.id)} wsSlug={ws.slug} />;
}
