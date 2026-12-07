import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { HistoryClient } from "@/features/library/HistoryClient";

export const metadata: Metadata = {
  title: `Cooking History · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  return (
    <AuthGuard>
      <HistoryClient />
    </AuthGuard>
  );
}
