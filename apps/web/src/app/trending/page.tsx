import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Trending · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Trending" route="/trending" access="public" />;
}
