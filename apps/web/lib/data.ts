import "server-only";
import * as core from "@org-brain/core";
import { notFound } from "next/navigation";

export function loadWorkspace(slug: string) {
  const ws = core.getWorkspace(decodeURIComponent(slug));
  if (!ws) notFound();
  return ws;
}
