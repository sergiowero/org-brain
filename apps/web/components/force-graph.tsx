"use client";

import ForceGraph2D, { type ForceGraphMethods, type ForceGraphProps } from "react-force-graph-2d";
import type { MutableRefObject } from "react";

/** Wrapper so the graph ref survives next/dynamic (which does not forward refs). */
export default function ForceGraph({ fgRef, ...props }: ForceGraphProps & { fgRef: MutableRefObject<ForceGraphMethods | undefined> }) {
  return <ForceGraph2D ref={fgRef} {...props} />;
}
