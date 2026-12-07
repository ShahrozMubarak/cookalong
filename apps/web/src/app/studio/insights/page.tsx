import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Studio Insights · " + BRAND_NAME,
  robots: { index: false, follow: false }
};

export default function Page() {
  return <RoutePlaceholder title="Studio Insights" route="/studio/insights" access="creator" />;
}
