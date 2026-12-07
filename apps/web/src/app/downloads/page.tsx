import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { DownloadsClient } from "@/features/offline/DownloadsClient";

export const metadata: Metadata = {
  title: `${copy.offline.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function DownloadsPage({
  searchParams,
}: {
  searchParams: Promise<{ iosHint?: string }>;
}) {
  const { iosHint } = await searchParams;
  return <DownloadsClient initialIosHint={iosHint === "1"} />;
}
