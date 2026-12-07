import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { GoogleCallbackView } from "@/features/auth/components/GoogleCallbackView";

export const metadata: Metadata = {
  title: `Google Sign-In · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">{copy.common.loading}</div>}>
      <GoogleCallbackView />
    </Suspense>
  );
}
