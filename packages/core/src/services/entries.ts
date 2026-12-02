import { getDb, tx } from "../db.ts";
import { scheduleEmbedding } from "../embeddings/index.ts";
import type { CollectionRef, Entry, EntryDetail, EntryRef, LinkRef, TagCount } from "../types.ts";
import { flattenProps, newId, norm, normTag, now, parseJson, parseMentions, type Properties } from "../util.ts";
import { getCollection, getOrCreateCollection } from "./collections.ts";

type Row = Record<string, unknown>;

const ENTRY_SELECT = `
  SELECT e.*, c.name AS c_name, c.slug AS c_slug, c.icon AS c_icon, c.color AS c_color,
    (SELECT group_concat(t.name, char(31)) FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id) AS tag_list
  FROM entries e JOIN collections c ON c.id = e.collection_id`;

const collRef = (r: Row, p = "c_"): CollectionRef => ({
  id: (r[`${p}id`] ?? r.collection_id) as string,
  name: r[`${p}name`] as string,
  slug: r[`${p}slug`] as string,
  icon: r[`${p}icon`] as string,
  color: r[`${p}color`] as string,
});

export const toEntry = (r: Row): Entry => ({
  id: r.id as string,
  workspaceId: r.workspace_id as string,
  collection: collRef(r),
  title: r.title as string,
  aliases: parseJson<string[]>(r.aliases as string, []),
  body: r.body as string,
  properties: parseJson<Properties>(r.properties as string, {}),
  tags: r.tag_list ? (r.tag_list as string).split("\x1f").sort() : [],
  pinned: Boolean(r.pinned),
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

export function getEntry(id: string): Entry | null {
  const r = getDb().prepare(`${ENTRY_SELECT} WHERE e.id = ?`).get(id);
  return r ? toEntry(r) : null;
}

/** Exact (accent/case-insensitive) match on title or alias. */
export function findByTitle(workspaceId: string, titleOrAlias: string, collectionId?: string): Entry | null {
  const n = norm(titleOrAlias);
  if (!n) return null;
  const rows = getDb()
    .prepare(`${ENTRY_SELECT} WHERE e.workspace_id = ? ${collectionId ? "AND e.collection_id = ?" : ""}`)
    .all(...(collectionId ? [workspaceId, collectionId] : [workspaceId]))
    .map(toEntry);
  return (
    rows.find((e) => norm(e.title) === n) ?? rows.find((e) => e.aliases.some((a) => norm(a) === n)) ?? null
  );
}

/** Resolve an entry by id, or by title/alias within a workspace. */
export function resolveEntry(workspaceId: string, ref: string): Entry | null {
  const byId = getEntry(ref);
  if (byId && byId.workspaceId === workspaceId) return byId;
  return findByTitle(workspaceId, ref);
}

export function listEntries(
  workspaceId: string,
  opts: { collection?: string; tags?: string[]; pinned?: boolean; limit?: number; offset?: number; sort?: "updated" | "title" | "created" } = {},
): Entry[] {
  const where = ["e.workspace_id = ?"];
  const args: (string | number)[] = [workspaceId];
  if (opts.collection) {
    const c = getCollection(workspaceId, opts.collection);
    if (!c) return [];
    where.push("e.collection_id = ?");
    args.push(c.id);
  }
  for (const t of (opts.tags ?? []).map(normTag).filter(Boolean)) {
    // tag "area" also matches children "area/pagos"
    where.push(
      "EXISTS (SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id AND (t.name = ? OR t.name LIKE ? ESCAPE '\\'))",
    );
    args.push(t, `${t.replace(/[%_\\]/g, "\\$&")}/%`);
  }
  if (opts.pinned) where.push("e.pinned = 1");
  const order =
    opts.sort === "title" ? "e.title COLLATE NOCASE" : opts.sort === "created" ? "e.created_at DESC" : "e.updated_at DESC";
  args.push(opts.limit ?? 500, opts.offset ?? 0);
  return getDb()
    .prepare(`${ENTRY_SELECT} WHERE ${where.join(" AND ")} ORDER BY e.pinned DESC, ${order} LIMIT ? OFFSET ?`)
    .all(...args)
    .map(toEntry);
}

// ---------- tags ----------

function setTags(entryId: string, workspaceId: string, tags: string[]): void {
  const db = getDb();
  db.prepare("DELETE FROM entry_tags WHERE entry_id = ?").run(entryId);
  for (const name of new Set(tags.map(normTag).filter(Boolean))) {
    db.prepare("INSERT OR IGNORE INTO tags (id, workspace_id, name) VALUES (?, ?, ?)").run(newId(), workspaceId, name);
    const tag = db.prepare("SELECT id FROM tags WHERE workspace_id = ? AND name = ?").get(workspaceId, name)!;
    db.prepare("INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)").run(entryId, tag.id as string);
  }
  db.prepare("DELETE FROM tags WHERE workspace_id = ? AND id NOT IN (SELECT tag_id FROM entry_tags)").run(workspaceId);
}

export function listTags(workspaceId: string): TagCount[] {
  return getDb()
    .prepare(
      `SELECT t.name, count(et.entry_id) AS count FROM tags t JOIN entry_tags et ON et.tag_id = t.id
       WHERE t.workspace_id = ? GROUP BY t.id ORDER BY t.name`,
    )
    .all(workspaceId)
    .map((r) => ({ name: r.name as string, count: Number(r.count) }));
}

// ---------- full-text index ----------

function reindexFts(entryId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM entries_fts WHERE entry_id = ?").run(entryId);
  const e = getEntry(entryId);
  if (!e) return;
  db.prepare("INSERT INTO entries_fts (entry_id, title, aliases, body, props, tags) VALUES (?, ?, ?, ?, ?, ?)").run(
    e.id,
    e.title,
    e.aliases.join(" | "),
    e.body,
    flattenProps(e.properties),
    e.tags.map((t) => `${t} ${t.replace(/[/-]/g, " ")}`).join(" "),
  );
}

// ---------- mentions ([[Title]]) ----------

function syncMentions(entry: Entry): void {
  const db = getDb();
  db.prepare("DELETE FROM links WHERE from_id = ? AND source = 'mention'").run(entry.id);
  for (const target of parseMentions(entry.body)) {
    const t = findByTitle(entry.workspaceId, target);
    if (t && t.id !== entry.id)
      db.prepare("INSERT OR IGNORE INTO links (id, from_id, to_id, label, source) VALUES (?, ?, ?, 'menciona', 'mention')").run(
        newId(),
        entry.id,
        t.id,
      );
  }
}

/** When an entry gets a new title/alias, re-resolve mentions in entries that reference it. */
function resyncMentionsTo(entry: Entry): void {
  const names = [entry.title, ...entry.aliases];
  const rows = getDb()
    .prepare(`${ENTRY_SELECT} WHERE e.workspace_id = ? AND e.id != ? AND e.body LIKE '%[[%'`)
    .all(entry.workspaceId, entry.id)
    .map(toEntry);
  const targets = new Set(names.map(norm));
  for (const other of rows) {
    if (parseMentions(other.body).some((m) => targets.has(norm(m)))) syncMentions(other);
  }
}

// ---------- mutations ----------

export interface CreateEntryInput {
  workspaceId: string;
  collection: string; // id, slug or name (created if missing)
  title: string;
  body?: string;
  aliases?: string[];
  properties?: Properties;
  tags?: string[];
  pinned?: boolean;
}

export function createEntry(input: CreateEntryInput): Entry {
  const db = getDb();
  const coll = getOrCreateCollection(input.workspaceId, input.collection);
  const id = newId();
  const ts = now();
  const props: Properties = { ...Object.fromEntries(coll.fieldHints.map((k) => [k, ""])), ...(input.properties ?? {}) };
  tx(db, () => {
    db.prepare(
      `INSERT INTO entries (id, workspace_id, collection_id, title, aliases, body, properties, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.workspaceId,
      coll.id,
      input.title.trim() || "Sin título",
      JSON.stringify(cleanList(input.aliases)),
      input.body ?? "",
      JSON.stringify(props),
      input.pinned ? 1 : 0,
      ts,
      ts,
    );
    setTags(id, input.workspaceId, input.tags ?? []);
    const e = getEntry(id)!;
    syncMentions(e);
    resyncMentionsTo(e);
    reindexFts(id);
  });
  scheduleEmbedding(id);
  return getEntry(id)!;
}

export interface UpdateEntryInput {
  title?: string;
  body?: string;
  appendBody?: string;
  aliases?: string[];
  addAliases?: string[];
  /** Replaces all properties. */
  properties?: Properties;
  /** Merged into existing properties; a null value removes the key. */
  mergeProperties?: Record<string, string | string[] | null>;
  tags?: string[];
  addTags?: string[];
  removeTags?: string[];
  collection?: string;
  pinned?: boolean;
}

export function updateEntry(id: string, patch: UpdateEntryInput): Entry {
  const db = getDb();
  const e = getEntry(id);
  if (!e) throw new Error(`Entrada no encontrada: ${id}`);

  let body = patch.body ?? e.body;
  if (patch.appendBody) body = body ? `${body.trimEnd()}\n\n${patch.appendBody}` : patch.appendBody;

  let props: Properties = patch.properties ?? { ...e.properties };
  if (patch.mergeProperties) {
    for (const [k, v] of Object.entries(patch.mergeProperties)) {
      if (v === null) delete props[k];
      else props[k] = v;
    }
  }
  props = Object.fromEntries(Object.entries(props).filter(([k]) => k.trim()));

  let aliases = patch.aliases ?? e.aliases;
  if (patch.addAliases) aliases = [...aliases, ...patch.addAliases];

  let tags = patch.tags ?? e.tags;
  if (patch.addTags) tags = [...tags, ...patch.addTags];
  if (patch.removeTags) {
    const rm = new Set(patch.removeTags.map(normTag));
    tags = tags.filter((t) => !rm.has(normTag(t)));
  }

  const collectionId = patch.collection ? getOrCreateCollection(e.workspaceId, patch.collection).id : e.collection.id;
  const renamed = (patch.title !== undefined && patch.title.trim() !== e.title) || patch.aliases || patch.addAliases;

  tx(db, () => {
    db.prepare(
      `UPDATE entries SET title = ?, body = ?, aliases = ?, properties = ?, collection_id = ?, pinned = ?, updated_at = ? WHERE id = ?`,
    ).run(
      patch.title?.trim() || e.title,
      body,
      JSON.stringify(cleanList(aliases)),
      JSON.stringify(props),
      collectionId,
      (patch.pinned ?? e.pinned) ? 1 : 0,
      now(),
      id,
    );
    if (patch.tags || patch.addTags || patch.removeTags) setTags(id, e.workspaceId, tags);
    const updated = getEntry(id)!;
    if (body !== e.body) syncMentions(updated);
    if (renamed) resyncMentionsTo(updated);
    reindexFts(id);
  });
  scheduleEmbedding(id);
  return getEntry(id)!;
}

export function deleteEntry(id: string): void {
  const db = getDb();
  tx(db, () => {
    db.prepare("DELETE FROM entries_fts WHERE entry_id = ?").run(id);
    const r = db.prepare("SELECT workspace_id FROM entries WHERE id = ?").get(id);
    db.prepare("DELETE FROM entries WHERE id = ?").run(id);
    if (r) db.prepare("DELETE FROM tags WHERE workspace_id = ? AND id NOT IN (SELECT tag_id FROM entry_tags)").run(r.workspace_id as string);
  });
}

function cleanList(xs: string[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs ?? []) {
    const t = x.trim();
    if (t && !seen.has(norm(t))) {
      seen.add(norm(t));
      out.push(t);
    }
  }
  return out;
}

// ---------- links ----------

const LINK_SELECT = (side: "to" | "from") => `
  SELECT l.id, l.label, l.source, o.id AS o_id, o.title AS o_title,
    c.id AS c_id, c.name AS c_name, c.slug AS c_slug, c.icon AS c_icon, c.color AS c_color
  FROM links l JOIN entries o ON o.id = l.${side}_id JOIN collections c ON c.id = o.collection_id`;

const toLink = (r: Row): LinkRef => ({
  id: r.id as string,
  label: r.label as string,
  source: r.source as "manual" | "mention",
  entry: { id: r.o_id as string, title: r.o_title as string, collection: collRef(r) },
});

export function getEntryDetail(id: string): EntryDetail | null {
  const e = getEntry(id);
  if (!e) return null;
  const db = getDb();
  return {
    ...e,
    links: db.prepare(`${LINK_SELECT("to")} WHERE l.from_id = ? ORDER BY l.label, o.title`).all(id).map(toLink),
    backlinks: db.prepare(`${LINK_SELECT("from")} WHERE l.to_id = ? ORDER BY l.label, o.title`).all(id).map(toLink),
  };
}

export function linkEntries(fromId: string, toId: string, label = "relacionado"): void {
  if (fromId === toId) throw new Error("No se puede enlazar una entrada consigo misma");
  const a = getEntry(fromId);
  const b = getEntry(toId);
  if (!a || !b) throw new Error("Entrada no encontrada");
  if (a.workspaceId !== b.workspaceId) throw new Error("Las entradas pertenecen a workspaces distintos");
  getDb()
    .prepare("INSERT OR IGNORE INTO links (id, from_id, to_id, label, source) VALUES (?, ?, ?, ?, 'manual')")
    .run(newId(), fromId, toId, label.trim() || "relacionado");
}

export function unlink(linkId: string): void {
  getDb().prepare("DELETE FROM links WHERE id = ?").run(linkId);
}

export function entryRef(e: Entry): EntryRef {
  return { id: e.id, title: e.title, collection: e.collection };
}

export function stats(workspaceId: string): { entries: number; links: number; tags: number } {
  const db = getDb();
  return {
    entries: Number(db.prepare("SELECT count(*) n FROM entries WHERE workspace_id = ?").get(workspaceId)!.n),
    links: Number(
      db.prepare("SELECT count(*) n FROM links l JOIN entries e ON e.id = l.from_id WHERE e.workspace_id = ?").get(workspaceId)!.n,
    ),
    tags: Number(db.prepare("SELECT count(*) n FROM tags WHERE workspace_id = ?").get(workspaceId)!.n),
  };
}

export function listLinkLabels(workspaceId: string): string[] {
  return getDb()
    .prepare(
      `SELECT DISTINCT l.label FROM links l JOIN entries e ON e.id = l.from_id WHERE e.workspace_id = ? AND l.source = 'manual' ORDER BY l.label`,
    )
    .all(workspaceId)
    .map((r) => r.label as string);
}

/** Lightweight list of every entry (for link autocompletion / wiki-link resolution). */
export function listEntryRefs(workspaceId: string): { id: string; title: string; aliases: string[]; icon: string; collection: string }[] {
  return getDb()
    .prepare(
      `SELECT e.id, e.title, e.aliases, c.icon, c.name FROM entries e JOIN collections c ON c.id = e.collection_id
       WHERE e.workspace_id = ? ORDER BY e.updated_at DESC`,
    )
    .all(workspaceId)
    .map((r) => ({
      id: r.id as string,
      title: r.title as string,
      aliases: parseJson<string[]>(r.aliases as string, []),
      icon: r.icon as string,
      collection: r.name as string,
    }));
}
