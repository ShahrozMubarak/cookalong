"use client";

import { copy } from "@cookalong/config";

export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-xl p-6 space-y-4" role="alert">
      <h1 className="text-2xl font-semibold">{copy.errors.unknown}</h1>
      <button
        type="button"
        onClick={() => reset()}
        className="border border-[var(--border)] px-4 py-2 text-sm"
      >
        {copy.common.retry}
      </button>
    </main>
  );
}
