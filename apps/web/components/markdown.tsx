"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { normalize } from "@/lib/utils";

export type EntryLite = { id: string; title: string; aliases: string[]; icon: string; collection: string };

export function buildTitleIndex(entries: EntryLite[]) {
  const m = new Map<string, EntryLite>();
  for (const e of entries) {
    for (const a of e.aliases) if (!m.has(normalize(a))) m.set(normalize(a), e);
  }
  for (const e of entries) m.set(normalize(e.title), e); // titles win over aliases
  return m;
}

export function Markdown({ source, base, index }: { source: string; base: string; index: Map<string, EntryLite> }) {
  const md = source.replace(/\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g, (_m, target: string, label?: string) => {
    const e = index.get(normalize(target));
    const text = (label ?? target).trim().replace(/[[\]]/g, "");
    return e ? `[${text}](${base}/e/${e.id})` : `[${text}](#missing-${encodeURIComponent(target.trim())})`;
  });
  return (
    <div className="prose-brain">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          a: ({ href = "", children }) => {
            if (href.startsWith(`${base}/e/`))
              return (
                <Link href={href} className="wikilink">
                  {children}
                </Link>
              );
            if (href.startsWith("#missing-"))
              return (
                <span className="wikilink missing" title="Todavía no existe una entrada con ese nombre">
                  {children}
                </span>
              );
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {md}
      </ReactMarkdown>
    </div>
  );
}
