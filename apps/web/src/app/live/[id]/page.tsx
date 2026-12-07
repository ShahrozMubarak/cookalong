import { notFound } from "next/navigation";
import { DEFAULT_FEATURE_FLAGS } from "@cookalong/config";

export default function ReservedLivePage() {
  if (!DEFAULT_FEATURE_FLAGS["live.streaming"]) {
    notFound();
  }
  return null;
}
