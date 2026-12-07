import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ModItemDetailClient } from "@/features/ops/ModItemDetailClient";

export const metadata: Metadata = {
  title: `${copy.moderation.itemTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function ModItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGuard allowedRoles={["moderator", "admin"]}>
      <ModItemDetailClient itemId={id} />
    </AuthGuard>
  );
}
