"use server";

import * as core from "@org-brain/core";
import { revalidatePath } from "next/cache";

const refresh = () => revalidatePath("/", "layout");

export async function createWorkspaceAction(input: { name: string; color?: string; description?: string }) {
  const ws = core.createWorkspace(input);
  core.setDefaultWorkspace(ws.id);
  refresh();
  return ws;
}

export async function updateWorkspaceAction(id: string, patch: { name?: string; color?: string; description?: string }) {
  const ws = core.updateWorkspace(id, patch);
  refresh();
  return ws;
}

export async function deleteWorkspaceAction(id: string) {
  core.deleteWorkspace(id);
  refresh();
  return core.resolveWorkspace().slug;
}

export async function setDefaultWorkspaceAction(id: string) {
  core.setDefaultWorkspace(id);
}

export async function createCollectionAction(workspaceId: string, input: { name: string; icon?: string; color?: string; fieldHints?: string[] }) {
  const c = core.createCollection({ workspaceId, ...input });
  refresh();
  return c;
}

export async function updateCollectionAction(
  workspaceId: string,
  id: string,
  patch: { name?: string; icon?: string; color?: string; fieldHints?: string[]; position?: number },
) {
  const c = core.updateCollection(workspaceId, id, patch);
  refresh();
  return c;
}

export async function deleteCollectionAction(workspaceId: string, id: string) {
  core.deleteCollection(workspaceId, id);
  refresh();
}

export async function createEntryAction(input: core.CreateEntryInput) {
  const e = core.createEntry(input);
  refresh();
  return e;
}

export async function updateEntryAction(id: string, patch: core.UpdateEntryInput) {
  const e = core.updateEntry(id, patch);
  refresh();
  return core.getEntryDetail(e.id)!;
}

export async function deleteEntryAction(id: string) {
  core.deleteEntry(id);
  refresh();
}

export async function linkEntriesAction(fromId: string, toId: string, label: string) {
  core.linkEntries(fromId, toId, label);
  refresh();
  return core.getEntryDetail(fromId)!;
}

export async function unlinkAction(linkId: string, entryId: string) {
  core.unlink(linkId);
  refresh();
  return core.getEntryDetail(entryId)!;
}
