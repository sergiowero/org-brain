"use client";

import { Search, Sparkles } from "lucide-react";
import { openPalette } from "./sidebar";
import { Kbd } from "./ui";

export function SearchHero() {
  return (
    <button
      onClick={openPalette}
      className="group mt-8 flex h-14 w-full max-w-2xl cursor-pointer items-center gap-3 rounded-2xl border border-line bg-panel/80 px-5 text-left shadow-lg shadow-black/5 backdrop-blur transition hover:border-accent/40"
    >
      <Search className="h-5 w-5 text-subtle" />
      <span className="flex-1 text-subtle">Pregunta lo que sea: personas, proyectos, conceptos…</span>
      <Sparkles className="h-4 w-4 text-accent opacity-60 transition group-hover:opacity-100" />
      <Kbd>⌘</Kbd>
      <Kbd>K</Kbd>
    </button>
  );
}
