import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { DawatRunClient } from "@/features/dawat/DawatRunClient";

export const metadata: Metadata = {
  title: `${copy.dawat.runModeTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function DawatRunPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return (
    <AuthGuard>
      <DawatRunClient planId={planId} />
    </AuthGuard>
  );
}
