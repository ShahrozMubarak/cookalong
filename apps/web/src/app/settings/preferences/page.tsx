import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { SettingsPreferencesClient } from "@/features/library/SettingsPreferencesClient";

export const metadata: Metadata = {
  title: `Preferences · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SettingsPreferencesPage() {
  return (
    <AuthGuard>
      <SettingsPreferencesClient />
    </AuthGuard>
  );
}
