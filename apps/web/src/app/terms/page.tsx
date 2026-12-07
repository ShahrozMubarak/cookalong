import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Terms of Service · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Terms of Service" route="/terms" access="public" />;
}
