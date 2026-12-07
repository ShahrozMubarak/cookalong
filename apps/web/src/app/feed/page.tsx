import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";
import { FeedClient } from "@/features/discovery/FeedClient";

export const metadata: Metadata = {
  title: `Personal Feed · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ empty?: string }>;
}) {
  const { empty } = await searchParams;
  return (
    <AuthGuard>
      <div className="mx-auto max-w-4xl px-6 pt-4">
        <UnverifiedGate actionLabel="publish & comment" />
      </div>
      <FeedClient emptyMode={empty === "1"} />
    </AuthGuard>
  );
}
