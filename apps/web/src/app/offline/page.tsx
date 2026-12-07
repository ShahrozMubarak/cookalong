import type { Metadata } from "next";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.offlineTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <StaticDocPage
      title={copy.staticPages.offlineTitle}
      lead={copy.staticPages.offlineLead}
      sections={[
        {
          heading: "Offline recipes available",
          body: "Previously downloaded recipe packs remain playable even without an active network connection.",
        },
      ]}
      ctaHref={ROUTES.downloads}
      ctaLabel={copy.shell.offlineBannerLink}
    />
  );
}
