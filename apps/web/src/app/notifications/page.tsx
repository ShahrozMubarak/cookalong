import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { NotificationsClient } from "@/features/notifications/NotificationsClient";

export const metadata: Metadata = {
  title: `Notifications · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationsClient />
    </AuthGuard>
  );
}
