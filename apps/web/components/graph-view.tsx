"use client";

import type { Collection, GraphData } from "@org-brain/core";
import { Network } from "lucide-react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ForceGraphMethods } from "react-force-graph-2d";
import { cn, normalize } from "@/lib/utils";

const ForceGraph2D = dynamic(() => import("./force-graph"), { ssr: false });

type N = GraphData["nodes"][number] & { x?: number; y?: number };
type L = { source: string | N; target: string | N; label: string };

const idOf = (v: string | N) => (typeof v === "string" ? v : v.id);

export function GraphView({ data, collections, wsSlug }: { data: GraphData; collections: Collection[]; wsSlug: string }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showIsolated, setShowIsolated] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const fitted = useRef(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const graph = useMemo(() => {
    const nodes = data.nodes.filter((n) => !hidden.has(n.collection.id) && (showIsolated || n.degree > 0));
    const ids = new Set(nodes.map((n) => n.id));
    const links = data.edges.filter((e) => ids.has(e.source) && ids.has(e.target)).map((e) => ({ source: e.source, target: e.target, label: e.label }));
    return { nodes: nodes.map((n) => ({ ...n })), links };
  }, [data, hidden, showIsolated]);

  // Spread nodes out: stronger repulsion and longer links.
  useEffect(() => {
    fitted.current = false;
    const t = setInterval(() => {
      const fg = fgRef.current;
      if (!fg) return;
      clearInterval(t);
      (fg.d3Force("charge") as unknown as { strength: (n: number) => void } | undefined)?.strength(-260);
      (fg.d3Force("link") as unknown as { distance: (n: number) => void } | undefined)?.distance(80);
      fg.d3ReheatSimulation();
    }, 50);
    return () => clearInterval(t);
  }, [graph]);

  const neighbors = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of data.edges) {
      if (!m.has(e.source)) m.set(e.source, new Set());
      if (!m.has(e.target)) m.set(e.target, new Set());
      m.get(e.source)!.add(e.target);
      m.get(e.target)!.add(e.source);
    }
    return m;
  }, [data.edges]);

  const nq = normalize(q);
  const focus = hover ? new Set([hover, ...(neighbors.get(hover) ?? [])]) : null;
  const isDim = (id: string, title: string) => (focus ? !focus.has(id) : nq ? !normalize(title).includes(nq) : false);

  const fg = dark ? "#ededf0" : "#18181b";
  const subtle = dark ? "#63636e" : "#a1a1aa";
  const line = dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <Network className="h-5 w-5 text-accent" /> Grafo
        </h1>
        <span className="text-sm text-subtle">
          {graph.nodes.length} nodos · {graph.links.length} relaciones
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {collections.map((c) => (
            <button
              key={c.id}
              onClick={() =>
                setHidden((h) => {
                  const n = new Set(h);
                  if (n.has(c.id)) n.delete(c.id);
                  else n.add(c.id);
                  return n;
                })
              }
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition",
                hidden.has(c.id) ? "border-line text-subtle opacity-50" : "border-line bg-panel text-fg",
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
              {c.name}
            </button>
          ))}
          <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs text-muted">
            <input type="checkbox" checked={showIsolated} onChange={(e) => setShowIsolated(e.target.checked)} className="accent-[var(--accent)]" />
            Mostrar aislados
          </label>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Resaltar…"
            className="ml-2 h-8 w-40 rounded-lg border border-line bg-panel px-3 text-sm outline-none placeholder:text-subtle focus:border-accent/50"
          />
        </div>
      </header>
      <div ref={wrap} className="relative min-h-0 flex-1" style={{ background: dark ? "radial-gradient(circle at 50% 40%, #15151c, #0b0b0f)" : "radial-gradient(circle at 50% 40%, #ffffff, #f4f4f6)" }}>
        {graph.nodes.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-subtle">No hay nodos para mostrar. Enlaza entradas con [[Título]] o relaciones.</div>
        ) : (
          <ForceGraph2D
            fgRef={fgRef}
            onEngineStop={() => {
              if (!fitted.current) {
                fitted.current = true;
                fgRef.current?.zoomToFit(500, 90);
              }
            }}
            width={size.w}
            height={size.h}
            graphData={graph}
            backgroundColor="transparent"
            nodeRelSize={5}
            nodeVal={(n) => 1 + (n as N).degree * 0.8}
            cooldownTicks={120}
            linkColor={(l) => {
              const link = l as L;
              if (!focus) return line;
              return focus.has(idOf(link.source)) && focus.has(idOf(link.target)) && (idOf(link.source) === hover || idOf(link.target) === hover) ? `${fg}99` : `${line}`;
            }}
            linkWidth={(l) => (hover && (idOf((l as L).source) === hover || idOf((l as L).target) === hover) ? 1.8 : 1)}
            linkDirectionalArrowLength={3.5}
            linkDirectionalArrowRelPos={1}
            linkCanvasObjectMode={() => "after"}
            linkCanvasObject={(l, ctx, scale) => {
              const link = l as L;
              if (!hover || (idOf(link.source) !== hover && idOf(link.target) !== hover)) return;
              const s = link.source as N;
              const t = link.target as N;
              if (s.x == null || t.x == null) return;
              ctx.font = `${10 / scale}px var(--font-geist-sans), sans-serif`;
              ctx.fillStyle = subtle;
              ctx.textAlign = "center";
              ctx.fillText(link.label.replace(/_/g, " "), (s.x + t.x) / 2, (s.y! + t.y!) / 2 - 3 / scale);
            }}
            onNodeHover={(n) => setHover(n ? (n as N).id : null)}
            onNodeClick={(n) => router.push(`/w/${wsSlug}/e/${(n as N).id}`)}
            nodeCanvasObject={(n, ctx, scale) => {
              const node = n as N;
              const r = 4 + Math.sqrt(node.degree) * 2.2;
              const dim = isDim(node.id, node.title);
              ctx.globalAlpha = dim ? 0.15 : 1;
              ctx.beginPath();
              ctx.arc(node.x!, node.y!, r, 0, 2 * Math.PI);
              ctx.fillStyle = node.collection.color;
              ctx.shadowColor = node.collection.color;
              ctx.shadowBlur = node.id === hover ? 18 : 6;
              ctx.fill();
              ctx.shadowBlur = 0;
              if (node.id === hover) {
                ctx.lineWidth = 2 / scale;
                ctx.strokeStyle = fg;
                ctx.stroke();
              }
              const showLabel = scale > 1.1 || node.degree >= 2 || node.id === hover || (focus?.has(node.id) ?? false);
              if (showLabel) {
                const fs = Math.max(11 / scale, 2.5);
                ctx.font = `${node.id === hover ? 600 : 500} ${fs}px var(--font-geist-sans), sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillStyle = fg;
                ctx.fillText(node.title, node.x!, node.y! + r + 2 / scale);
              }
              ctx.globalAlpha = 1;
            }}
            nodePointerAreaPaint={(n, color, ctx) => {
              const node = n as N;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(node.x!, node.y!, 6 + Math.sqrt(node.degree) * 2.2, 0, 2 * Math.PI);
              ctx.fill();
            }}
          />
        )}
        {hover && (
          <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-line bg-panel/90 px-3 py-2 text-xs shadow-lg backdrop-blur">
            {(() => {
              const n = data.nodes.find((x) => x.id === hover);
              return n ? (
                <>
                  <span className="mr-1">{n.collection.icon}</span>
                  <b>{n.title}</b> <span className="text-subtle">· {n.collection.name} · {n.degree} relaciones</span>
                </>
              ) : null;
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
