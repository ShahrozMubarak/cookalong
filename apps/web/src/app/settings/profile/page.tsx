import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Profile Settings · " + BRAND_NAME,
  robots: { index: false, follow: false }
};

export default function Page() {
  return <RoutePlaceholder title="Profile Settings" route="/settings/profile" access="authed" />;
}
