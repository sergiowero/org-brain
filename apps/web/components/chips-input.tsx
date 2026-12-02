"use client";

import { useMemo, useState } from "react";
import { cn, normalize } from "@/lib/utils";
import { Tag } from "./ui";

/** Inline chip editor for tags / aliases with optional suggestions. */
export function ChipsInput({
  values,
  onChange,
  placeholder,
  suggestions = [],
  variant = "tag",
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  suggestions?: string[];
  variant?: "tag" | "alias";
}) {
  const [draft, setDraft] = useState("");
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);

  const matches = useMemo(() => {
    const n = normalize(draft);
    if (!n) return [];
    return suggestions.filter((s) => normalize(s).includes(n) && !values.includes(s)).slice(0, 6);
  }, [draft, suggestions, values]);

  const add = (v: string) => {
    const t = v.trim().replace(/,$/, "");
    if (t && !values.some((x) => normalize(x) === normalize(t))) onChange([...values, t]);
    setDraft("");
    setHi(0);
  };

  return (
    <div className="relative">
      <div
        className={cn(
          "flex min-h-8 flex-wrap items-center gap-1.5 rounded-lg px-1.5 py-1 transition",
          focus ? "bg-panel ring-1 ring-accent/40" : "hover:bg-elevated/60",
        )}
      >
        {values.map((v) =>
          variant === "tag" ? (
            <Tag key={v} name={v} onRemove={() => onChange(values.filter((x) => x !== v))} />
          ) : (
            <span key={v} className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-1.5 py-0.5 text-xs text-accent">
              {v}
              <button className="cursor-pointer opacity-60 hover:opacity-100" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Quitar ${v}`}>
                ×
              </button>
            </span>
          ),
        )}
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setHi(0);
          }}
          onFocus={() => setFocus(true)}
          onBlur={() => {
            setFocus(false);
            if (draft.trim()) add(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(matches[hi] ?? draft);
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1));
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setHi((h) => Math.min(h + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHi((h) => Math.max(h - 1, 0));
            } else if (e.key === "Escape") {
              setDraft("");
            }
          }}
          placeholder={values.length ? "" : placeholder}
          className="h-6 min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
        />
      </div>
      {focus && matches.length > 0 && (
        <div className="absolute left-0 top-full z-20 mt-1 w-64 rounded-xl border border-line bg-panel p-1 shadow-xl">
          {matches.map((m, i) => (
            <button
              key={m}
              onMouseDown={(e) => {
                e.preventDefault();
                add(m);
              }}
              className={cn("block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-sm", i === hi ? "bg-elevated" : "hover:bg-elevated")}
            >
              {variant === "tag" ? `#${m}` : m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
