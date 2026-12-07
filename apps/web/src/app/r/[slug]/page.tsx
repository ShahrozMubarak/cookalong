import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { RecipePageClient } from "@/features/recipe/components/RecipePageClient";
import { buildRecipeJsonLd, serializeJsonLd } from "@/features/recipe/json-ld";
import { fetchRecipeForPage } from "@/features/recipe/server";
import { getClientEnv } from "@/lib/env";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await fetchRecipeForPage(slug);
  const origin = getClientEnv().NEXT_PUBLIC_APP_ORIGIN.replace(/\/+$/, "");

  if (result.kind !== "ok") {
    return {
      title: `${copy.recipe.removedTitle} · ${BRAND_NAME}`,
      robots: { index: false, follow: false },
    };
  }

  const { recipe } = result;
  const isIndexable = recipe.visibility === "public" && recipe.status === "published";
  const canonicalUrl = `${origin}/r/${recipe.slug}`;

  return {
    title: `${recipe.title} · ${BRAND_NAME}`,
    description: recipe.summary,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: recipe.title,
      description: recipe.summary,
      url: canonicalUrl,
      type: "article",
    },
    robots: isIndexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function RecipePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await fetchRecipeForPage(slug);

  if (result.kind === "private") {
    return (
      <main className="mx-auto max-w-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold">{copy.recipe.privateTitle}</h1>
        <p className="text-sm text-[var(--ui-muted)]">{copy.recipe.privateBody}</p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${slug}`)}`}
            className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-4 text-sm font-medium"
          >
            {copy.nav.login}
          </Link>
          <Link href={ROUTES.explore} className="ui-touch-target inline-flex items-center text-sm underline">
            {copy.nav.explore}
          </Link>
        </div>
      </main>
    );
  }

  if (result.kind !== "ok") {
    return (
      <main className="mx-auto max-w-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold">{copy.recipe.removedTitle}</h1>
        <p className="text-sm text-[var(--ui-muted)]">{copy.recipe.removedBody}</p>
        <Link href={ROUTES.explore} className="ui-touch-target inline-flex items-center text-sm underline">
          {copy.nav.explore}
        </Link>
      </main>
    );
  }

  const origin = getClientEnv().NEXT_PUBLIC_APP_ORIGIN.replace(/\/+$/, "");
  const jsonLd = buildRecipeJsonLd(result.recipe, `${origin}/r/${result.recipe.slug}`);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <RecipePageClient initialRecipe={result.recipe} />
    </>
  );
}
