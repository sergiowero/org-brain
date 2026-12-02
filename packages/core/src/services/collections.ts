import { getDb } from "../db.ts";
import type { Collection } from "../types.ts";
import { newId, norm, parseJson, slugify } from "../util.ts";

type Row = Record<string, unknown>;

const toColl = (r: Row): Collection => ({
  id: r.id as string,
  workspaceId: r.workspace_id as string,
  name: r.name as string,
  slug: r.slug as string,
  icon: r.icon as string,
  color: r.color as string,
  fieldHints: parseJson<string[]>(r.field_hints as string, []),
  position: Number(r.position),
  count: Number(r.count ?? 0),
});

const SELECT = `
  SELECT c.*, (SELECT count(*) FROM entries e WHERE e.collection_id = c.id) AS count
  FROM collections c`;

export function listCollections(workspaceId: string): Collection[] {
  return getDb()
    .prepare(`${SELECT} WHERE c.workspace_id = ? ORDER BY c.position, c.name`)
    .all(workspaceId)
    .map(toColl);
}

/** Find by id, slug or (accent/case-insensitive) name. */
export function getCollection(workspaceId: string, ref: string): Collection | null {
  const db = getDb();
  const r = db.prepare(`${SELECT} WHERE c.workspace_id = ? AND (c.id = ? OR c.slug = ?)`).get(workspaceId, ref, slugify(ref));
  if (r) return toColl(r);
  const n = norm(ref);
  return listCollections(workspaceId).find((c) => norm(c.name) === n) ?? null;
}

export function createCollection(input: {
  workspaceId: string;
  name: string;
  icon?: string;
  color?: string;
  fieldHints?: string[];
  position?: number;
}): Collection {
  const db = getDb();
  const base = slugify(input.name);
  let slug = base;
  for (let i = 2; db.prepare("SELECT 1 FROM collections WHERE workspace_id = ? AND slug = ?").get(input.workspaceId, slug); i++)
    slug = `${base}-${i}`;
  const position =
    input.position ??
    Number(
      (db.prepare("SELECT coalesce(max(position), -1) + 1 AS p FROM collections WHERE workspace_id = ?").get(input.workspaceId)
        ?.p as number) ?? 0,
    );
  const id = newId();
  db.prepare(
    "INSERT INTO collections (id, workspace_id, name, slug, icon, color, field_hints, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    input.workspaceId,
    input.name.trim(),
    slug,
    input.icon ?? "📁",
    input.color ?? "#64748b",
    JSON.stringify(input.fieldHints ?? []),
    position,
  );
  return getCollection(input.workspaceId, id)!;
}

export function getOrCreateCollection(workspaceId: string, ref: string): Collection {
  return getCollection(workspaceId, ref) ?? createCollection({ workspaceId, name: ref });
}

export function updateCollection(
  workspaceId: string,
  id: string,
  patch: { name?: string; icon?: string; color?: string; fieldHints?: string[]; position?: number },
): Collection {
  const c = getCollection(workspaceId, id);
  if (!c) throw new Error(`Colección no encontrada: ${id}`);
  getDb()
    .prepare("UPDATE collections SET name = ?, icon = ?, color = ?, field_hints = ?, position = ? WHERE id = ?")
    .run(
      patch.name?.trim() || c.name,
      patch.icon ?? c.icon,
      patch.color ?? c.color,
      JSON.stringify(patch.fieldHints ?? c.fieldHints),
      patch.position ?? c.position,
      c.id,
    );
  return getCollection(workspaceId, c.id)!;
}

/** Deletes the collection and all its entries. */
export function deleteCollection(workspaceId: string, id: string): void {
  const db = getDb();
  const c = getCollection(workspaceId, id);
  if (!c) return;
  db.prepare("DELETE FROM entries_fts WHERE entry_id IN (SELECT id FROM entries WHERE collection_id = ?)").run(c.id);
  db.prepare("DELETE FROM collections WHERE id = ?").run(c.id);
}
