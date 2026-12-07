import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@cookalong/config";
import { fetchRecipeForPage } from "@/features/recipe/server";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await fetchRecipeForPage(slug);
  const isPublic = result.kind === "ok";

  const title = isPublic ? result.recipe.title : BRAND_NAME;
  const subtitle = isPublic
    ? `${result.recipe.creator.display_name} · ${result.recipe.total_min} min · ${result.recipe.difficulty}`
    : "Audio-guided step-by-step cooking";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          backgroundColor: "#ffffff",
          color: "#111827",
          border: "8px solid #111827",
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 600 }}>{BRAND_NAME}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: 28, color: "#4b5563" }}>{subtitle}</div>
        </div>
        <div style={{ fontSize: 22, color: "#6b7280" }}>Cook hands-free with creator voice</div>
      </div>
    ),
    { ...size },
  );
}
