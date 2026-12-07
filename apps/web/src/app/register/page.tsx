import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export const metadata: Metadata = {
  title: `Create Account · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return <RegisterForm />;
}
