import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { ExploreClient } from "@/features/discovery/ExploreClient";

export const metadata: Metadata = {
  title: `Explore · ${BRAND_NAME}`,
  description: "Browse cuisines, dietary filters, and featured voice-guided recipes.",
};

export default function ExplorePage() {
  return <ExploreClient />;
}
