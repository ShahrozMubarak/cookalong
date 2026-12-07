import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Community Guidelines · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Community Guidelines" route="/guidelines" access="public" />;
}
