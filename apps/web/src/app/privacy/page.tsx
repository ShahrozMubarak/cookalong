import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Privacy Policy · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Privacy Policy" route="/privacy" access="public" />;
}
