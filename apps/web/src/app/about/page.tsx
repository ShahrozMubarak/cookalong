import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.aboutTitle} · ${BRAND_NAME}`,
};

export default function AboutPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.aboutTitle}
      lead={copy.staticPages.aboutLead}
      sections={[
        {
          heading: "Audio-first cooking",
          body: `${BRAND_NAME} captures creators explaining texture, aroma, and timing cues so cooks do not have to scrub through long video timelines.`,
        },
        {
          heading: "Accessible by default",
          body: "Every published recipe supports transcripts, keyboard shortcuts, and screen-reader announcements.",
        },
      ]}
    />
  );
}
