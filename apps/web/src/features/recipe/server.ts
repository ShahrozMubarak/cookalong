import { getClientEnv, getServerEnv } from "@/lib/env";
import { MOCK_RECIPES, type MockRecipeDetail } from "@/mocks/fixtures/recipes";

export type RecipeLookupResult =
  | { kind: "ok"; recipe: MockRecipeDetail }
  | { kind: "private" }
  | { kind: "removed" }
  | { kind: "not_found" };

export async function fetchRecipeForPage(slugOrId: string): Promise<RecipeLookupResult> {
  const clientEnv = getClientEnv();
  if (clientEnv.NEXT_PUBLIC_API_MODE === "mock") {
    const found = MOCK_RECIPES.find(
      (r) => r.slug === slugOrId || r.id === slugOrId || r.short_id === slugOrId,
    );
    if (!found) return { kind: "not_found" };
    if (found.status === "removed") return { kind: "removed" };
    if (found.visibility === "private") return { kind: "private" };
    return { kind: "ok", recipe: found };
  }

  try {
    const { API_PROXY_TARGET } = getServerEnv();
    const res = await fetch(
      `${API_PROXY_TARGET.replace(/\/+$/, "")}/v1/recipes/${encodeURIComponent(slugOrId)}`,
      {
        next: {
          revalidate: 300,
          tags: [`recipe:${slugOrId}`],
        },
      },
    );
    if (res.status === 403) return { kind: "private" };
    if (res.status === 410) return { kind: "removed" };
    if (res.status === 404) return { kind: "not_found" };
    if (!res.ok) return { kind: "not_found" };
    const recipe = (await res.json()) as MockRecipeDetail;
    if (recipe.status === "removed") return { kind: "removed" };
    return { kind: "ok", recipe };
  } catch {
    return { kind: "not_found" };
  }
}
