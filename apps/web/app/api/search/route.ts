import * as core from "@org-brain/core";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  try {
    const ws = core.resolveWorkspace(p.get("ws"));
    const hits = await core.search(ws.id, p.get("q") ?? "", {
      collection: p.get("collection") ?? undefined,
      tags: p.getAll("tag"),
      limit: Number(p.get("limit") ?? 12),
      mode: (p.get("mode") as "hybrid" | "text" | "semantic" | null) ?? undefined,
    });
    return NextResponse.json({ hits });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message, hits: [] }, { status: 400 });
  }
}
