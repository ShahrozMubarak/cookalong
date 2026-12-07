import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { SettingsAccessibilityClient } from "@/features/library/SettingsAccessibilityClient";

export const metadata: Metadata = {
  title: `Accessibility Settings · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SettingsAccessibilityPage() {
  return (
    <AuthGuard>
      <SettingsAccessibilityClient />
    </AuthGuard>
  );
}
