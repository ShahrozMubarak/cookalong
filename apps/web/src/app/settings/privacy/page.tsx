import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { SettingsPrivacyClient } from "@/features/library/SettingsPrivacyClient";

export const metadata: Metadata = {
  title: `Privacy Settings · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SettingsPrivacyPage() {
  return (
    <AuthGuard>
      <SettingsPrivacyClient />
    </AuthGuard>
  );
}
