import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ShoppingListDetailClient } from "@/features/library/ShoppingListDetailClient";

export const metadata: Metadata = {
  title: `Shopping List · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function ListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGuard>
      <ShoppingListDetailClient id={id} />
    </AuthGuard>
  );
}
