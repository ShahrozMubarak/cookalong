import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { SavedClient } from "@/features/library/SavedClient";

export const metadata: Metadata = {
  title: `Saved Recipes · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return (
    <AuthGuard>
      <SavedClient />
    </AuthGuard>
  );
}
