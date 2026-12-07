import { notFound } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { DevAudioHarness } from "./DevAudioHarness";

export default function DevAudioPage() {
  const env = getClientEnv();
  if (process.env.NODE_ENV === "production" && env.NEXT_PUBLIC_API_MODE !== "mock") {
    notFound();
  }
  return <DevAudioHarness />;
}
