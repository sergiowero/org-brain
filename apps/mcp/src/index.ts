#!/usr/bin/env node
import "./stdio-guard.ts";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import * as core from "@org-brain/core";
import { entryLine, entryMarkdown, hitLines } from "./format.ts";

const server = new McpServer(
  { name: "org-brain", version: "0.1.0" },
  {
    instructions:
      "Org Brain: base de conocimiento personal sobre organizaciones/proyectos (personas, proyectos, conceptos de negocio y cualquier colección libre). " +
      "Cada organización es un workspace; si no se indica, se usa el workspace por defecto. " +
      "Usa `search` para preguntas abiertas, `define` para términos/siglas/códigos de negocio, `who_knows` para saber a quién preguntar. " +
      "Antes de crear, busca para evitar duplicados; prefiere `update_entry` para añadir información. En el cuerpo markdown, [[Título]] enlaza otra entrada.",
  },
);

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

const wsArg = z.string().optional().describe("Workspace (id, slug o nombre). Por defecto el workspace activo.");
const propsArg = z
  .record(z.string(), z.union([z.string(), z.array(z.string())]))
  .describe('Propiedades libres clave→valor (texto o lista). Ej: {"equipo":"Pagos","experta_en":["Stripe","conciliación"]}');

function ws(ref?: string) {
  return core.resolveWorkspace(ref);
}

function mustEntry(wsId: string, ref: string) {
  const e = core.resolveEntry(wsId, ref);
  if (!e) throw new Error(`No encontré la entrada "${ref}". Usa search para localizarla.`);
  return e;
}

type Handler<A> = (args: A) => Promise<ReturnType<typeof text>> | ReturnType<typeof text>;
function safe<A>(fn: Handler<A>) {
  return async (args: A) => {
    try {
      return await fn(args);
    } catch (err) {
      return fail(`Error: ${(err as Error).message}`);
    }
  };
}

// ---------- workspaces ----------

server.registerTool(
  "list_workspaces",
  { description: "Lista los workspaces (organizaciones) y cuál está activo por defecto.", inputSchema: {} },
  safe(() => {
    const def = ws();
    const lines = core.listWorkspaces().map((w) => {
      const s = core.stats(w.id);
      return `- **${w.name}** (\`${w.slug}\`)${w.id === def.id ? " ← activo" : ""} — ${s.entries} entradas, ${s.links} enlaces${w.description ? ` — ${w.description}` : ""}`;
    });
    return text(lines.join("\n"));
  }),
);

server.registerTool(
  "create_workspace",
  {
    description: "Crea un workspace para una nueva organización/cliente (con colecciones Personas, Proyectos y Conceptos).",
    inputSchema: { name: z.string(), description: z.string().optional(), make_default: z.boolean().optional() },
  },
  safe(({ name, description, make_default }) => {
    const w = core.createWorkspace({ name, description });
    if (make_default) core.setDefaultWorkspace(w.id);
    return text(`Workspace creado: **${w.name}** (\`${w.slug}\`)${make_default ? " y activado por defecto" : ""}.`);
  }),
);

server.registerTool(
  "set_default_workspace",
  { description: "Cambia el workspace activo por defecto.", inputSchema: { workspace: z.string() } },
  safe(({ workspace }) => text(`Workspace activo: **${core.setDefaultWorkspace(workspace).name}**`)),
);

// ---------- collections & tags ----------

server.registerTool(
  "list_collections",
  { description: "Lista las colecciones (grupos libres de información) del workspace con su número de entradas y campos sugeridos.", inputSchema: { workspace: wsArg } },
  safe(({ workspace }) => {
    const w = ws(workspace);
    const lines = core
      .listCollections(w.id)
      .map((c) => `- ${c.icon} **${c.name}** (\`${c.slug}\`) — ${c.count} entradas${c.fieldHints.length ? ` — campos sugeridos: ${c.fieldHints.join(", ")}` : ""}`);
    return text(`Workspace **${w.name}**\n${lines.join("\n") || "Sin colecciones."}`);
  }),
);

server.registerTool(
  "create_collection",
  {
    description: "Crea una colección nueva (p.ej. Sistemas, Siglas, Rituales). Los campos sugeridos son opcionales.",
    inputSchema: {
      name: z.string(),
      icon: z.string().optional().describe("Emoji"),
      color: z.string().optional().describe("Color hex"),
      field_hints: z.array(z.string()).optional(),
      workspace: wsArg,
    },
  },
  safe(({ name, icon, color, field_hints, workspace }) => {
    const c = core.createCollection({ workspaceId: ws(workspace).id, name, icon, color, fieldHints: field_hints });
    return text(`Colección creada: ${c.icon} **${c.name}** (\`${c.slug}\`)`);
  }),
);

