"use client";

import type { Collection, Entry } from "@org-brain/core";
import { LayoutGrid, Pin, Plus, Rows3, Search, Settings2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createEntryAction } from "@/app/actions";
import { cn, isFilled, normalize, timeAgo } from "@/lib/utils";
import { CollectionDialog } from "./collection-dialog";
import { Button, Tag } from "./ui";

export function NewEntryButton({ workspaceId, wsSlug, collection, label = "Nueva entrada", variant = "primary" }: { workspaceId: string; wsSlug: string; collection: string; label?: string; variant?: "primary" | "outline" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const e = await createEntryAction({ workspaceId, collection, title: "Sin título" });
          router.push(`/w/${wsSlug}/e/${e.id}`);
        })
      }
    >
      <Plus className="h-4 w-4" /> {label}
    </Button>
  );
}

const fmt = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : (v ?? ""));

export function CollectionView({ collection, entries, wsSlug, workspaceId }: { collection: Collection; entries: Entry[]; wsSlug: string; workspaceId: string }) {
  const [view, setView] = useState<"table" | "cards">(collection.slug === "personas" ? "cards" : "table");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const base = `/w/${wsSlug}`;

  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) for (const t of e.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14);
  }, [entries]);

  const columns = useMemo(() => {
    const freq = new Map<string, number>();
    for (const e of entries) for (const [k, v] of Object.entries(e.properties)) if (isFilled(v)) freq.set(k, (freq.get(k) ?? 0) + 1);
    const hinted = collection.fieldHints.filter((h) => freq.has(h));
    const rest = [...freq.keys()].filter((k) => !hinted.includes(k)).sort((a, b) => freq.get(b)! - freq.get(a)!);
    return [...hinted, ...rest].slice(0, 5);
  }, [entries, collection.fieldHints]);

  const filtered = useMemo(() => {
    const n = normalize(q);
    return entries.filter(
      (e) =>
        (!tag || e.tags.some((t) => t === tag || t.startsWith(`${tag}/`))) &&
        (!n || normalize([e.title, ...e.aliases, ...Object.values(e.properties).flat(), e.body].join(" ")).includes(n)),
    );
  }, [entries, q, tag]);

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <header className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm ring-1 ring-line" style={{ background: `${collection.color}1f` }}>
            {collection.icon}
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{collection.name}</h1>
            <p className="text-sm text-subtle">
              {entries.length} {entries.length === 1 ? "entrada" : "entradas"}
            </p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)} aria-label="Editar colección">
            <Settings2 className="h-4 w-4" />
          </Button>
          <div className="flex rounded-lg bg-elevated p-0.5">
            {(
              [
                ["table", Rows3],
                ["cards", LayoutGrid],
              ] as const
            ).map(([v, Icon]) => (
              <button key={v} onClick={() => setView(v)} className={cn("flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-subtle transition", view === v && "bg-panel text-fg shadow-sm")} aria-label={v}>
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
          <NewEntryButton workspaceId={workspaceId} wsSlug={wsSlug} collection={collection.id} />
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Filtrar ${collection.name.toLowerCase()}…`}
            className="h-8 w-full rounded-lg border border-line bg-panel pl-8 pr-3 text-sm outline-none placeholder:text-subtle focus:border-accent/50"
          />
        </div>
        {tags.map(([t, n]) => (
          <button key={t} onClick={() => setTag(tag === t ? null : t)} className="cursor-pointer">
            <span className={cn("inline-flex items-center gap-1 rounded-md transition", tag === t ? "ring-1 ring-accent/50" : "")}>
              <Tag name={t} className={tag === t ? "bg-accent/15 text-accent" : ""} />
              <span className="pr-1 text-[11px] tabular-nums text-subtle">{n}</span>
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState collection={collection} hasEntries={entries.length > 0} workspaceId={workspaceId} wsSlug={wsSlug} />
      ) : view === "table" ? (
        <div className="overflow-hidden rounded-xl border border-line bg-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-4 py-2.5 font-medium">Título</th>
                {columns.map((c) => (
                  <th key={c} className="px-4 py-2.5 font-medium">
                    {c.replace(/_/g, " ")}
                  </th>
                ))}
                <th className="px-4 py-2.5 font-medium">Etiquetas</th>
                <th className="px-4 py-2.5 text-right font-medium">Editado</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} className="group border-b border-line/60 last:border-0 transition hover:bg-elevated/60">
                  <td className="max-w-72 px-4 py-2.5">
                    <Link href={`${base}/e/${e.id}`} className="flex items-center gap-2 font-medium">
                      {e.pinned && <Pin className="h-3 w-3 shrink-0 text-accent" />}
                      <span className="truncate group-hover:text-accent">{e.title}</span>
                    </Link>
                    {e.aliases.length > 0 && <div className="truncate text-xs text-subtle">{e.aliases.join(" · ")}</div>}
                  </td>
                  {columns.map((c) => (
                    <td key={c} className="max-w-56 truncate px-4 py-2.5 text-muted" title={fmt(e.properties[c])}>
                      {fmt(e.properties[c])}
                    </td>
                  ))}
                  <td className="px-4 py-2.5">
                    <div className="flex max-w-56 flex-wrap gap-1">
                      {e.tags.slice(0, 3).map((t) => (
                        <Tag key={t} name={t} />
                      ))}
                      {e.tags.length > 3 && <span className="text-xs text-subtle">+{e.tags.length - 3}</span>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-subtle">{timeAgo(e.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <EntryCard key={e.id} entry={e} base={base} fieldHints={collection.fieldHints} />
          ))}
        </div>
      )}

      <CollectionDialog key={collection.id + editOpen} open={editOpen} onOpenChange={setEditOpen} workspaceId={workspaceId} collection={collection} />
    </div>
  );
}

export function EntryCard({ entry: e, base, fieldHints = [] }: { entry: Entry; base: string; fieldHints?: string[] }) {
  const props = Object.entries(e.properties)
    .filter(([, v]) => isFilled(v))
    .sort(([a], [b]) => (fieldHints.indexOf(a) + 1 || 99) - (fieldHints.indexOf(b) + 1 || 99))
    .slice(0, 4);
  const isPerson = e.collection.slug === "personas";
  return (
    <Link
      href={`${base}/e/${e.id}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-panel p-4 transition hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-lg hover:shadow-black/5"
    >
      <span className="absolute inset-x-0 top-0 h-px opacity-0 transition group-hover:opacity-100" style={{ background: `linear-gradient(90deg, transparent, ${e.collection.color}, transparent)` }} />
      <div className="flex items-start gap-3">
        {isPerson ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: `linear-gradient(135deg, ${e.collection.color}, ${e.collection.color}88)` }}>
            {e.title
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0])
              .join("")
              .toUpperCase()}
          </span>
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-elevated text-lg">{e.collection.icon}</span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-semibold">{e.title}</h3>
            {e.pinned && <Pin className="h-3 w-3 shrink-0 text-accent" />}
          </div>
          {e.aliases.length > 0 && <p className="truncate text-xs text-subtle">{e.aliases.join(" · ")}</p>}
        </div>
      </div>
      {props.length > 0 && (
        <dl className="mt-3 space-y-1 text-xs">
          {props.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-24 shrink-0 truncate text-subtle">{k.replace(/_/g, " ")}</dt>
              <dd className="line-clamp-2 text-muted">{fmt(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {!props.length && e.body && <p className="mt-3 line-clamp-3 text-xs text-muted">{e.body.replace(/[#*[\]]/g, "")}</p>}
      {e.tags.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1 pt-3">
          {e.tags.slice(0, 4).map((t) => (
            <Tag key={t} name={t} />
          ))}
        </div>
      )}
    </Link>
  );
}

function EmptyState({ collection, hasEntries, workspaceId, wsSlug }: { collection: Collection; hasEntries: boolean; workspaceId: string; wsSlug: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-16 text-center">
      <span className="mb-3 text-4xl">{collection.icon}</span>
      <h3 className="font-semibold">{hasEntries ? "Nada coincide con el filtro" : `Aún no hay ${collection.name.toLowerCase()}`}</h3>
      <p className="mt-1 max-w-sm text-sm text-subtle">
        {hasEntries ? "Prueba con otro término o etiqueta." : "Crea la primera entrada aquí o pídeselo a Claude Code a través del MCP."}
      </p>
      {!hasEntries && (
        <div className="mt-5">
          <NewEntryButton workspaceId={workspaceId} wsSlug={wsSlug} collection={collection.id} />
        </div>
      )}
    </div>
  );
}
