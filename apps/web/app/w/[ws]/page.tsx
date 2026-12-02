import * as core from "@org-brain/core";
import { ArrowUpRight, Clock, Pin, Terminal } from "lucide-react";
import Link from "next/link";
import { EntryCard, NewEntryButton } from "@/components/collection-view";
import { SearchHero } from "@/components/search-hero";
import { loadWorkspace } from "@/lib/data";
import { timeAgo } from "@/lib/utils";

export default async function WorkspaceHome({ params }: { params: Promise<{ ws: string }> }) {
  const ws = loadWorkspace((await params).ws);
  const base = `/w/${ws.slug}`;
  const collections = core.listCollections(ws.id);
  const pinned = core.listEntries(ws.id, { pinned: true, limit: 6 });
  const recent = core.listEntries(ws.id, { limit: 10 }).filter((e) => !e.pinned).slice(0, 8);
  const stats = core.stats(ws.id);

  return (
    <div className="relative">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-60"
        style={{ background: `radial-gradient(60% 100% at 30% 0%, ${ws.color}26, transparent 70%)` }}
      />
      <div className="relative mx-auto max-w-6xl px-8 pb-12 pt-14">
        <p className="text-sm font-medium" style={{ color: ws.color }}>
          Organización
        </p>
        <h1 className="mt-1 text-4xl font-bold tracking-tight">{ws.name}</h1>
        {ws.description && <p className="mt-2 max-w-2xl text-muted">{ws.description}</p>}
        <div className="mt-3 flex gap-5 text-sm text-subtle">
          <span>
            <b className="font-semibold text-fg">{stats.entries}</b> entradas
          </span>
          <span>
            <b className="font-semibold text-fg">{stats.links}</b> relaciones
          </span>
          <span>
            <b className="font-semibold text-fg">{stats.tags}</b> etiquetas
          </span>
        </div>

        <SearchHero />

        <section className="mt-10">
          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-subtle">Colecciones</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((c) => (
              <Link
                key={c.id}
                href={`${base}/c/${c.slug}`}
                className="group relative overflow-hidden rounded-xl border border-line bg-panel p-4 transition hover:-translate-y-0.5 hover:border-accent/30"
              >
                <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-20 blur-2xl transition group-hover:opacity-40" style={{ background: c.color }} />
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{c.icon}</span>
                  <ArrowUpRight className="h-4 w-4 text-subtle opacity-0 transition group-hover:opacity-100" />
                </div>
                <div className="mt-3 font-semibold">{c.name}</div>
                <div className="text-sm text-subtle">
                  {c.count} {c.count === 1 ? "entrada" : "entradas"}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {pinned.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">
              <Pin className="h-3 w-3" /> Fijados
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pinned.map((e) => (
                <EntryCard key={e.id} entry={e} base={base} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
          <section>
            <h2 className="mb-3 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">
              <Clock className="h-3 w-3" /> Actividad reciente
            </h2>
            {recent.length ? (
              <ul className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line bg-panel">
                {recent.map((e) => (
                  <li key={e.id}>
                    <Link href={`${base}/e/${e.id}`} className="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-elevated/60">
                      <span className="text-base">{e.collection.icon}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium group-hover:text-accent">{e.title}</span>
                      <span className="hidden text-xs text-subtle sm:block">{e.collection.name}</span>
                      <span className="w-28 text-right text-xs text-subtle">{timeAgo(e.updatedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-subtle">
                Todavía no hay nada. Empieza añadiendo a las personas clave.
                <div className="mt-4 flex justify-center">
                  {collections[0] && <NewEntryButton workspaceId={ws.id} wsSlug={ws.slug} collection={collections[0].id} label={`Añadir en ${collections[0].name}`} />}
                </div>
              </div>
            )}
          </section>
          <aside className="h-fit rounded-xl border border-line bg-panel p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Terminal className="h-4 w-4 text-accent" /> Desde Claude Code
            </div>
            <p className="mt-2 text-sm text-muted">Pregunta directamente en tu terminal; el MCP comparte esta misma base de datos.</p>
            <ul className="mt-3 space-y-2 text-[13px]">
              {["¿Quién sabe de pagos en este cliente?", "¿Qué significa «membresía 354»?", "Guarda que Ana es la owner de Checkout"].map((s) => (
                <li key={s} className="rounded-lg bg-elevated px-3 py-2 font-mono text-xs text-muted">
                  {s}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
