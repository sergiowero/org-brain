import { randomUUID } from "node:crypto";

export const newId = (): string => randomUUID().replace(/-/g, "").slice(0, 16);

/** lowercase + strip diacritics + collapse whitespace. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(s: string): string {
  return (
    norm(s)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

export function now(): string {
  return new Date().toISOString();
}

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export type PropValue = string | string[];
export type Properties = Record<string, PropValue>;

export function flattenProps(p: Properties): string {
  return Object.entries(p)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
    .join("\n");
}

/** Normalize a tag: trim, lowercase, spaces -> '-', keep '/' for hierarchy. */
export function normTag(t: string): string {
  return t
    .trim()
    .replace(/^#/, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, "");
}

export const MENTION_RE = /\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;

/** Extract [[Target]] / [[Target|label]] mentions from markdown. */
export function parseMentions(body: string): string[] {
  const out = new Set<string>();
  for (const m of body.matchAll(MENTION_RE)) out.add(m[1]!.trim());
  return [...out];
}
