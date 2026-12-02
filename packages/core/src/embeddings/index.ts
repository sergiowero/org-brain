import { createHash } from "node:crypto";
import { getDb } from "../db.ts";
import { flattenProps, parseJson, type Properties } from "../util.ts";

/**
 * Local multilingual embeddings (no API keys). The model is downloaded once on
 * first use and cached by transformers.js. Set ORG_BRAIN_EMBEDDINGS=off to disable.
 */
export const EMBED_MODEL = process.env.ORG_BRAIN_EMBED_MODEL ?? "Xenova/multilingual-e5-small";

type Extractor = (text: string | string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ data: Float32Array; dims: number[] }>;

const g = globalThis as unknown as {
  __obExtractor?: Promise<Extractor | null>;
  __obQueue?: Set<string>;
  __obRunning?: boolean;
};

export function embeddingsEnabled(): boolean {
  return process.env.ORG_BRAIN_EMBEDDINGS !== "off";
}

function loadExtractor(): Promise<Extractor | null> {
  g.__obExtractor ??= (async () => {
    if (!embeddingsEnabled()) return null;
    try {
      const { pipeline, env } = await import("@huggingface/transformers");
      if (process.env.ORG_BRAIN_MODELS_DIR) env.cacheDir = process.env.ORG_BRAIN_MODELS_DIR;
      return (await pipeline("feature-extraction", EMBED_MODEL, { dtype: "q8" })) as unknown as Extractor;
    } catch (err) {
      console.error("[org-brain] embeddings no disponibles, se usará solo búsqueda de texto:", (err as Error).message);
      return null;
    }
  })();
  return g.__obExtractor;
}

/** Start loading the model in the background so the first semantic query is fast. */
export function warmEmbeddings(): void {
  void loadExtractor();
}

async function embed(text: string): Promise<Float32Array | null> {
  const ex = await loadExtractor();
  if (!ex) return null;
  const out = await ex(text, { pooling: "mean", normalize: true });
  return Float32Array.from(out.data);
}

/** e5 models expect "query: " / "passage: " prefixes. */
export const embedQuery = (q: string) => embed(`query: ${q}`);

function entryText(r: Record<string, unknown>): string {
  const aliases = parseJson<string[]>(r.aliases as string, []);
  const props = parseJson<Properties>(r.properties as string, {});
  const filled = Object.fromEntries(Object.entries(props).filter(([, v]) => (Array.isArray(v) ? v.length : String(v).trim())));
  return [
    `${r.c_name}: ${r.title}`,
    aliases.length ? `También conocido como: ${aliases.join(", ")}` : "",
    r.tag_list ? `Etiquetas: ${(r.tag_list as string).split("\x1f").join(", ")}` : "",
    flattenProps(filled),
    String(r.body ?? "").slice(0, 2000),
  ]
    .filter(Boolean)
    .join("\n");
}

const TEXT_SQL = `
  SELECT e.id, e.title, e.aliases, e.body, e.properties, c.name AS c_name,
    (SELECT group_concat(t.name, char(31)) FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id) AS tag_list
  FROM entries e JOIN collections c ON c.id = e.collection_id`;

/** Compute (or skip if unchanged) the embedding of one entry. Returns true if written. */
export async function embedEntry(id: string): Promise<boolean> {
  const db = getDb();
  const r = db.prepare(`${TEXT_SQL} WHERE e.id = ?`).get(id);
  if (!r) return false;
  const text = entryText(r);
  const hash = createHash("sha1").update(EMBED_MODEL).update(text).digest("hex");
  const cur = db.prepare("SELECT content_hash FROM embeddings WHERE entry_id = ?").get(id);
  if (cur?.content_hash === hash) return false;
  const vec = await embed(`passage: ${text}`);
  if (!vec) return false;
  if (!db.prepare("SELECT 1 FROM entries WHERE id = ?").get(id)) return false; // deleted meanwhile
  db.prepare(
    `INSERT INTO embeddings (entry_id, model, content_hash, vector) VALUES (?, ?, ?, ?)
     ON CONFLICT(entry_id) DO UPDATE SET model = excluded.model, content_hash = excluded.content_hash, vector = excluded.vector`,
  ).run(id, EMBED_MODEL, hash, new Uint8Array(vec.buffer, vec.byteOffset, vec.byteLength));
  return true;
}

/** Fire-and-forget background embedding (debounced per entry). */
export function scheduleEmbedding(id: string): void {
  if (!embeddingsEnabled()) return;
  g.__obQueue ??= new Set();
  g.__obQueue.add(id);
  if (g.__obRunning) return;
  g.__obRunning = true;
  setTimeout(async () => {
    try {
      while (g.__obQueue!.size) {
        const next = g.__obQueue!.values().next().value as string;
        g.__obQueue!.delete(next);
        try {
          await embedEntry(next);
        } catch (err) {
          console.error("[org-brain] error generando embedding:", (err as Error).message);
        }
      }
    } finally {
      g.__obRunning = false;
    }
  }, 300);
}

/** Embed every entry missing or stale. */
export async function reindexEmbeddings(onProgress?: (done: number, total: number) => void): Promise<number> {
  const ids = getDb()
    .prepare("SELECT id FROM entries")
    .all()
    .map((r) => r.id as string);
  let written = 0;
  for (const [i, id] of ids.entries()) {
    if (await embedEntry(id)) written++;
    onProgress?.(i + 1, ids.length);
  }
  return written;
}

export function readVector(blob: Uint8Array): Float32Array {
  const copy = new Uint8Array(blob); // ensure 4-byte alignment
  return new Float32Array(copy.buffer, 0, copy.byteLength / 4);
}

export function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i]! * b[i]!;
  return s;
}
