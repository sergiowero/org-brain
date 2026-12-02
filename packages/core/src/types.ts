import type { Properties } from "./util.ts";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  color: string;
  description: string;
  createdAt: string;
}

export interface Collection {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  fieldHints: string[];
  position: number;
  count: number;
}

export interface CollectionRef {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
}

export interface Entry {
  id: string;
  workspaceId: string;
  collection: CollectionRef;
  title: string;
  aliases: string[];
  body: string;
  properties: Properties;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EntryRef {
  id: string;
  title: string;
  collection: CollectionRef;
}

export interface LinkRef {
  id: string;
  label: string;
  source: "manual" | "mention";
  entry: EntryRef;
}

export interface EntryDetail extends Entry {
  links: LinkRef[];
  backlinks: LinkRef[];
}

export interface TagCount {
  name: string;
  count: number;
}

export interface SearchHit {
  entry: EntryRef & { tags: string[]; aliases: string[] };
  snippet: string;
  score: number;
  matchedBy: ("exact" | "text" | "semantic")[];
}

export interface GraphData {
  nodes: { id: string; title: string; collection: CollectionRef; degree: number }[];
  edges: { id: string; source: string; target: string; label: string }[];
}
