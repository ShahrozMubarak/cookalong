import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Public Cookbook · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Public Cookbook" route="/c/[cookbookId]" access="public" />;
}
