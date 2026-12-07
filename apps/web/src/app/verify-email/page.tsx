import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { VerifyEmailView } from "@/features/auth/components/VerifyEmailView";

export const metadata: Metadata = {
  title: `Verify Email · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">{copy.common.loading}</div>}>
      <VerifyEmailView />
    </Suspense>
  );
}
