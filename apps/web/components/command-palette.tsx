"use client";

import type { Collection, SearchHit, Workspace } from "@org-brain/core";
import { Command } from "cmdk";
import { BookA, CornerDownLeft, Home, Loader2, Network, Plus, Search, Sparkles, Type } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createEntryAction, setDefaultWorkspaceAction } from "@/app/actions";
import { cn, normalize } from "@/lib/utils";
import { CollectionDot, DialogRaw as D, Kbd } from "./ui";

export function useSearch(ws: string, q: string, opts: { collection?: string; limit?: number } = {}) {
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(
      async () => {
        setLoading(true);
        try {
          const p = new URLSearchParams({ ws, q, limit: String(opts.limit ?? 12) });
          if (opts.collection) p.set("collection", opts.collection);
          const r = await fetch(`/api/search?${p}`, { signal: ctrl.signal });
          const data = (await r.json()) as { hits: SearchHit[] };
          setHits(data.hits);
        } catch {
          /* aborted */
        } finally {
          if (!ctrl.signal.aborted) setLoading(false);
        }
      },
      q ? 140 : 0,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [ws, q, opts.collection, opts.limit]);
  return { hits, loading };
}

export function CommandPalette({ ws, workspaces, collections }: { ws: Workspace; workspaces: Workspace[]; collections: Collection[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();
  const [, start] = useTransition();
  const { hits, loading } = useSearch(ws.slug, open ? q : "", { limit: 10 });
  const base = `/w/${ws.slug}`;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("org-brain:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("org-brain:palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const create = (c: Collection) =>
    start(async () => {
      const e = await createEntryAction({ workspaceId: ws.id, collection: c.id, title: q.trim() || "Sin título" });
      toast.success(`Creado en ${c.name}`);
      go(`${base}/e/${e.id}`);
    });

  const nq = normalize(q);
  const nav = [
    { label: "Inicio", icon: Home, href: base },
    { label: "Grafo de relaciones", icon: Network, href: `${base}/graph` },
    { label: "Glosario", icon: BookA, href: `${base}/glossary` },
  ].filter((n) => !nq || normalize(n.label).includes(nq));
  const colls = collections.filter((c) => !nq || normalize(c.name).includes(nq));
  const otherWs = workspaces.filter((w) => w.id !== ws.id && (!nq || normalize(w.name).includes(nq)));

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-[state=open]:animate-in" />
        <D.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[min(94vw,640px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl shadow-black/40 outline-none data-[state=open]:animate-in"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <D.Title className="sr-only">Buscar</D.Title>
          <D.Description className="sr-only">Busca o crea entradas</D.Description>
          <Command shouldFilter={false} loop className="flex flex-col">
            <div className="flex items-center gap-3 border-b border-line px-4">
              {loading ? <Loader2 className="h-4 w-4 animate-spin text-subtle" /> : <Search className="h-4 w-4 text-subtle" />}
              <Command.Input
                ref={inputRef}
                value={q}
                onValueChange={setQ}
                placeholder={`Buscar en ${ws.name}… personas, proyectos, conceptos`}
                className="h-14 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-subtle"
              />
              <Kbd>esc</Kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle">
              {q && !loading && hits.length === 0 && <div className="px-3 py-6 text-center text-sm text-subtle">Sin resultados para “{q}”</div>}

              {hits.length > 0 && (
                <Command.Group heading={q ? "Resultados" : "Recientes"} className={cn("transition-opacity", loading && "opacity-50")}>
                  {hits.map((h) => (
                    <Item key={h.entry.id} value={`e-${h.entry.id}`} onSelect={() => go(`${base}/e/${h.entry.id}`)}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-sm">{h.entry.collection.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">{h.entry.title}</span>
                          {h.entry.aliases.length > 0 && <span className="truncate text-xs text-subtle">{h.entry.aliases.slice(0, 3).join(" · ")}</span>}
                        </div>
                        {h.snippet && <Snippet text={h.snippet} />}
                      </div>
                      <MatchBadges by={h.matchedBy} />
                    </Item>
                  ))}
                </Command.Group>
              )}

              {q.trim() && (
                <Command.Group heading="Crear">
                  {collections.map((c) => (
                    <Item key={c.id} value={`new-${c.id}`} onSelect={() => create(c)}>
                      <Plus className="h-4 w-4 text-subtle" />
                      <span>
                        Crear <span className="font-medium">“{q.trim()}”</span> en {c.icon} {c.name}
                      </span>
                    </Item>
                  ))}
                </Command.Group>
              )}

              {(nav.length > 0 || colls.length > 0) && (
                <Command.Group heading="Ir a">
                  {nav.map((n) => (
                    <Item key={n.href} value={`nav-${n.href}`} onSelect={() => go(n.href)}>
                      <n.icon className="h-4 w-4 text-subtle" />
                      {n.label}
                    </Item>
                  ))}
                  {colls.map((c) => (
                    <Item key={c.id} value={`coll-${c.id}`} onSelect={() => go(`${base}/c/${c.slug}`)}>
                      <span className="w-4 text-center">{c.icon}</span>
                      {c.name}
                      <span className="ml-auto text-xs text-subtle">{c.count}</span>
                    </Item>
                  ))}
                </Command.Group>
              )}

              {otherWs.length > 0 && (
                <Command.Group heading="Cambiar de organización">
                  {otherWs.map((w) => (
                    <Item
                      key={w.id}
                      value={`ws-${w.id}`}
                      onSelect={() => {
                        void setDefaultWorkspaceAction(w.id);
                        go(`/w/${w.slug}`);
                      }}
                    >
                      <CollectionDot color={w.color} className="h-2.5 w-2.5" />
                      {w.name}
                    </Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
            <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-subtle">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navegar
              </span>
              <span className="flex items-center gap-1">
                <Kbd>
                  <CornerDownLeft className="h-3 w-3" />
                </Kbd>
                abrir
              </span>
              <span className="ml-auto flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> búsqueda híbrida: texto + semántica
              </span>
            </div>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Item({ children, onSelect, value }: { children: React.ReactNode; onSelect: () => void; value: string }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm text-fg data-[selected=true]:bg-elevated"
    >
      {children}
    </Command.Item>
  );
}

export function Snippet({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <p className={cn("truncate text-xs text-muted", className)}>
      {parts.map((p, i) =>
        i % 2 ? (
          <mark key={i} className="rounded bg-accent/15 px-0.5 text-fg">
            {p}
          </mark>
        ) : (
          <span key={i}>{p.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, "$1")}</span>
        ),
      )}
    </p>
  );
}

export function MatchBadges({ by }: { by: SearchHit["matchedBy"] }) {
  return (
    <span className="flex shrink-0 gap-1">
      {by.includes("semantic") && (
        <span title="Coincidencia semántica" className="flex h-5 w-5 items-center justify-center rounded-md bg-accent/10 text-accent">
          <Sparkles className="h-3 w-3" />
        </span>
      )}
      {(by.includes("text") || by.includes("exact")) && (
        <span title={by.includes("exact") ? "Coincidencia exacta" : "Coincidencia de texto"} className="flex h-5 w-5 items-center justify-center rounded-md bg-elevated text-subtle">
          <Type className="h-3 w-3" />
        </span>
      )}
    </span>
  );
}
