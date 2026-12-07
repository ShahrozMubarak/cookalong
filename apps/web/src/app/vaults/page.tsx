import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { VaultsListClient } from "@/features/vaults/VaultsListClient";

export const metadata: Metadata = {
  title: `${copy.vaults.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function VaultsPage() {
  return (
    <AuthGuard>
      <VaultsListClient />
    </AuthGuard>
  );
}
