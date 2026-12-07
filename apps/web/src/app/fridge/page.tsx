import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { FridgeClient } from "@/features/search/FridgeClient";

export const metadata: Metadata = {
  title: `Fridge Search · ${BRAND_NAME}`,
  description: "Match recipes against the ingredients already in your kitchen.",
};

export default function FridgePage() {
  return <FridgeClient />;
}
