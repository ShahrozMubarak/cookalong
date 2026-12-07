import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "How It Works · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="How It Works" route="/how-it-works" access="public" />;
}