server.registerTool(
  "list_tags",
  { description: "Lista las etiquetas del workspace con su uso. Las etiquetas son jerárquicas (area/pagos).", inputSchema: { workspace: wsArg } },
  safe(({ workspace }) => {
    const tags = core.listTags(ws(workspace).id);
    return text(tags.map((t) => `- #${t.name} (${t.count})`).join("\n") || "Sin etiquetas.");
  }),
);

// ---------- read ----------

server.registerTool(
  "search",
  {
    description:
      "Búsqueda híbrida (título/alias exacto + texto completo + semántica) sobre todo el conocimiento del workspace. Úsala para cualquier pregunta abierta.",
    inputSchema: {
      query: z.string().describe("Texto o pregunta en lenguaje natural. Vacío = listar por filtros."),
      collection: z.string().optional().describe("Restringir a una colección (nombre o slug)"),
      tags: z.array(z.string()).optional().describe("Filtrar por etiquetas (una etiqueta padre incluye sus hijas)"),
      limit: z.number().int().min(1).max(50).optional(),
      mode: z.enum(["hybrid", "text", "semantic"]).optional(),
      workspace: wsArg,
    },
  },
  safe(async ({ query, collection, tags, limit, mode, workspace }) =>
    text(hitLines(await core.search(ws(workspace).id, query, { collection, tags, limit: limit ?? 10, mode }))),
  ),
);

server.registerTool(
  "get_entry",
  {
    description: "Devuelve una entrada completa (propiedades, notas, enlaces y backlinks) por id, título o alias.",
    inputSchema: { ref: z.string().describe("id, título o alias"), workspace: wsArg },
  },
  safe(({ ref, workspace }) => text(entryMarkdown(core.getEntryDetail(mustEntry(ws(workspace).id, ref).id)!))),
);

server.registerTool(
  "list_entries",
  {
    description: "Lista entradas filtrando por colección y/o etiquetas.",
    inputSchema: {
      collection: z.string().optional(),
      tags: z.array(z.string()).optional(),
      limit: z.number().int().min(1).max(500).optional(),
      workspace: wsArg,
    },
  },
  safe(({ collection, tags, limit, workspace }) => {
    const list = core.listEntries(ws(workspace).id, { collection, tags, limit: limit ?? 100, sort: "title" });
    return text(list.map(entryLine).join("\n") || "Sin entradas.");
  }),
);

server.registerTool(
  "define",
  {
    description: "Resuelve un término de negocio, sigla o código (p.ej. 'membresía 354') buscando por título/alias y en la colección de Conceptos.",
    inputSchema: { term: z.string(), workspace: wsArg },
  },
  safe(async ({ term, workspace }) => {
    const { exact, candidates } = await core.define(ws(workspace).id, term);
    const parts: string[] = [];
    if (exact) parts.push(entryMarkdown(core.getEntryDetail(exact.id)!));
    else parts.push(`No hay una definición exacta para "${term}".`);
    if (candidates.length) parts.push("", "### Otras coincidencias", hitLines(candidates));
    return text(parts.join("\n"));
  }),
);

server.registerTool(
  "who_knows",
  {
    description: "Encuentra a qué personas preguntar sobre un tema (busca en expertise, 'preguntar sobre', equipo y notas de la colección Personas).",
    inputSchema: { topic: z.string(), limit: z.number().int().min(1).max(20).optional(), workspace: wsArg },
  },
  safe(async ({ topic, limit, workspace }) => {
    const w = ws(workspace);
    const hits = await core.whoKnows(w.id, topic, limit ?? 5);
    if (!hits.length) return text(`No encontré personas relacionadas con "${topic}".`);
    return text(
      hits
        .map((h) => {
          const e = core.getEntry(h.entry.id)!;
          const p = e.properties;
          const pick = (k: string) => (p[k] && (Array.isArray(p[k]) ? p[k].length : String(p[k]).trim()) ? `\n  ${k}: ${[p[k]].flat().join(", ")}` : "");
          return `- 👤 **${e.title}** \`${e.id}\`${pick("rol")}${pick("equipo")}${pick("organizacion")}${pick("experta_en")}${pick("preguntar_sobre")}${pick("contacto")}`;
        })
        .join("\n"),
    );
  }),
);

