import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";

export const metadata: Metadata = {
  title: `Personal Feed · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function FeedPage() {
  return (
    <AuthGuard>
      <div className="mx-auto max-w-4xl px-6 pt-4">
        <UnverifiedGate actionLabel="publish & comment" />
      </div>
      <RoutePlaceholder title="Personal Feed" route="/feed" access="authed" />
    </AuthGuard>
  );
}
