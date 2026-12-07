"use client";

import { copy } from "@cookalong/config";
import { Button, useToast } from "@cookalong/ui";
import { useUiStore } from "@/stores/uiStore";

export function SettingsAccessibilityClient() {
  const { notify } = useToast();
  const textSize = useUiStore((s) => s.textSize);
  const setTextSize = useUiStore((s) => s.setTextSize);
  const reducedMotionOverride = useUiStore((s) => s.reducedMotionOverride);
  const setReducedMotionOverride = useUiStore((s) => s.setReducedMotionOverride);
  const alwaysShowTranscript = useUiStore((s) => s.alwaysShowTranscript);
  const setAlwaysShowTranscript = useUiStore((s) => s.setAlwaysShowTranscript);
  const hapticsEnabled = useUiStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useUiStore((s) => s.setHapticsEnabled);
  const chimeVolume = useUiStore((s) => s.chimeVolume);
  const setChimeVolume = useUiStore((s) => s.setChimeVolume);

  const handleSizeChange = (next: "normal" | "large" | "xl") => {
    setTextSize(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.textSize = next;
    }
  };

  const handleReducedMotionChange = (next: boolean) => {
    setReducedMotionOverride(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.reducedMotion = String(next);
    }
  };

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6 text-sm">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.settings.accessibilityTitle}</h1>
      </header>

      <section className="space-y-4 border border-[var(--ui-border)] p-4">
        <div className="space-y-2">
          <div className="font-medium">{copy.settings.textSizeLabel}</div>
          <div className="flex gap-2" role="group" aria-label={copy.settings.textSizeLabel}>
            {(["normal", "large", "xl"] as const).map((sz) => (
              <Button
                key={sz}
                type="button"
                variant={textSize === sz ? "primary" : "secondary"}
                aria-pressed={textSize === sz}
                onClick={() => handleSizeChange(sz)}
              >
                {sz.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.reducedMotionLabel}</span>
          <input
            type="checkbox"
            checked={Boolean(reducedMotionOverride)}
            onChange={(e) => handleReducedMotionChange(e.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.transcriptLabel}</span>
          <input
            type="checkbox"
            checked={alwaysShowTranscript}
            onChange={(e) => setAlwaysShowTranscript(e.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.hapticsLabel}</span>
          <input
            type="checkbox"
            checked={hapticsEnabled}
            onChange={(e) => setHapticsEnabled(e.target.checked)}
          />
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{`${copy.settings.chimeVolumeLabel}: ${Math.round(chimeVolume * 100)}%`}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={chimeVolume}
            onChange={(e) => setChimeVolume(Number(e.target.value))}
            className="w-full"
          />
        </label>

        <Button
          type="button"
          onClick={() => notify({ title: copy.settings.accessibilitySaved, tone: "success" })}
        >
          {copy.settings.saveAccessibility}
        </Button>
      </section>
    </main>
  );
}