server.registerTool(
  "get_graph",
  {
    description: "Relaciones alrededor de una entrada (o de todo el workspace si no se indica) como lista de aristas.",
    inputSchema: { ref: z.string().optional(), depth: z.number().int().min(1).max(4).optional(), workspace: wsArg },
  },
  safe(({ ref, depth, workspace }) => {
    const w = ws(workspace);
    const g = core.graph(w.id, { centerId: ref ? mustEntry(w.id, ref).id : undefined, depth: depth ?? 1 });
    const title = new Map(g.nodes.map((n) => [n.id, `${n.collection.icon} ${n.title}`]));
    const lines = g.edges.map((e) => `- ${title.get(e.source)} —[${e.label}]→ ${title.get(e.target)}`);
    return text(`${g.nodes.length} nodos, ${g.edges.length} relaciones\n${lines.join("\n")}`);
  }),
);

// ---------- write ----------

server.registerTool(
  "create_entry",
  {
    description:
      "Crea una entrada en una colección (se crea la colección si no existe). Estructura libre: usa properties para datos clave-valor y body (markdown) para notas; [[Título]] en el body enlaza otras entradas.",
    inputSchema: {
      collection: z.string().describe("Colección: Personas, Proyectos, Conceptos o cualquier otra"),
      title: z.string(),
      body: z.string().optional(),
      aliases: z.array(z.string()).optional().describe("Otros nombres, códigos o siglas"),
      properties: propsArg.optional(),
      tags: z.array(z.string()).optional(),
      allow_duplicate: z.boolean().optional().describe("Crear aunque ya exista una entrada con ese título en la colección"),
      workspace: wsArg,
    },
  },
  safe(({ collection, title, body, aliases, properties, tags, allow_duplicate, workspace }) => {
    const w = ws(workspace);
    const coll = core.getCollection(w.id, collection);
    const dup = coll ? core.findByTitle(w.id, title, coll.id) : null;
    if (dup && !allow_duplicate)
      return fail(`Ya existe "${dup.title}" (\`${dup.id}\`) en ${dup.collection.name}. Usa update_entry o allow_duplicate=true.`);
    const e = core.createEntry({ workspaceId: w.id, collection, title, body, aliases, properties, tags });
    return text(`Creada:\n${entryLine(e)}`);
  }),
);

server.registerTool(
  "update_entry",
  {
    description:
      "Actualiza una entrada. Las propiedades se fusionan (null elimina la clave); append_body añade notas al final sin borrar las existentes.",
    inputSchema: {
      ref: z.string().describe("id, título o alias"),
      title: z.string().optional(),
      body: z.string().optional().describe("Reemplaza el cuerpo completo"),
      append_body: z.string().optional(),
      add_aliases: z.array(z.string()).optional(),
      properties: z
        .record(z.string(), z.union([z.string(), z.array(z.string()), z.null()]))
        .optional()
        .describe("Se fusionan con las existentes; null borra la clave"),
      add_tags: z.array(z.string()).optional(),
      remove_tags: z.array(z.string()).optional(),
      collection: z.string().optional().describe("Mover a otra colección"),
      pinned: z.boolean().optional(),
      workspace: wsArg,
    },
  },
  safe(({ ref, title, body, append_body, add_aliases, properties, add_tags, remove_tags, collection, pinned, workspace }) => {
    const e = mustEntry(ws(workspace).id, ref);
    const u = core.updateEntry(e.id, {
      title,
      body,
      appendBody: append_body,
      addAliases: add_aliases,
      mergeProperties: properties,
      addTags: add_tags,
      removeTags: remove_tags,
      collection,
      pinned,
    });
    return text(`Actualizada:\n${entryMarkdown(u)}`);
  }),
);

server.registerTool(
  "link_entries",
  {
    description: "Crea una relación dirigida entre dos entradas con una etiqueta (p.ej. trabaja_en, owner_de, depende_de).",
    inputSchema: { from: z.string(), to: z.string(), label: z.string().optional(), workspace: wsArg },
  },
  safe(({ from, to, label, workspace }) => {
    const w = ws(workspace);
    const a = mustEntry(w.id, from);
    const b = mustEntry(w.id, to);
    core.linkEntries(a.id, b.id, label ?? "relacionado");
    return text(`Enlazado: ${a.title} —[${label ?? "relacionado"}]→ ${b.title}`);
  }),
);

server.registerTool(
  "delete_entry",
  {
    description: "Elimina definitivamente una entrada y sus relaciones. Confirma con el usuario antes de usarla.",
    inputSchema: { ref: z.string(), workspace: wsArg },
  },
  safe(({ ref, workspace }) => {
    const e = mustEntry(ws(workspace).id, ref);
    core.deleteEntry(e.id);
    return text(`Eliminada: ${e.title}`);
  }),
);

await server.connect(new StdioServerTransport());

// Backfill missing/stale embeddings in the background (e.g. entries created from the web).
setTimeout(() => core.reindexEmbeddings().catch((e) => console.error("[org-brain] reindex:", e.message)), 2000);
