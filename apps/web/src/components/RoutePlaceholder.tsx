import Link from "next/link";
import { copy, ROUTES } from "@cookalong/config";

export type RouteAccess = "public" | "guest" | "authed" | "creator" | "moderator" | "admin";

export function RoutePlaceholder({
  title,
  route,
  access,
  description,
  state = "ready",
}: {
  title: string;
  route: string;
  access: RouteAccess;
  description?: string;
  state?: "ready" | "loading" | "empty" | "error" | "offline" | "no-permission";
}) {
  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="border-b border-[var(--border)] pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-[var(--muted)]">{copy.brandName} · {access.toUpperCase()}</p>
          <h1 className="text-2xl font-semibold">{title}</h1>
        </div>
        <nav aria-label="Placeholder quick navigation" className="flex flex-wrap gap-3 text-sm underline">
          <Link href={`${ROUTES.home}?landing=1`}>Landing</Link>
          <Link href={ROUTES.explore}>{copy.nav.explore}</Link>
          <Link href={ROUTES.feed}>{copy.nav.home}</Link>
          <Link href={ROUTES.login}>{copy.nav.login}</Link>
        </nav>
      </header>

      <section aria-label={title} className="border border-[var(--border)] p-4 space-y-2">
        <div className="text-xs text-[var(--muted)]">Route: {route}</div>
        {description ? <p className="text-sm">{description}</p> : null}
        {state === "loading" && <p role="status">{copy.common.loading}</p>}
        {state === "empty" && <p>{copy.common.empty}</p>}
        {state === "error" && <p role="alert">{copy.errors.unknown}</p>}
        {state === "offline" && <p role="status">{copy.common.offlineNotice}</p>}
        {state === "no-permission" && <p role="alert">{copy.common.noPermission}</p>}
      </section>
    </main>
  );
}
