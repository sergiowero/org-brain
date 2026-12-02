import { resolveWorkspace } from "@org-brain/core";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function Home() {
  redirect(`/w/${resolveWorkspace().slug}`);
}
