import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Creator Onboarding · " + BRAND_NAME,
  robots: { index: false, follow: false }
};

export default function Page() {
  return <RoutePlaceholder title="Creator Onboarding" route="/studio/onboard" access="creator" />;
}
