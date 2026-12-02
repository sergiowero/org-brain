"use client";

import type { Collection, EntryDetail, LinkRef } from "@org-brain/core";
import { ArrowLeft, ArrowRight, Check, Eye, FolderInput, Link2, Loader2, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteEntryAction, linkEntriesAction, unlinkAction, updateEntryAction } from "@/app/actions";
import type { UpdateEntryInput } from "@org-brain/core";
import { cn, timeAgo } from "@/lib/utils";
import { BodyEditor } from "./body-editor";
import { ChipsInput } from "./chips-input";
import { MatchBadges, useSearch } from "./command-palette";
import { buildTitleIndex, Markdown, type EntryLite } from "./markdown";
import { PropertiesEditor } from "./properties-editor";
import { Button, Dialog, Input, Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger, Tip } from "./ui";

type SaveState = "idle" | "saving" | "saved";

export function EntryEditor({
  initial,
  wsSlug,
  collections,
  allTags,
  entries,
  linkLabels,
}: {
  initial: EntryDetail;
  wsSlug: string;
  collections: Collection[];
  allTags: string[];
  entries: EntryLite[];
  linkLabels: string[];
}) {
  const [entry, setEntry] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [mode, setMode] = useState<"view" | "edit">(initial.body.trim() ? "view" : "edit");
  const [save, setSave] = useState<SaveState>("idle");
  const [linkOpen, setLinkOpen] = useState(false);
  const router = useRouter();
  const base = `/w/${wsSlug}`;
  const index = useMemo(() => buildTitleIndex(entries), [entries]);
  const bodyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingBody = useRef<string | null>(null);

  const patch = useCallback(
    async (p: UpdateEntryInput) => {
      setSave("saving");
      try {
        const d = await updateEntryAction(entry.id, p);
        setEntry(d);
        setSave("saved");
        return d;
      } catch (err) {
        toast.error(`No se pudo guardar: ${(err as Error).message}`);
        setSave("idle");
      }
    },
    [entry.id],
  );

  const flushBody = useCallback(() => {
    clearTimeout(bodyTimer.current);
    if (pendingBody.current !== null) {
      const b = pendingBody.current;
      pendingBody.current = null;
      void patch({ body: b });
    }
  }, [patch]);

  useEffect(() => () => flushBody(), [flushBody]);

  useEffect(() => {
    if (save !== "saved") return;
    const t = setTimeout(() => setSave("idle"), 1500);
    return () => clearTimeout(t);
  }, [save]);

  const onBody = (v: string) => {
    setBody(v);
    pendingBody.current = v;
    setSave("saving");
    clearTimeout(bodyTimer.current);
    bodyTimer.current = setTimeout(flushBody, 700);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "e") {
        e.preventDefault();
        flushBody();
        setMode((m) => (m === "edit" ? "view" : "edit"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flushBody]);

  const remove = () => {
    if (!confirm(`¿Eliminar "${entry.title}"? No se puede deshacer.`)) return;
    void deleteEntryAction(entry.id).then(() => {
      toast.success("Entrada eliminada");
      router.push(`${base}/c/${entry.collection.slug}`);
    });
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-8 py-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        {/* Header */}
        <div className="mb-6 flex items-center gap-2 text-sm">
          <Link href={`${base}/c/${entry.collection.slug}`} className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-muted transition hover:bg-elevated hover:text-fg">
            <span>{entry.collection.icon}</span>
            {entry.collection.name}
          </Link>
          <span className="text-subtle">/</span>
          <span className="truncate text-subtle">{entry.title}</span>
          <div className="ml-auto flex items-center gap-1">
            <SaveIndicator state={save} />
            <Tip label={entry.pinned ? "Desfijar" : "Fijar en inicio"}>
              <Button variant="ghost" size="icon" onClick={() => patch({ pinned: !entry.pinned })}>
                {entry.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </Button>
            </Tip>
            <Menu>
              <MenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Más">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </MenuTrigger>
              <MenuContent>
                <MenuLabel>Mover a</MenuLabel>
                {collections
                  .filter((c) => c.id !== entry.collection.id)
                  .map((c) => (
                    <MenuItem key={c.id} onSelect={() => patch({ collection: c.id }).then(() => toast.success(`Movido a ${c.name}`))}>
                      <FolderInput className="h-4 w-4 text-subtle" /> {c.icon} {c.name}
                    </MenuItem>
                  ))}
                <MenuSeparator />
                <MenuItem danger onSelect={remove}>
                  <Trash2 className="h-4 w-4" /> Eliminar entrada
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        </div>

        {/* Title */}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== entry.title && patch({ title })}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="w-full bg-transparent text-4xl font-bold tracking-tight outline-none placeholder:text-subtle"
          placeholder="Sin título"
        />

        {/* Meta rows */}
        <div className="mt-4 space-y-1">
          <MetaRow label="Alias">
            <ChipsInput variant="alias" values={entry.aliases} onChange={(aliases) => patch({ aliases })} placeholder="Otros nombres, códigos, siglas…" />
          </MetaRow>
          <MetaRow label="Etiquetas">
            <ChipsInput values={entry.tags} onChange={(tags) => patch({ tags })} suggestions={allTags} placeholder="area/pagos, estado/activo…" />
          </MetaRow>
        </div>

        {/* Properties */}
        <section className="mt-6">
          <SectionHeader>Propiedades</SectionHeader>
          <div className="rounded-xl border border-line bg-panel/50 p-1.5">
            <PropertiesEditor value={entry.properties} onChange={(properties) => patch({ properties })} />
          </div>
        </section>

        {/* Body */}
        <section className="mt-8">
          <SectionHeader
            action={
              <div className="flex rounded-lg bg-elevated p-0.5 text-xs">
                {(["view", "edit"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      flushBody();
                      setMode(m);
                    }}
                    className={cn("flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-muted transition", mode === m && "bg-panel text-fg shadow-sm")}
                  >
                    {m === "view" ? <Eye className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                    {m === "view" ? "Ver" : "Editar"}
                  </button>
                ))}
              </div>
            }
          >
            Notas
          </SectionHeader>
          {mode === "edit" ? (
            <BodyEditor value={body} onChange={onBody} entries={entries} selfId={entry.id} autoFocus={!initial.body.trim() && initial.title !== "Sin título"} />
          ) : body.trim() ? (
            <div onDoubleClick={() => setMode("edit")} className="min-h-24 rounded-xl px-1">
              <Markdown source={body} base={base} index={index} />
            </div>
          ) : (
            <button onClick={() => setMode("edit")} className="w-full cursor-pointer rounded-xl border border-dashed border-line px-4 py-8 text-sm text-subtle transition hover:border-accent/40 hover:text-muted">
              Sin notas. Haz clic para escribir (⌘E).
            </button>
          )}
        </section>
      </div>

      {/* Right rail */}
      <aside className="space-y-8 lg:sticky lg:top-8 lg:self-start">
        <div>
          <SectionHeader
            action={
              <Button variant="ghost" size="sm" onClick={() => setLinkOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Relación
              </Button>
            }
          >
            Relaciones
          </SectionHeader>
          <LinkList
            links={entry.links}
            base={base}
            dir="out"
            empty="Usa [[Título]] en las notas o añade una relación."
            onRemove={(l) => unlinkAction(l.id, entry.id).then(setEntry)}
          />
        </div>
        <div>
          <SectionHeader>Referenciado por</SectionHeader>
          <LinkList links={entry.backlinks} base={base} dir="in" empty="Ninguna entrada enlaza aquí todavía." />
        </div>
        <div className="space-y-1 border-t border-line pt-4 text-xs text-subtle">
          <div>Creado {timeAgo(entry.createdAt)}</div>
          <div>Editado {timeAgo(entry.updatedAt)}</div>
          <div className="font-mono text-[10px] opacity-70">id {entry.id}</div>
        </div>
      </aside>

      <LinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        wsSlug={wsSlug}
        selfId={entry.id}
        labels={linkLabels}
        onLink={async (toId, label) => {
          const d = await linkEntriesAction(entry.id, toId, label);
          setEntry(d);
          toast.success("Relación añadida");
        }}
      />
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <span className="mr-2 flex items-center gap-1 text-xs text-subtle animate-in">
      {state === "saving" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 text-emerald-500" />}
      {state === "saving" ? "Guardando" : "Guardado"}
    </span>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_1fr] items-start gap-2">
      <span className="pt-1.5 text-sm text-subtle">{label}</span>
      {children}
    </div>
  );
}

function SectionHeader({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 flex h-7 items-center justify-between">
      <h3 className="text-[11px] font-medium uppercase tracking-wider text-subtle">{children}</h3>
      {action}
    </div>
  );
}

function LinkList({ links, base, dir, empty, onRemove }: { links: LinkRef[]; base: string; dir: "in" | "out"; empty: string; onRemove?: (l: LinkRef) => void }) {
  if (!links.length) return <p className="text-xs leading-relaxed text-subtle">{empty}</p>;
  return (
    <ul className="space-y-1">
      {links.map((l) => (
        <li key={l.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-elevated">
          <span className="text-sm">{l.entry.collection.icon}</span>
          <Link href={`${base}/e/${l.entry.id}`} className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{l.entry.title}</span>
            <span className="flex items-center gap-1 text-[11px] text-subtle">
              {dir === "out" ? <ArrowRight className="h-3 w-3" /> : <ArrowLeft className="h-3 w-3" />}
              {l.label.replace(/_/g, " ")}
              {l.source === "mention" && <Link2 className="ml-0.5 h-3 w-3" />}
            </span>
          </Link>
          {onRemove && l.source === "manual" && (
            <button onClick={() => onRemove(l)} className="cursor-pointer rounded p-1 text-subtle opacity-0 transition hover:text-red-500 group-hover:opacity-100" aria-label="Quitar relación">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function LinkDialog({
  open,
  onOpenChange,
  wsSlug,
  selfId,
  labels,
  onLink,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  wsSlug: string;
  selfId: string;
  labels: string[];
  onLink: (toId: string, label: string) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [label, setLabel] = useState("relacionado");
  const [pending, start] = useTransition();
  const { hits, loading } = useSearch(wsSlug, open ? q : "", { limit: 8 });
  const suggestions = Array.from(new Set(["relacionado", "trabaja_en", "owner_de", "depende_de", "parte_de", "experto_en", ...labels]));

  useEffect(() => {
    if (!open) {
      setQ("");
      setLabel("relacionado");
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Añadir relación" description="Conecta esta entrada con otra persona, proyecto o concepto.">
      <div className="space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">Tipo de relación</label>
          <Input value={label} onChange={(e) => setLabel(e.target.value.replace(/ /g, "_"))} />
          <div className="mt-2 flex flex-wrap gap-1">
            {suggestions.slice(0, 10).map((s) => (
              <button
                key={s}
                onClick={() => setLabel(s)}
                className={cn("cursor-pointer rounded-md px-2 py-0.5 text-xs transition", label === s ? "bg-accent/15 text-accent" : "bg-elevated text-muted hover:text-fg")}
              >
                {s.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">Entrada destino</label>
          <Input autoFocus placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="max-h-64 space-y-0.5 overflow-y-auto">
          {loading && !hits.length && <p className="px-2 py-3 text-sm text-subtle">Buscando…</p>}
          {hits
            .filter((h) => h.entry.id !== selfId)
            .map((h) => (
              <button
                key={h.entry.id}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await onLink(h.entry.id, label || "relacionado");
                    onOpenChange(false);
                  })
                }
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-elevated disabled:opacity-50"
              >
                <span>{h.entry.collection.icon}</span>
                <span className="flex-1 truncate font-medium">{h.entry.title}</span>
                <span className="text-xs text-subtle">{h.entry.collection.name}</span>
                <MatchBadges by={h.matchedBy} />
              </button>
            ))}
        </div>
      </div>
    </Dialog>
  );
}
