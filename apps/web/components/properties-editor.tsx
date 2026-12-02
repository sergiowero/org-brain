"use client";

import type { Properties } from "@org-brain/core";
import { List, Plus, Trash2, Type } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Tip } from "./ui";

type Row = { key: string; value: string; list: boolean; uid: number };

let uid = 0;
const toRows = (p: Properties): Row[] =>
  Object.entries(p).map(([key, v]) => ({ key, value: Array.isArray(v) ? v.join(", ") : v, list: Array.isArray(v), uid: uid++ }));

const toProps = (rows: Row[]): Properties =>
  Object.fromEntries(
    rows
      .filter((r) => r.key.trim())
      .map((r) => [
        r.key.trim(),
        r.list
          ? r.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : r.value,
      ]),
  );

const pretty = (k: string) => k.replace(/_/g, " ");

/** Free-form key/value editor. Values are text or lists (comma separated). */
export function PropertiesEditor({ value, onChange }: { value: Properties; onChange: (p: Properties) => void }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(value));
  const lastSent = useRef(JSON.stringify(value));
  const newKeyRef = useRef<HTMLInputElement>(null);
  const [focusNew, setFocusNew] = useState(false);

  // Sync if the entry changed elsewhere (e.g. navigation).
  useEffect(() => {
    const s = JSON.stringify(value);
    if (s !== lastSent.current) {
      lastSent.current = s;
      setRows(toRows(value));
    }
  }, [value]);

  useEffect(() => {
    if (focusNew) {
      newKeyRef.current?.focus();
      setFocusNew(false);
    }
  }, [focusNew]);

  const commit = (next: Row[]) => {
    setRows(next);
    const p = toProps(next);
    const s = JSON.stringify(p);
    if (s !== lastSent.current) {
      lastSent.current = s;
      onChange(p);
    }
  };

  const update = (i: number, patch: Partial<Row>, save = false) => {
    const next = rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
    if (save) commit(next);
    else setRows(next);
  };

  return (
    <div className="space-y-px">
      {rows.map((r, i) => (
        <div key={r.uid} className="group grid grid-cols-[minmax(110px,180px)_1fr_auto] items-start gap-2 rounded-lg px-1 py-0.5 hover:bg-elevated/50">
          <input
            ref={i === rows.length - 1 ? newKeyRef : undefined}
            value={pretty(r.key)}
            onChange={(e) => update(i, { key: e.target.value.replace(/ /g, "_") })}
            onBlur={() => commit(rows)}
            placeholder="propiedad"
            className="h-8 truncate rounded-md bg-transparent px-2 text-sm text-muted outline-none placeholder:text-subtle focus:bg-panel focus:text-fg focus:ring-1 focus:ring-accent/40"
          />
          {r.list ? (
            <ListValue value={r.value} onChange={(v) => update(i, { value: v }, true)} />
          ) : (
            <AutoTextarea value={r.value} onChange={(v) => update(i, { value: v })} onBlur={() => commit(rows)} />
          )}
          <div className="flex items-center gap-0.5 pt-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
            <Tip label={r.list ? "Convertir a texto" : "Convertir a lista"}>
              <button onClick={() => update(i, { list: !r.list }, true)} className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-subtle hover:bg-line/60 hover:text-fg">
                {r.list ? <Type className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
              </button>
            </Tip>
            <Tip label="Quitar propiedad">
              <button onClick={() => commit(rows.filter((_, j) => j !== i))} className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-subtle hover:bg-red-500/10 hover:text-red-500">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Tip>
          </div>
        </div>
      ))}
      <button
        onClick={() => {
          setRows([...rows, { key: "", value: "", list: false, uid: uid++ }]);
          setFocusNew(true);
        }}
        className="mt-1 flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-subtle transition hover:bg-elevated hover:text-fg"
      >
        <Plus className="h-3.5 w-3.5" /> Añadir propiedad
      </button>
    </div>
  );
}

function AutoTextarea({ value, onChange, onBlur }: { value: string; onChange: (v: string) => void; onBlur: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(32, el.scrollHeight)}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      placeholder="Vacío"
      className={cn(
        "min-h-8 w-full resize-none rounded-md bg-transparent px-2 py-1.5 text-sm leading-5 outline-none placeholder:text-subtle/70 focus:bg-panel focus:ring-1 focus:ring-accent/40",
      )}
    />
  );
}

function ListValue({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const items = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const [draft, setDraft] = useState("");
  const add = () => {
    if (draft.trim()) onChange([...items, draft.trim()].join(", "));
    setDraft("");
  };
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-1 rounded-md px-1.5 py-1 focus-within:bg-panel focus-within:ring-1 focus-within:ring-accent/40">
      {items.map((it, i) => (
        <span key={`${it}-${i}`} className="inline-flex items-center gap-1 rounded-md bg-elevated px-1.5 py-0.5 text-xs ring-1 ring-line/60">
          {it}
          <button
            className="cursor-pointer text-subtle hover:text-fg"
            onClick={() => onChange(items.filter((_, j) => j !== i).join(", "))}
            aria-label={`Quitar ${it}`}
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !draft && items.length) onChange(items.slice(0, -1).join(", "));
        }}
        placeholder={items.length ? "" : "Añadir…"}
        className="h-6 min-w-16 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle/70"
      />
    </div>
  );
}
