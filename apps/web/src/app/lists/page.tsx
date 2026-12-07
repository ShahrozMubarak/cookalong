import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ShoppingListsClient } from "@/features/library/ShoppingListsClient";

export const metadata: Metadata = {
  title: `Shopping Lists · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function ListsPage() {
  return (
    <AuthGuard>
      <ShoppingListsClient />
    </AuthGuard>
  );
}
