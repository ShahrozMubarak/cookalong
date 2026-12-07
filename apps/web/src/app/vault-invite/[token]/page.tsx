import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { VaultInviteAcceptClient } from "@/features/vaults/VaultInviteAcceptClient";

export const metadata: Metadata = {
  title: `${copy.vaults.inviteAcceptTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function VaultInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <AuthGuard>
      <VaultInviteAcceptClient token={token} />
    </AuthGuard>
  );
}
