import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Profile · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Profile" route="/u/[handle]" access="public" />;
}
