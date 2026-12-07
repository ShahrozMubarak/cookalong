import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.termsTitle} · ${BRAND_NAME}`,
};

export default function TermsPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.termsTitle}
      lead={copy.staticPages.termsLead}
      sections={[
        {
          heading: "Account responsibilities",
          body: "Creators remain responsible for uploaded audio, photography, and recipe instructions published under their handle.",
        },
      ]}
    />
  );
}
