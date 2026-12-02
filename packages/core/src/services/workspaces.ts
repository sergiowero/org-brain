import { getDb } from "../db.ts";
import type { Workspace } from "../types.ts";
import { newId, slugify } from "../util.ts";
import { createCollection } from "./collections.ts";

type Row = Record<string, unknown>;

const toWs = (r: Row): Workspace => ({
  id: r.id as string,
  name: r.name as string,
  slug: r.slug as string,
  color: r.color as string,
  description: r.description as string,
  createdAt: r.created_at as string,
});

/** Default collections created in every new workspace (all optional / editable). */
export const DEFAULT_COLLECTIONS = [
  {
    name: "Personas",
    icon: "👤",
    color: "#3b82f6",
    fieldHints: ["equipo", "organizacion", "rol", "experta_en", "preguntar_sobre", "contacto"],
  },
  {
    name: "Proyectos",
    icon: "🚀",
    color: "#10b981",
    fieldHints: ["estado", "owner", "equipo", "repo", "stack", "links"],
  },
  {
    name: "Conceptos",
    icon: "💡",
    color: "#f59e0b",
    fieldHints: ["significado", "contexto", "sistema"],
  },
];

export function listWorkspaces(): Workspace[] {
  return getDb().prepare("SELECT * FROM workspaces ORDER BY created_at").all().map(toWs);
}

export function getWorkspace(ref: string): Workspace | null {
  const r = getDb()
    .prepare("SELECT * FROM workspaces WHERE id = ? OR slug = ? OR lower(name) = lower(?)")
    .get(ref, ref, ref);
  return r ? toWs(r) : null;
}

export function createWorkspace(input: {
  name: string;
  color?: string;
  description?: string;
  withDefaults?: boolean;
}): Workspace {
  const db = getDb();
  const base = slugify(input.name);
  let slug = base;
  for (let i = 2; db.prepare("SELECT 1 FROM workspaces WHERE slug = ?").get(slug); i++) slug = `${base}-${i}`;
  const id = newId();
  db.prepare("INSERT INTO workspaces (id, name, slug, color, description) VALUES (?, ?, ?, ?, ?)").run(
    id,
    input.name.trim(),
    slug,
    input.color ?? "#8b5cf6",
    input.description ?? "",
  );
  if (input.withDefaults !== false) {
    DEFAULT_COLLECTIONS.forEach((c, i) => createCollection({ workspaceId: id, ...c, position: i }));
  }
  return getWorkspace(id)!;
}

export function updateWorkspace(id: string, patch: { name?: string; color?: string; description?: string }): Workspace {
  const ws = getWorkspace(id);
  if (!ws) throw new Error(`Workspace no encontrado: ${id}`);
  getDb()
    .prepare("UPDATE workspaces SET name = ?, color = ?, description = ? WHERE id = ?")
    .run(patch.name ?? ws.name, patch.color ?? ws.color, patch.description ?? ws.description, ws.id);
  return getWorkspace(ws.id)!;
}

export function deleteWorkspace(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM entries_fts WHERE entry_id IN (SELECT id FROM entries WHERE workspace_id = ?)").run(id);
  db.prepare("DELETE FROM workspaces WHERE id = ?").run(id);
}

export function getSetting(key: string): string | null {
  const r = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return r ? (r.value as string) : null;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}

export function setDefaultWorkspace(ref: string): Workspace {
  const ws = getWorkspace(ref);
  if (!ws) throw new Error(`Workspace no encontrado: ${ref}`);
  setSetting("default_workspace", ws.id);
  return ws;
}

/**
 * Resolve a workspace by id/slug/name. Without a ref: env ORG_BRAIN_WORKSPACE,
 * then the stored default, then the first one; creates "Personal" if none exist.
 */
export function resolveWorkspace(ref?: string | null): Workspace {
  if (ref) {
    const ws = getWorkspace(ref);
    if (!ws) throw new Error(`Workspace no encontrado: ${ref}. Usa list_workspaces para ver los disponibles.`);
    return ws;
  }
  const envRef = process.env.ORG_BRAIN_WORKSPACE;
  if (envRef) {
    const ws = getWorkspace(envRef);
    if (ws) return ws;
  }
  const def = getSetting("default_workspace");
  if (def) {
    const ws = getWorkspace(def);
    if (ws) return ws;
  }
  return listWorkspaces()[0] ?? createWorkspace({ name: "Personal" });
}
