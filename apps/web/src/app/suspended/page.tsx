import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";

export const metadata: Metadata = {
  title: `${copy.auth.suspendedTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SuspendedPage() {
  return (
    <main className="mx-auto max-w-lg p-6 space-y-4">
      <h1 className="text-2xl font-semibold">{copy.auth.suspendedTitle}</h1>
      <p className="text-sm text-[var(--ui-muted)]">{copy.auth.suspendedBody}</p>
      <Link href={ROUTES.contact} className="inline-block text-sm underline">
        Contact support
      </Link>
    </main>
  );
}
