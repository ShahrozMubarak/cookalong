import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { PublicCookbookClient } from "@/features/social/PublicCookbookClient";

export const metadata: Metadata = {
  title: `Cookbook · ${BRAND_NAME}`,
};

export default async function PublicCookbookPage({
  params,
}: {
  params: Promise<{ cookbookId: string }>;
}) {
  const { cookbookId } = await params;
  return <PublicCookbookClient cookbookId={cookbookId} />;
}
