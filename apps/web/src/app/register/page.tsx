import { Suspense } from "react";
import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export const metadata: Metadata = {
  title: `Get started · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center p-6 text-sm font-semibold">
          {copy.common.loading}
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
