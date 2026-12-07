import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { DawatPlannerClient } from "@/features/dawat/DawatPlannerClient";

export const metadata: Metadata = {
  title: `${copy.dawat.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function DawatPage() {
  return (
    <AuthGuard>
      <DawatPlannerClient />
    </AuthGuard>
  );
}
