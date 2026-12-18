import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: `Sign in · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center p-6 text-sm font-semibold">
          {copy.common.loading}
        </div>
      }
    >
      <LoginForm mode="login" />
    </Suspense>
  );
}
