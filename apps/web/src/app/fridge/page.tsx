import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";

export const metadata: Metadata = {
  title: "Fridge Search · " + BRAND_NAME
};

export default function Page() {
  return <RoutePlaceholder title="Fridge Search" route="/fridge" access="public" />;
}
