import Link from "next/link";
import { copy, ROUTES } from "@cookalong/config";

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">{copy.common.notFound}</h1>
      <p className="text-sm text-[var(--muted)]">{copy.errors.notFound}</p>
      <Link href={ROUTES.explore} className="inline-block underline text-sm">
        {copy.nav.explore}
      </Link>
    </main>
  );
}
