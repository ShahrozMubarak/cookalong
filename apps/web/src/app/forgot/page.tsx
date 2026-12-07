import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: `Forgot Password · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function ForgotPage() {
  return <ForgotPasswordForm />;
}
