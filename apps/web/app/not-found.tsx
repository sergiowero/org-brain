import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex h-full min-h-dvh flex-col items-center justify-center gap-3 text-center">
      <p className="text-5xl">🧠</p>
      <h1 className="text-xl font-semibold">No encontrado</h1>
      <p className="text-sm text-subtle">Esa entrada o workspace no existe (o fue eliminado).</p>
      <Link href="/" className="mt-2 text-sm text-accent underline underline-offset-4">
        Volver al inicio
      </Link>
    </div>
  );
}
