"use client";

import type { Collection } from "@org-brain/core";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createCollectionAction, updateCollectionAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import { ColorPicker } from "./sidebar";
import { Button, Dialog, Input } from "./ui";

const ICONS = ["📁", "👤", "🚀", "💡", "🧩", "🏢", "🛠️", "📊", "📜", "🔑", "🗓️", "🧭", "⚙️", "🔗", "📌", "🧪"];

export function CollectionDialog({
  open,
  onOpenChange,
  workspaceId,
  collection,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workspaceId: string;
  collection?: Collection;
  onSaved?: (c: Collection) => void;
}) {
  const [name, setName] = useState(collection?.name ?? "");
  const [icon, setIcon] = useState(collection?.icon ?? "📁");
  const [color, setColor] = useState(collection?.color ?? "#64748b");
  const [hints, setHints] = useState((collection?.fieldHints ?? []).join(", "));
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      if (!name.trim()) return;
      const fieldHints = hints
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean);
      const c = collection
        ? await updateCollectionAction(workspaceId, collection.id, { name, icon, color, fieldHints })
        : await createCollectionAction(workspaceId, { name, icon, color, fieldHints });
      toast.success(collection ? "Colección actualizada" : `Colección "${c.name}" creada`);
      onOpenChange(false);
      onSaved?.(c);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={collection ? "Editar colección" : "Nueva colección"}
      description="Un grupo libre de información: Sistemas, Siglas, Rituales, Decisiones…"
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex gap-2">
          <Input className="w-12 text-center text-lg" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} aria-label="Icono" />
          <Input autoFocus placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1">
          {ICONS.map((i) => (
            <button
              type="button"
              key={i}
              onClick={() => setIcon(i)}
              className={cn("h-8 w-8 cursor-pointer rounded-lg text-base transition hover:bg-elevated", icon === i && "bg-elevated ring-1 ring-line")}
            >
              {i}
            </button>
          ))}
        </div>
        <ColorPicker value={color} onChange={setColor} />
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">Campos sugeridos (opcional, separados por coma)</label>
          <Input placeholder="owner, estado, enlace" value={hints} onChange={(e) => setHints(e.target.value)} />
          <p className="mt-1.5 text-xs text-subtle">Se pre-rellenan al crear una entrada. Siempre puedes añadir o quitar campos libremente.</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={pending || !name.trim()}>
            {collection ? "Guardar" : "Crear colección"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
