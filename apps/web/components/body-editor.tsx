"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn, normalize } from "@/lib/utils";
import type { EntryLite } from "./markdown";

/** Caret pixel position inside a textarea using a mirror element. */
function caretCoords(el: HTMLTextAreaElement, pos: number) {
  const div = document.createElement("div");
  const style = getComputedStyle(el);
  for (const p of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "padding", "border", "boxSizing", "whiteSpace", "wordWrap", "tabSize"] as const)
    div.style[p] = style[p];
  div.style.position = "absolute";
  div.style.visibility = "hidden";
  div.style.whiteSpace = "pre-wrap";
  div.style.wordWrap = "break-word";
  div.style.width = `${el.clientWidth}px`;
  div.textContent = el.value.slice(0, pos);
  const span = document.createElement("span");
  span.textContent = "​";
  div.appendChild(span);
  document.body.appendChild(div);
  const r = { top: span.offsetTop - el.scrollTop, left: span.offsetLeft, lh: parseFloat(style.lineHeight) || 20 };
  document.body.removeChild(div);
  return r;
}

/** Markdown textarea with [[ wiki-link autocomplete. */
export function BodyEditor({
  value,
  onChange,
  entries,
  selfId,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  entries: EntryLite[];
  selfId: string;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [mention, setMention] = useState<{ start: number; query: string; top: number; left: number } | null>(null);
  const [hi, setHi] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(280, el.scrollHeight + 8)}px`;
  }, [value]);

  const matches = useMemo(() => {
    if (!mention) return [];
    const n = normalize(mention.query);
    return entries
      .filter((e) => e.id !== selfId)
      .map((e) => {
        const t = normalize(e.title);
        const alias = e.aliases.find((a) => normalize(a).includes(n));
        const score = !n ? 1 : t.startsWith(n) ? 3 : t.includes(n) ? 2 : alias ? 1 : 0;
        return { e, score, alias };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.e.title.localeCompare(b.e.title))
      .slice(0, 7);
  }, [mention, entries, selfId]);

  const detect = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart;
    const before = el.value.slice(0, pos);
    const m = before.match(/\[\[([^\]\n|]{0,60})$/);
    if (!m) return setMention(null);
    const c = caretCoords(el, pos);
    setMention({ start: pos - m[1]!.length, query: m[1]!, top: c.top + c.lh + 4, left: Math.min(c.left, el.clientWidth - 280) });
    setHi(0);
  };

  const pick = (title: string) => {
    const el = ref.current!;
    if (!mention) return;
    const after = el.value.slice(el.selectionStart);
    const closing = after.startsWith("]]") ? 2 : 0;
    const next = `${el.value.slice(0, mention.start)}${title}]]${after.slice(closing)}`;
    const caret = mention.start + title.length + 2;
    onChange(next);
    setMention(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const showCreate = mention && mention.query.trim() && !matches.some((m) => normalize(m.e.title) === normalize(mention.query));
  const options = [...matches.map((m) => m.e.title), ...(showCreate ? [mention!.query.trim()] : [])];

  return (
    <div className="relative">
      <textarea
        ref={ref}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          detect(e.target);
        }}
        onClick={(e) => detect(e.currentTarget)}
        onBlur={() => setTimeout(() => setMention(null), 150)}
        onKeyDown={(e) => {
          if (!mention || !options.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHi((h) => (h + 1) % options.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => (h - 1 + options.length) % options.length);
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            pick(options[hi]!);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setMention(null);
          }
        }}
        placeholder={"Escribe notas en markdown…\n\nUsa [[ para enlazar personas, proyectos o conceptos."}
        className="block w-full resize-none rounded-xl border border-line bg-panel px-4 py-3 font-mono text-[13px] leading-6 text-fg outline-none transition placeholder:text-subtle focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
      />
      {mention && options.length > 0 && (
        <div className="absolute z-30 w-72 rounded-xl border border-line bg-panel p-1 shadow-2xl shadow-black/30" style={{ top: mention.top, left: Math.max(8, mention.left) }}>
          <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">Enlazar a</div>
          {matches.map((m, i) => (
            <button
              key={m.e.id}
              onMouseDown={(ev) => {
                ev.preventDefault();
                pick(m.e.title);
              }}
              className={cn("flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm", i === hi ? "bg-elevated" : "hover:bg-elevated")}
            >
              <span>{m.e.icon}</span>
              <span className="truncate">{m.e.title}</span>
              {m.alias && m.score === 1 && <span className="truncate text-xs text-subtle">({m.alias})</span>}
              <span className="ml-auto shrink-0 text-[11px] text-subtle">{m.e.collection}</span>
            </button>
          ))}
          {showCreate && (
            <button
              onMouseDown={(ev) => {
                ev.preventDefault();
                pick(mention.query.trim());
              }}
              className={cn("flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-muted", hi === matches.length ? "bg-elevated" : "hover:bg-elevated")}
            >
              <span className="text-subtle">+</span> Enlace pendiente “{mention.query.trim()}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}
