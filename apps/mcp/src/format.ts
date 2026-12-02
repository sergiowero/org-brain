import type { Entry, EntryDetail, SearchHit } from "@org-brain/core";

const fmtVal = (v: string | string[]) => (Array.isArray(v) ? v.join(", ") : v);

export function entryLine(e: { id: string; title: string; collection: { name: string; icon: string }; tags?: string[] }): string {
  const tags = e.tags?.length ? `  ${e.tags.map((t) => `#${t}`).join(" ")}` : "";
  return `- ${e.collection.icon} **${e.title}** (${e.collection.name}) \`${e.id}\`${tags}`;
}

export function hitLines(hits: SearchHit[]): string {
  if (!hits.length) return "Sin resultados.";
  return hits
    .map((h) => {
      const aka = h.entry.aliases.length ? ` — alias: ${h.entry.aliases.join(", ")}` : "";
      return `${entryLine(h.entry)}${aka}\n  ${h.snippet.replace(/\n/g, " ")} ${h.matchedBy.length ? ` _[${h.matchedBy.join("+")}]_` : ""}`;
    })
    .join("\n");
}

export function entryMarkdown(e: Entry | EntryDetail): string {
  const out = [`# ${e.collection.icon} ${e.title}`, `id: \`${e.id}\` · colección: ${e.collection.name} · actualizado: ${e.updatedAt}`];
  if (e.aliases.length) out.push(`alias: ${e.aliases.join(", ")}`);
  if (e.tags.length) out.push(`tags: ${e.tags.map((t) => `#${t}`).join(" ")}`);
  const props = Object.entries(e.properties).filter(([, v]) => (Array.isArray(v) ? v.length : String(v).trim()));
  if (props.length) out.push("", "## Propiedades", ...props.map(([k, v]) => `- **${k}**: ${fmtVal(v)}`));
  if (e.body.trim()) out.push("", "## Notas", e.body.trim());
  if ("links" in e) {
    if (e.links.length) out.push("", "## Enlaces →", ...e.links.map((l) => `- ${l.label} → ${l.entry.collection.icon} ${l.entry.title} \`${l.entry.id}\``));
    if (e.backlinks.length)
      out.push("", "## ← Referenciado por", ...e.backlinks.map((l) => `- ${l.entry.collection.icon} ${l.entry.title} (${l.label}) \`${l.entry.id}\``));
  }
  return out.join("\n");
}
