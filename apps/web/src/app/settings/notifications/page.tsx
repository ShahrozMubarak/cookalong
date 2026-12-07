import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { NotificationSettingsClient } from "@/features/notifications/NotificationSettingsClient";

export const metadata: Metadata = {
  title: `Notification Settings · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function NotificationSettingsPage() {
  return (
    <AuthGuard>
      <NotificationSettingsClient />
    </AuthGuard>
  );
}
