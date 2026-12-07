import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: `Reset Password · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function ResetPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">{copy.common.loading}</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
