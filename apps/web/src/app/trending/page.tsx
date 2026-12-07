import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { TrendingClient } from "@/features/discovery/TrendingClient";

export const metadata: Metadata = {
  title: `Trending · ${BRAND_NAME}`,
  description: "Most cooked and highest rated recipes across time windows.",
};

export default function TrendingPage() {
  return <TrendingClient />;
}
