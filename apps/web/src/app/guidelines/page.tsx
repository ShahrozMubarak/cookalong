import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.guidelinesTitle} · ${BRAND_NAME}`,
};

export default function GuidelinesPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.guidelinesTitle}
      lead={copy.staticPages.guidelinesLead}
      sections={[
        {
          heading: "Food safety and allergens",
          body: "Declare known allergens accurately and include safe cooking temperature guidance where needed.",
        },
        {
          heading: "Clear AI disclosure",
          body: "Any AI-generated step imagery must remain clearly labeled and approved by the creator prior to publishing.",
        },
      ]}
    />
  );
}
