import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { CookbookDetailClient } from "@/features/social/CookbookDetailClient";

export const metadata: Metadata = {
  title: `Cookbook · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function CookbookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGuard>
      <CookbookDetailClient id={id} />
    </AuthGuard>
  );
}
