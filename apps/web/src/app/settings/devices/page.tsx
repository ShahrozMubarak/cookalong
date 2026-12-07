import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { DevicesSettingsView } from "@/features/auth/components/DevicesSettingsView";

export const metadata: Metadata = {
  title: `Active Devices & Sessions · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function DevicesSettingsPage() {
  return (
    <AuthGuard>
      <DevicesSettingsView />
    </AuthGuard>
  );
}
