import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: `Log In · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">{copy.common.loading}</div>}>
      <LoginForm />
    </Suspense>
  );
}
