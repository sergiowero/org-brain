"use client";

import type { Collection, TagCount, Workspace } from "@org-brain/core";
import { BookA, Check, ChevronDown, ChevronRight, Hash, Home, Monitor, Moon, MoreHorizontal, Network, Pencil, Plus, Search, Sun, Trash2 } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createWorkspaceAction, deleteCollectionAction, deleteWorkspaceAction, setDefaultWorkspaceAction, updateWorkspaceAction } from "@/app/actions";
import { cn, PALETTE } from "@/lib/utils";
import { CollectionDialog } from "./collection-dialog";
import { Button, Dialog, Input, Kbd, Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger, Textarea } from "./ui";

export function openPalette() {
  window.dispatchEvent(new CustomEvent("org-brain:palette"));
}

export function Sidebar({ ws, workspaces, collections, tags }: { ws: Workspace; workspaces: Workspace[]; collections: Collection[]; tags: TagCount[] }) {
  const pathname = usePathname();
  const base = `/w/${ws.slug}`;
  const [collDialog, setCollDialog] = useState<{ open: boolean; collection?: Collection }>({ open: false });
  const router = useRouter();
  const [, start] = useTransition();

  const nav = [
    { href: base, label: "Inicio", icon: Home, exact: true },
    { href: `${base}/graph`, label: "Grafo", icon: Network },
    { href: `${base}/glossary`, label: "Glosario", icon: BookA },
  ];

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-line bg-panel/60 backdrop-blur">
      <div className="p-3 pb-2">
        <WorkspaceSwitcher ws={ws} workspaces={workspaces} />
        <button
          onClick={openPalette}
          className="mt-3 flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-line bg-bg/60 px-2.5 text-sm text-subtle transition hover:border-accent/40 hover:text-muted"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Buscar o crear…</span>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </button>
      </div>

      <nav className="space-y-0.5 px-2">
        {nav.map((n) => {
          const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition",
                active ? "bg-elevated font-medium text-fg" : "text-muted hover:bg-elevated/60 hover:text-fg",
              )}
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-5 flex-1 overflow-y-auto px-2 pb-4">
        <SectionTitle onAdd={() => setCollDialog({ open: true })}>Colecciones</SectionTitle>
        <div className="space-y-0.5">
          {collections.map((c) => {
            const href = `${base}/c/${c.slug}`;
            const active = pathname === href;
            return (
              <div key={c.id} className={cn("group flex items-center rounded-lg transition", active ? "bg-elevated" : "hover:bg-elevated/60")}>
                <Link href={href} className={cn("flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5 text-sm", active ? "font-medium text-fg" : "text-muted group-hover:text-fg")}>
                  <span className="w-4 text-center text-[13px] leading-none">{c.icon}</span>
                  <span className="truncate">{c.name}</span>
                  <span className="ml-auto text-xs tabular-nums text-subtle group-hover:hidden">{c.count}</span>
                </Link>
                <Menu>
                  <MenuTrigger asChild>
                    <button className="mr-1 hidden h-6 w-6 cursor-pointer items-center justify-center rounded-md text-subtle hover:bg-line/60 hover:text-fg group-hover:flex data-[state=open]:flex" aria-label="Opciones">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </MenuTrigger>
                  <MenuContent>
                    <MenuItem onSelect={() => setCollDialog({ open: true, collection: c })}>
                      <Pencil className="h-4 w-4" /> Editar colección
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem
                      danger
                      onSelect={() => {
                        if (!confirm(`¿Eliminar "${c.name}" y sus ${c.count} entradas? No se puede deshacer.`)) return;
                        start(async () => {
                          await deleteCollectionAction(ws.id, c.id);
                          toast.success(`Colección "${c.name}" eliminada`);
                          if (active) router.push(base);
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4" /> Eliminar
                    </MenuItem>
                  </MenuContent>
                </Menu>
              </div>
            );
          })}
          {!collections.length && <p className="px-2.5 py-1 text-xs text-subtle">Sin colecciones todavía.</p>}
        </div>

        {tags.length > 0 && (
          <>
            <SectionTitle className="mt-6">Etiquetas</SectionTitle>
            <TagTree tags={tags} base={base} />
          </>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line p-2">
        <span className="px-2 text-[11px] text-subtle">Org Brain</span>
        <ThemeToggle />
      </div>

      <CollectionDialog
        key={collDialog.collection?.id ?? "new"}
        open={collDialog.open}
        onOpenChange={(open) => setCollDialog((s) => ({ ...s, open }))}
        workspaceId={ws.id}
        collection={collDialog.collection}
        onSaved={(c) => !collDialog.collection && router.push(`${base}/c/${c.slug}`)}
      />
    </aside>
  );
}

function SectionTitle({ children, onAdd, className }: { children: React.ReactNode; onAdd?: () => void; className?: string }) {
  return (
    <div className={cn("group mb-1 flex items-center justify-between px-2.5", className)}>
      <span className="text-[11px] font-medium uppercase tracking-wider text-subtle">{children}</span>
      {onAdd && (
        <button onClick={onAdd} className="cursor-pointer rounded p-0.5 text-subtle opacity-0 transition hover:bg-elevated hover:text-fg group-hover:opacity-100" aria-label="Añadir">
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

type TagNode = { name: string; full: string; count: number; children: TagNode[] };

function buildTree(tags: TagCount[]): TagNode[] {
  const root: TagNode[] = [];
  for (const t of tags) {
    let level = root;
    const parts = t.name.split("/");
    parts.forEach((p, i) => {
      const full = parts.slice(0, i + 1).join("/");
      let node = level.find((n) => n.name === p);
      if (!node) {
        node = { name: p, full, count: 0, children: [] };
        level.push(node);
      }
      node.count += t.count;
      level = node.children;
    });
  }
  return root;
}

function TagTree({ tags, base }: { tags: TagCount[]; base: string }) {
  const tree = useMemo(() => buildTree(tags), [tags]);
  return <div className="space-y-0.5">{tree.map((n) => <TagRow key={n.full} node={n} base={base} depth={0} />)}</div>;
}

function TagRow({ node, base, depth }: { node: TagNode; base: string; depth: number }) {
  const [open, setOpen] = useState(depth === 0 && node.children.length > 0 && node.children.length <= 4);
  const params = useSearchParams();
  const pathname = usePathname();
  const active = pathname === `${base}/search` && params.getAll("tag").includes(node.full);
  return (
    <>
      <div className={cn("flex items-center rounded-lg text-sm transition", active ? "bg-elevated text-fg" : "text-muted hover:bg-elevated/60 hover:text-fg")} style={{ paddingLeft: depth * 12 }}>
        <button
          onClick={() => setOpen((o) => !o)}
          className={cn("ml-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded text-subtle hover:text-fg", !node.children.length && "invisible")}
          aria-label="Expandir"
        >
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
        <Link href={`${base}/search?tag=${encodeURIComponent(node.full)}`} className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-2.5">
          <Hash className="h-3 w-3 shrink-0 text-subtle" />
          <span className="truncate">{node.name}</span>
          <span className="ml-auto text-xs tabular-nums text-subtle">{node.count}</span>
        </Link>
      </div>
      {open && node.children.map((c) => <TagRow key={c.full} node={c} base={base} depth={depth + 1} />)}
    </>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const opts = [
    { v: "light", icon: Sun },
    { v: "dark", icon: Moon },
    { v: "system", icon: Monitor },
  ];
  return (
    <div className="flex rounded-lg bg-elevated p-0.5" suppressHydrationWarning>
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => setTheme(o.v)}
          className={cn("flex h-6 w-7 cursor-pointer items-center justify-center rounded-md text-subtle transition hover:text-fg", theme === o.v && "bg-panel text-fg shadow-sm")}
          aria-label={o.v}
          suppressHydrationWarning
        >
          <o.icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  );
}

function WorkspaceSwitcher({ ws, workspaces }: { ws: Workspace; workspaces: Workspace[] }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"new" | "edit" | null>(null);
  const [pending, start] = useTransition();
  const editing = dialog === "edit";
  const [form, setForm] = useState({ name: "", description: "", color: PALETTE[0]! });

  const openDialog = (kind: "new" | "edit") => {
    setForm(kind === "edit" ? { name: ws.name, description: ws.description, color: ws.color } : { name: "", description: "", color: PALETTE[Math.floor(Math.random() * PALETTE.length)]! });
    setDialog(kind);
  };

  const submit = () =>
    start(async () => {
      if (!form.name.trim()) return;
      if (editing) {
        const w = await updateWorkspaceAction(ws.id, form);
        toast.success("Workspace actualizado");
        router.push(`/w/${w.slug}`);
      } else {
        const w = await createWorkspaceAction(form);
        toast.success(`Workspace "${w.name}" creado`);
        router.push(`/w/${w.slug}`);
      }
      setDialog(null);
    });

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-elevated">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white shadow-sm" style={{ background: `linear-gradient(135deg, ${ws.color}, ${ws.color}aa)` }}>
              {ws.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{ws.name}</span>
              <span className="block truncate text-[11px] text-subtle">{ws.description || "Workspace"}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-subtle" />
          </button>
        </MenuTrigger>
        <MenuContent align="start" className="w-60">
          <MenuLabel>Organizaciones</MenuLabel>
          {workspaces.map((w) => (
            <MenuItem
              key={w.id}
              onSelect={() => {
                void setDefaultWorkspaceAction(w.id);
                router.push(`/w/${w.slug}`);
              }}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: w.color }} />
              <span className="flex-1 truncate">{w.name}</span>
              {w.id === ws.id && <Check className="h-4 w-4 text-accent" />}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem onSelect={() => openDialog("new")}>
            <Plus className="h-4 w-4" /> Nueva organización
          </MenuItem>
          <MenuItem onSelect={() => openDialog("edit")}>
            <Pencil className="h-4 w-4" /> Editar “{ws.name}”
          </MenuItem>
          {workspaces.length > 1 && (
            <MenuItem
              danger
              onSelect={() => {
                if (!confirm(`¿Eliminar el workspace "${ws.name}" con todo su contenido? No se puede deshacer.`)) return;
                start(async () => {
                  const next = await deleteWorkspaceAction(ws.id);
                  router.push(`/w/${next}`);
                });
              }}
            >
              <Trash2 className="h-4 w-4" /> Eliminar workspace
            </MenuItem>
          )}
        </MenuContent>
      </Menu>

      <Dialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={editing ? "Editar organización" : "Nueva organización"}
        description={editing ? undefined : "Cada organización o cliente tiene su propio espacio de conocimiento."}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input autoFocus placeholder="Nombre (p.ej. Acme Corp)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Textarea rows={2} placeholder="Descripción breve (opcional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={pending || !form.name.trim()}>
              {editing ? "Guardar" : "Crear"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PALETTE.map((c) => (
        <button
          type="button"
          key={c}
          onClick={() => onChange(c)}
          className={cn("h-6 w-6 cursor-pointer rounded-full ring-offset-2 ring-offset-panel transition hover:scale-110", value === c && "ring-2 ring-fg/60")}
          style={{ background: c }}
          aria-label={c}
        />
      ))}
    </div>
  );
}
