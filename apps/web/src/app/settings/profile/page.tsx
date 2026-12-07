import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { SettingsProfileClient } from "@/features/library/SettingsProfileClient";

export const metadata: Metadata = {
  title: `Profile Settings · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SettingsProfilePage() {
  return (
    <AuthGuard>
      <SettingsProfileClient />
    </AuthGuard>
  );
}
