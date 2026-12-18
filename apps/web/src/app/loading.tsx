import { GlowBowlLoader } from "@/components/GlowBowlLoader";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[var(--canvas)]">
      <GlowBowlLoader size={72} state="loading" />
    </div>
  );
}
