"use client";

import { useEffect, useState } from "react";
import { BRAND_NAME, copy } from "@cookalong/config";
import type { MockRecipeSummary } from "@/mocks/fixtures/recipes";
import { getApiClient } from "@/lib/api";

export default function HomePage() {
  const [recipes, setRecipes] = useState<MockRecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    api
      .GET("/v1/recipes", { params: { query: { limit: 6 } } })
      .then((res) => {
        if (!active) return;
        if (res.error) {
          setErrorMsg(copy.errors.unavailable);
        } else {
          setRecipes(res.data?.data ?? []);
        }
      })
      .catch(() => {
        if (active) setErrorMsg(copy.errors.offline);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="border-b border-[var(--border)] pb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{BRAND_NAME}</h1>
        <span className="text-xs px-2 py-1 border border-[var(--border)]">
          API: {process.env.NEXT_PUBLIC_API_MODE ?? "mock"}
        </span>
      </header>

      <section aria-label="Sample recipes query">
        <h2 className="text-lg font-medium mb-3">Stage 1 Typed API Check</h2>
        {loading ? (
          <p role="status">{copy.common.loading}</p>
        ) : errorMsg ? (
          <p role="alert">{errorMsg}</p>
        ) : recipes.length === 0 ? (
          <p>{copy.common.empty}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {recipes.map((recipe) => (
              <li key={recipe.id} className="border border-[var(--border)] p-4">
                <div className="font-medium">{recipe.title}</div>
                <div className="text-sm text-[var(--muted)]">
                  {recipe.creator.display_name} · {recipe.total_min} min · {recipe.difficulty}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
