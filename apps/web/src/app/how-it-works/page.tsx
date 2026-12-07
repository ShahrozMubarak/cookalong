import type { Metadata } from "next";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.howItWorksTitle} · ${BRAND_NAME}`,
};

export default function HowItWorksPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.howItWorksTitle}
      lead={copy.staticPages.howItWorksLead}
      sections={[
        {
          heading: "1. Listen step by step",
          body: "Each recipe step plays in the creator's own voice while photos switch automatically at the marked moments.",
        },
        {
          heading: "2. Built-in timers and scaling",
          body: "Start step timers, translate regional measurements, and scale ingredient quantities before you cook.",
        },
        {
          heading: "3. Save for offline kitchens",
          body: "Download recipes ahead of time so step audio and photos continue playing without Wi-Fi.",
        },
      ]}
      ctaHref={ROUTES.explore}
      ctaLabel={copy.nav.explore}
    />
  );
}
