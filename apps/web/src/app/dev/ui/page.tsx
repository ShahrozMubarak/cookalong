import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BRAND_NAME, copy } from "@cookalong/config";
import { getClientEnv } from "@/lib/env";
import { UiGalleryClient } from "@/features/dev/UiGalleryClient";

export const metadata: Metadata = {
  title: `${copy.uiGallery.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function DevUiPage() {
  const env = getClientEnv();
  if (process.env.NODE_ENV === "production" && env.NEXT_PUBLIC_API_MODE !== "mock") {
    notFound();
  }
  return <UiGalleryClient />;
}
