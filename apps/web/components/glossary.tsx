"use client";

import type { Entry } from "@org-brain/core";
import { BookA, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { normalize } from "@/lib/utils";
import { NewEntryButton } from "./collection-view";

const meaning = (e: Entry) => {
  const p = e.properties;
  const v = p.significado ?? p.definicion ?? p.meaning;
  if (v && (Array.isArray(v) ? v.length : v.trim())) return Array.isArray(v) ? v.join(", ") : v;
  return e.body.split("\n").find((l) => l.trim())?.replace(/[#*>[\]]/g, "") ?? "";
};

export function Glossary({ entries, wsSlug, workspaceId, collectionId }: { entries: Entry[]; wsSlug: string; workspaceId: string; collectionId: string }) {
  const [q, setQ] = useState("");
  const base = `/w/${wsSlug}`;
  const groups = useMemo(() => {
    const n = normalize(q);
    const list = entries.filter((e) => !n || normalize([e.title, ...e.aliases, meaning(e)].join(" ")).includes(n));
    const m = new Map<string, Entry[]>();
    for (const e of list) {
      const letter = normalize(e.title)[0]?.toUpperCase() ?? "#";
      const k = /[A-Z]/.test(letter) ? letter : "#";
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m].sort(([a], [b]) => a.localeCompare(b));
  }, [entries, q]);

  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <header className="mb-6 flex items-end gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <BookA className="h-7 w-7 text-accent" /> Glosario
          </h1>
          <p className="mt-1 text-sm text-subtle">Términos, códigos y siglas del negocio con sus alias.</p>
        </div>
        <div className="ml-auto">
          <NewEntryButton workspaceId={workspaceId} wsSlug={wsSlug} collection={collectionId} label="Nuevo término" />
        </div>
      </header>
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca un término, alias o código (p.ej. 354)…"
          className="h-11 w-full rounded-xl border border-line bg-panel pl-11 pr-4 outline-none placeholder:text-subtle focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
        />
      </div>
      {groups.length === 0 && <p className="py-10 text-center text-sm text-subtle">{entries.length ? "Sin coincidencias." : "Aún no hay conceptos."}</p>}
      <div className="space-y-8">
        {groups.map(([letter, list]) => (
          <section key={letter}>
            <h2 className="mb-2 font-mono text-xs text-subtle">{letter}</h2>
            <dl className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line bg-panel">
              {list.map((e) => (
                <Link key={e.id} href={`${base}/e/${e.id}`} className="group grid gap-1 px-5 py-3.5 transition hover:bg-elevated/60 sm:grid-cols-[220px_1fr] sm:gap-6">
                  <dt>
                    <span className="font-semibold group-hover:text-accent">{e.title}</span>
                    {e.aliases.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {e.aliases.map((a) => (
                          <span key={a} className="rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] text-accent">
                            {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </dt>
                  <dd className="text-sm text-muted">{meaning(e) || <span className="italic text-subtle">Sin definición</span>}</dd>
                </Link>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
