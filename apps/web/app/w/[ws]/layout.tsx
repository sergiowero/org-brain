import * as core from "@org-brain/core";
import { CommandPalette } from "@/components/command-palette";
import { Sidebar } from "@/components/sidebar";
import { loadWorkspace } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ ws: string }> }) {
  const ws = loadWorkspace((await params).ws);
  core.warmEmbeddings();
  const workspaces = core.listWorkspaces();
  const collections = core.listCollections(ws.id);
  const tags = core.listTags(ws.id);
  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar ws={ws} workspaces={workspaces} collections={collections} tags={tags} />
      <main className="relative min-w-0 flex-1 overflow-y-auto">{children}</main>
      <CommandPalette ws={ws} workspaces={workspaces} collections={collections} />
    </div>
  );
}
