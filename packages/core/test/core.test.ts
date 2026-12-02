process.env.ORG_BRAIN_EMBEDDINGS = "off";

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  createEntry,
  createWorkspace,
  define,
  deleteEntry,
  getEntryDetail,
  graph,
  linkEntries,
  listCollections,
  listEntries,
  listTags,
  openDb,
  parseMentions,
  resolveWorkspace,
  search,
  setDb,
  updateEntry,
  whoKnows,
  type Workspace,
} from "../src/index.ts";

let ws: Workspace;

beforeEach(() => {
  setDb(openDb(":memory:"));
  ws = createWorkspace({ name: "Acme Corp" });
});

test("workspace gets default collections", () => {
  assert.deepEqual(
    listCollections(ws.id).map((c) => c.slug),
    ["personas", "proyectos", "conceptos"],
  );
  assert.equal(resolveWorkspace().id, ws.id);
  assert.equal(resolveWorkspace("acme-corp").id, ws.id);
});

test("create entry with free properties, field hints and tags", () => {
  const e = createEntry({
    workspaceId: ws.id,
    collection: "Personas",
    title: "Ana Gómez",
    properties: { equipo: "Pagos", experta_en: ["conciliación", "Stripe"] },
    tags: ["Area/Pagos", "#onboarding"],
  });
  assert.equal(e.collection.slug, "personas");
  assert.deepEqual(e.tags, ["area/pagos", "onboarding"]);
  assert.deepEqual(e.properties.experta_en, ["conciliación", "Stripe"]);
  assert.equal(e.properties.preguntar_sobre, ""); // from field hints
  assert.deepEqual(listTags(ws.id), [
    { name: "area/pagos", count: 1 },
    { name: "onboarding", count: 1 },
  ]);
});

test("new collections are created on the fly", () => {
  createEntry({ workspaceId: ws.id, collection: "Sistemas", title: "SAP" });
  assert.ok(listCollections(ws.id).some((c) => c.slug === "sistemas"));
});

test("parent tag filter matches children", () => {
  createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Checkout v2", tags: ["area/pagos"] });
  createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Portal", tags: ["area/web"] });
  assert.deepEqual(
    listEntries(ws.id, { tags: ["area"] }).map((e) => e.title).sort(),
    ["Checkout v2", "Portal"],
  );
  assert.deepEqual(listEntries(ws.id, { tags: ["area/pagos"] }).map((e) => e.title), ["Checkout v2"]);
});

test("full-text search is accent-insensitive and finds aliases", async () => {
  createEntry({
    workspaceId: ws.id,
    collection: "Conceptos",
    title: "Membresía premium",
    aliases: ["membresía 354", "354"],
    properties: { significado: "Plan de pago anual con beneficios" },
  });
  createEntry({ workspaceId: ws.id, collection: "Conceptos", title: "Membresía básica", aliases: ["101"] });

  const byAlias = await search(ws.id, "354");
  assert.equal(byAlias[0]?.entry.title, "Membresía premium");
  assert.ok(byAlias[0]?.matchedBy.includes("exact"));

  const noAccent = await search(ws.id, "membresia premium");
  assert.equal(noAccent[0]?.entry.title, "Membresía premium");

  const byProp = await search(ws.id, "anual");
  assert.equal(byProp[0]?.entry.title, "Membresía premium");

  const d = await define(ws.id, "Membresia 354");
  assert.equal(d.exact?.title, "Membresía premium");
});

test("who_knows searches only people", async () => {
  createEntry({ workspaceId: ws.id, collection: "Personas", title: "Ana", properties: { experta_en: ["pagos", "facturación"] } });
  createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Pagos v2" });
  const hits = await whoKnows(ws.id, "pagos");
  assert.deepEqual(hits.map((h) => h.entry.title), ["Ana"]);
});

test("[[mentions]] create links and backlinks, resolved later too", () => {
  const p = createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Checkout", body: "Lo lidera [[Ana Gómez]] y usa [[Stripe]]" });
  const ana = createEntry({ workspaceId: ws.id, collection: "Personas", title: "Ana Gómez" });
  let d = getEntryDetail(p.id)!;
  assert.deepEqual(d.links.map((l) => l.entry.title), ["Ana Gómez"]);
  assert.deepEqual(getEntryDetail(ana.id)!.backlinks.map((l) => l.entry.title), ["Checkout"]);

  // alias added later resolves pending mention
  const s = createEntry({ workspaceId: ws.id, collection: "Sistemas", title: "Pasarela" });
  updateEntry(s.id, { addAliases: ["Stripe"] });
  d = getEntryDetail(p.id)!;
  assert.deepEqual(d.links.map((l) => l.entry.title).sort(), ["Ana Gómez", "Pasarela"]);

  // body edit removes mention link
  updateEntry(p.id, { body: "sin menciones" });
  assert.equal(getEntryDetail(p.id)!.links.length, 0);
});

test("manual links, graph and delete", () => {
  const a = createEntry({ workspaceId: ws.id, collection: "Personas", title: "Ana" });
  const b = createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Checkout" });
  const c = createEntry({ workspaceId: ws.id, collection: "Proyectos", title: "Aislado" });
  linkEntries(a.id, b.id, "trabaja_en");
  const g = graph(ws.id, { centerId: a.id });
  assert.deepEqual(g.nodes.map((n) => n.title).sort(), ["Ana", "Checkout"]);
  assert.equal(g.edges[0]?.label, "trabaja_en");
  assert.equal(graph(ws.id).nodes.length, 3);
  deleteEntry(b.id);
  assert.equal(getEntryDetail(a.id)!.links.length, 0);
  assert.ok(getEntryDetail(c.id));
});

test("updateEntry merges and removes properties, appends body", () => {
  const e = createEntry({ workspaceId: ws.id, collection: "Personas", title: "Luis", body: "Hola", properties: { equipo: "A" } });
  const u = updateEntry(e.id, { mergeProperties: { equipo: "B", contacto: null, slack: "@luis" }, appendBody: "Nota nueva" });
  assert.equal(u.properties.equipo, "B");
  assert.equal(u.properties.slack, "@luis");
  assert.ok(!("contacto" in u.properties));
  assert.equal(u.body, "Hola\n\nNota nueva");
});

test("parseMentions", () => {
  assert.deepEqual(parseMentions("[[A]] y [[B|alias]] y [[A]]"), ["A", "B"]);
});
