import { getDb } from "../db.ts";
import { dot, embedQuery, readVector } from "../embeddings/index.ts";
import { getCollection } from "../services/collections.ts";
import { findByTitle, getEntry, listEntries } from "../services/entries.ts";
import type { CollectionRef, Entry, GraphData, SearchHit } from "../types.ts";
import { flattenProps, norm } from "../util.ts";

export interface SearchOptions {
  collection?: string;
  tags?: string[];
  limit?: number;
  /** "hybrid" (default), "text" only, or "semantic" only. */
  mode?: "hybrid" | "text" | "semantic";
}

const RRF_K = 60;
/** e5 similarities are compressed (~0.75–0.9): require an absolute floor and stay close to the best hit. */
const MIN_SIM = Number(process.env.ORG_BRAIN_MIN_SIM ?? 0.825);
const SIM_WINDOW = 0.035;

const STOPWORDS = new Set(
  (
    "a al algo como con cual cuales de del donde el ella en es esta este esto hay la las le lo los mas me mi mis no o para pero por que quien quienes se si sin sobre su sus te tu un una uno unos y ya yo saber sabe conoce " +
    "the a an and or of to in on for is are what who where how which with about know knows"
  ).split(" "),
);

function ftsQuery(q: string, op: "AND" | "OR"): string | null {
  const toks = norm(q)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
  const meaningful = toks.filter((t) => !STOPWORDS.has(t));
  const use = meaningful.length ? meaningful : toks;
  if (!use.length) return null;
  return use.map((t) => `"${t}"*`).join(` ${op} `);
}

function textSearch(workspaceId: string, q: string, limit: number): { id: string; snippet: string }[] {
  const db = getDb();
  const out = new Map<string, string>();
  for (const op of ["AND", "OR"] as const) {
    const fq = ftsQuery(q, op);
    if (!fq) break;
    const rows = db
      .prepare(
        `SELECT f.entry_id AS id,
           snippet(entries_fts, 3, '**', '**', '…', 14) AS s_body,
           snippet(entries_fts, 4, '**', '**', '…', 10) AS s_props
         FROM entries_fts f JOIN entries e ON e.id = f.entry_id
         WHERE entries_fts MATCH ? AND e.workspace_id = ?
         ORDER BY bm25(entries_fts, 0, 10.0, 8.0, 1.0, 3.0, 4.0)
         LIMIT ?`,
      )
      .all(fq, workspaceId, limit);
    for (const r of rows) {
      if (out.has(r.id as string)) continue;
      const s = [r.s_body, r.s_props].find((x) => typeof x === "string" && x.includes("**")) as string | undefined;
      out.set(r.id as string, s ?? "");
    }
    if (out.size >= limit || op === "OR") break;
  }
  return [...out].map(([id, snippet]) => ({ id, snippet }));
}

async function semanticSearch(workspaceId: string, q: string, limit: number): Promise<{ id: string; sim: number }[]> {
  const qv = await embedQuery(q);
  if (!qv) return [];
  const rows = getDb()
    .prepare("SELECT m.entry_id AS id, m.vector FROM embeddings m JOIN entries e ON e.id = m.entry_id WHERE e.workspace_id = ?")
    .all(workspaceId);
  return rows
    .map((r) => ({ id: r.id as string, sim: dot(qv, readVector(r.vector as Uint8Array)) }))
    .sort((a, b) => b.sim - a.sim)
    .filter((r, _i, all) => r.sim >= MIN_SIM && r.sim >= all[0]!.sim - SIM_WINDOW)
    .slice(0, limit);
}

function defaultSnippet(e: Entry): string {
  const props = Object.fromEntries(
    Object.entries(e.properties).filter(([, v]) => (Array.isArray(v) ? v.length : String(v).trim())),
  );
  const body = e.body.replace(/\s+/g, " ").trim();
  if (body) return body.length > 180 ? `${body.slice(0, 180)}…` : body;
  return flattenProps(props).replace(/\n/g, " · ").slice(0, 180);
}

