import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Recipe · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Recipe" route="/r/[slug]" access="public" />;
}
