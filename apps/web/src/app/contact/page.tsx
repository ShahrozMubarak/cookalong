import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { StaticDocPage } from "@/components/StaticDocPage";

export const metadata: Metadata = {
  title: `${copy.staticPages.contactTitle} · ${BRAND_NAME}`,
};

export default function ContactPage() {
  return (
    <StaticDocPage
      title={copy.staticPages.contactTitle}
      lead={copy.staticPages.contactLead}
      sections={[
        {
          heading: "Support & moderation",
          body: "Use recipe reporting tools for safety concerns or Studio settings for creator account help.",
        },
      ]}
    />
  );
}
