import type { Metadata } from "next";
import { Suspense } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { Skeleton } from "@cookalong/ui";
import { SearchClient } from "@/features/search/SearchClient";

export const metadata: Metadata = {
  title: `Search · ${BRAND_NAME}`,
  description: "Search recipes by ingredient, cuisine, diet, time, and allergen exclusions.",
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-6">
          <Skeleton className="h-48 w-full" />
        </div>
      }
    >
      <SearchClient />
    </Suspense>
  );
}
