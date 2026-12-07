import Link from "next/link";
import { ROUTES } from "@cookalong/config";

export function StaticDocPage({
  title,
  lead,
  sections,
  ctaHref,
  ctaLabel,
}: {
  title: string;
  lead: string;
  sections: Array<{ heading: string; body: string }>;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <header className="space-y-2 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-[var(--ui-muted)]">{lead}</p>
      </header>

      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-1">
            <h2 className="text-base font-semibold">{section.heading}</h2>
            <p className="text-sm">{section.body}</p>
          </section>
        ))}
      </div>

      {ctaHref && ctaLabel ? (
        <div>
          <Link href={ctaHref} className="ui-touch-target inline-flex items-center underline text-sm">
            {ctaLabel}
          </Link>
        </div>
      ) : (
        <div>
          <Link href={ROUTES.explore} className="ui-touch-target inline-flex items-center underline text-sm">
            Explore recipes
          </Link>
        </div>
      )}
    </main>
  );
}
