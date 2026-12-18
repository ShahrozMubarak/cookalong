import { useQuery } from "@tanstack/react-query";
import { feedKeys } from "@/lib/query-keys";

interface ExploreCategoryItem {
  slug: string;
  name: string;
  recipe_count: number;
}

interface ExploreCategoriesResponse {
  cuisines: ExploreCategoryItem[];
  diets: ExploreCategoryItem[];
  tags: ExploreCategoryItem[];
}

export function useCategories() {
  return useQuery({
    queryKey: feedKeys.explore(),
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/v1/explore/categories", { credentials: "include", signal });
      if (!res.ok) throw new Error("Failed to load explore categories.");
      const result = (await res.json()) as ExploreCategoriesResponse;
      for (const list of [result?.cuisines, result?.diets, result?.tags]) {
        if (!Array.isArray(list) || list.some(item => !item?.slug || typeof item.name !== "string")) {
          throw new Error("Invalid category list");
        }
      }
      return result;
    },
  });
}
