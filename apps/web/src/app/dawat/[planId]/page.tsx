import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { DawatPlanDetailClient } from "@/features/dawat/DawatPlanDetailClient";

export const metadata: Metadata = {
  title: `${copy.dawat.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function DawatPlanDetailPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return (
    <AuthGuard>
      <DawatPlanDetailClient planId={planId} />
    </AuthGuard>
  );
}