/** Hybrid search: exact title/alias + FTS5 (BM25) + local embeddings, fused with RRF. */
export async function search(workspaceId: string, query: string, opts: SearchOptions = {}): Promise<SearchHit[]> {
  const limit = opts.limit ?? 20;
  const q = query.trim();
  const filtered = Boolean(opts.collection || opts.tags?.length);
  const allowed = filtered ? new Set(listEntries(workspaceId, { collection: opts.collection, tags: opts.tags, limit: 100000 }).map((e) => e.id)) : null;
  const ok = (id: string) => !allowed || allowed.has(id);

  if (!q) {
    // No query: list by filters, most recent first.
    return listEntries(workspaceId, { collection: opts.collection, tags: opts.tags, limit }).map((e) => toHit(e, defaultSnippet(e), 0, []));
  }

  const scores = new Map<string, { score: number; by: Set<SearchHit["matchedBy"][number]>; snippet: string }>();
  const bump = (id: string, inc: number, by: SearchHit["matchedBy"][number], snippet = "") => {
    if (!ok(id)) return;
    const s = scores.get(id) ?? { score: 0, by: new Set(), snippet: "" };
    s.score += inc;
    s.by.add(by);
    if (!s.snippet && snippet) s.snippet = snippet;
    scores.set(id, s);
  };

  const exact = findByTitle(workspaceId, q);
  if (exact) bump(exact.id, 1, "exact");

  const pool = Math.max(limit * 3, 30);
  if (opts.mode !== "semantic") textSearch(workspaceId, q, pool).forEach((r, i) => bump(r.id, 1 / (RRF_K + i), "text", r.snippet));
  if (opts.mode !== "text") (await semanticSearch(workspaceId, q, pool)).forEach((r, i) => bump(r.id, 1 / (RRF_K + i), "semantic"));

  return [...scores]
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, limit)
    .flatMap(([id, s]) => {
      const e = getEntry(id);
      return e ? [toHit(e, s.snippet || defaultSnippet(e), s.score, [...s.by])] : [];
    });
}

function toHit(e: Entry, snippet: string, score: number, matchedBy: SearchHit["matchedBy"]): SearchHit {
  return {
    entry: { id: e.id, title: e.title, collection: e.collection, tags: e.tags, aliases: e.aliases },
    snippet,
    score: Math.round(score * 10000) / 10000,
    matchedBy,
  };
}

const CONCEPT_COLLECTIONS = ["conceptos", "glosario", "concepts", "glossary"];
const PEOPLE_COLLECTIONS = ["personas", "people", "equipo"];

function findCollection(workspaceId: string, candidates: string[]) {
  for (const c of candidates) {
    const found = getCollection(workspaceId, c);
    if (found) return found;
  }
  return null;
}

/** Resolve a business term: exact title/alias anywhere, else best match in the concepts collection. */
export async function define(workspaceId: string, term: string): Promise<{ exact: Entry | null; candidates: SearchHit[] }> {
  const exact = findByTitle(workspaceId, term);
  const coll = findCollection(workspaceId, CONCEPT_COLLECTIONS);
  const candidates = await search(workspaceId, term, { collection: coll?.slug, limit: 5 });
  return { exact, candidates: candidates.filter((c) => c.entry.id !== exact?.id) };
}

/** Find people who know about a topic. */
export async function whoKnows(workspaceId: string, topic: string, limit = 8): Promise<SearchHit[]> {
  const coll = findCollection(workspaceId, PEOPLE_COLLECTIONS);
  if (!coll) return [];
  return search(workspaceId, topic, { collection: coll.slug, limit });
}

/** Graph of entries and links. With centerId, BFS up to `depth` hops. */
export function graph(workspaceId: string, opts: { centerId?: string; depth?: number; collection?: string; tags?: string[] } = {}): GraphData {
  const db = getDb();
  const edgesAll = db
    .prepare(
      `SELECT l.id, l.from_id, l.to_id, l.label FROM links l JOIN entries e ON e.id = l.from_id WHERE e.workspace_id = ?`,
    )
    .all(workspaceId)
    .map((r) => ({ id: r.id as string, source: r.from_id as string, target: r.to_id as string, label: r.label as string }));

  let ids: Set<string>;
  if (opts.centerId) {
    ids = new Set([opts.centerId]);
    let frontier = [opts.centerId];
    for (let d = 0; d < (opts.depth ?? 2); d++) {
      const next: string[] = [];
      for (const e of edgesAll) {
        for (const [a, b] of [[e.source, e.target], [e.target, e.source]] as const) {
          if (frontier.includes(a) && !ids.has(b)) {
            ids.add(b);
            next.push(b);
          }
        }
      }
      frontier = next;
    }
  } else {
    ids = new Set(listEntries(workspaceId, { collection: opts.collection, tags: opts.tags, limit: 100000 }).map((e) => e.id));
  }

  const edges = edgesAll.filter((e) => ids.has(e.source) && ids.has(e.target));
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }
  const rows = db
    .prepare(
      `SELECT e.id, e.title, c.id AS c_id, c.name AS c_name, c.slug AS c_slug, c.icon AS c_icon, c.color AS c_color
       FROM entries e JOIN collections c ON c.id = e.collection_id WHERE e.workspace_id = ?`,
    )
    .all(workspaceId);
  const nodes = rows
    .filter((r) => ids.has(r.id as string))
    .map((r) => ({
      id: r.id as string,
      title: r.title as string,
      collection: {
        id: r.c_id as string,
        name: r.c_name as string,
        slug: r.c_slug as string,
        icon: r.c_icon as string,
        color: r.c_color as string,
      } satisfies CollectionRef,
      degree: degree.get(r.id as string) ?? 0,
    }));
  return { nodes, edges };
}
