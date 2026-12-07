import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { VaultDetailClient } from "@/features/vaults/VaultDetailClient";

export const metadata: Metadata = {
  title: `${copy.vaults.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function VaultDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGuard>
      <VaultDetailClient vaultId={id} />
    </AuthGuard>
  );
}
