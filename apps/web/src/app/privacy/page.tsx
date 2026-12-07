import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.privacyTitle} · ${BRAND_NAME}`,
};

export default function PrivacyPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.privacyTitle}
      lead={copy.staticPages.privacyLead}
      sections={[
        {
          heading: "Telemetry & consent",
          body: "Playback and cooking telemetry events queue locally without personal text and stop immediately if you withdraw consent.",
        },
      ]}
    />
  );
}
