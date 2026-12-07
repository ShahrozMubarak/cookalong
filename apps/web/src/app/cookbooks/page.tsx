import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { CookbooksListClient } from "@/features/social/CookbooksListClient";

export const metadata: Metadata = {
  title: `My Cookbooks · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function CookbooksPage() {
  return (
    <AuthGuard>
      <CookbooksListClient />
    </AuthGuard>
  );
}
