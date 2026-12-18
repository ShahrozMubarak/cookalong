"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Check, Image as ImageIcon, Minus, Plus, Save, Sparkles } from "lucide-react";
import { copy } from "@cookalong/config";
import { Button, Input, useToast } from "@cookalong/ui";
import { COOKING_STEP_IMAGES, getStepImageUrl } from "@/lib/recipeMedia";
import type { BuilderStepMedia } from "../builder/types";

export function WaveformMarkerEditor({
  peaks,
  durationMs,
  mediaItems,
  onUpdated,
}: {
  peaks: number[];
  durationMs: number;
  mediaItems: BuilderStepMedia[];
  onUpdated: () => void;
}) {
  const { notify } = useToast();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [timings, setTimings] = useState<Record<string, number>>(() =>
    Object.fromEntries(mediaItems.map((m) => [m.id, m.show_at_ms])),
  );
  const [altTexts, setAltTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(mediaItems.map((m) => [m.id, m.alt_text])),
  );
  const [selectedStages, setSelectedStages] = useState<Record<string, string>>({});

  const safeDuration = Math.max(1000, durationMs);
  const bars = peaks.length > 0 ? peaks : Array.from({ length: 24 }, () => 0.4);

  const patchMutation = useMutation({
    mutationFn: async (item: BuilderStepMedia) => {
      const showAtMs = timings[item.id] ?? item.show_at_ms;
      const altText = altTexts[item.id] ?? item.alt_text;
      const res = await fetch(`/api/v1/step-media/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          alt_text: altText,
          show_at_ms: showAtMs,
        }),
      });
      if (!res.ok) throw new Error("Failed to save marker timing.");
    },
    onSuccess: () => {
      notify({ title: "Marker timing saved", tone: "success" });
      onUpdated();
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const nudgeTiming = (id: string, deltaMs: number) => {
    setTimings((cur) => {
      const next = Math.max(0, Math.min(safeDuration, (cur[id] ?? 0) + deltaMs));
      return { ...cur, [id]: next };
    });
  };

  const updateTimingFromPointer = (id: string, clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nextMs = Math.round((ratio * safeDuration) / 100) * 100;
    setTimings((cur) => ({ ...cur, [id]: nextMs }));
  };

  const resolveItemThumb = (item: BuilderStepMedia, idx: number) => {
    if (selectedStages[item.id]) return selectedStages[item.id]!;
    const variant = item.media?.variants?.[0];
    const variantUrl =
      variant && typeof variant === "object" && typeof variant.url === "string"
        ? variant.url
        : null;
    return getStepImageUrl(idx, altTexts[item.id] ?? item.alt_text, variantUrl);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[color:var(--text)]">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
          <span>{copy.uploads.waveformHeading}</span>
        </div>
        <span className="rounded-full bg-[var(--cream,#F3E7D3)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[color:var(--text)]">
          {`${(safeDuration / 1000).toFixed(1)}s clip`}
        </span>
      </div>

      {/* Waveform timeline with visual marker pins */}
      <div
        ref={trackRef}
        className="relative rounded-2xl border border-[var(--border)]/70 bg-[var(--surface-2)] p-3.5"
      >
        <svg
          role="img"
          aria-label="Audio waveform bars"
          viewBox={`0 0 ${bars.length * 10} 60`}
          className="h-14 w-full text-[var(--accent,#F2705C)]"
          preserveAspectRatio="none"
        >
          {bars.map((amp, i) => {
            const h = Math.max(6, Math.round(amp * 52));
            return (
              <rect
                key={i}
                x={i * 10 + 2}
                y={Math.round((60 - h) / 2)}
                width={6}
                height={h}
                rx={3}
                fill="currentColor"
                opacity={i % 3 === 0 ? 0.92 : 0.62}
              />
            );
          })}
        </svg>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {mediaItems.map((item, idx) => {
            const ms = timings[item.id] ?? item.show_at_ms;
            const pct = Math.max(0, Math.min(82, (ms / safeDuration) * 100));
            const thumbSrc = resolveItemThumb(item, idx);
            return (
              <button
                key={item.id}
                type="button"
                role="slider"
                aria-label={`Photo marker ${idx + 1}`}
                aria-valuemin={0}
                aria-valuemax={safeDuration}
                aria-valuenow={ms}
                aria-valuetext={`${(ms / 1000).toFixed(1)}s`}
                onPointerDown={(e) => {
                  if (typeof e.currentTarget.setPointerCapture === "function") {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore in synthetic pointer events
                    }
                  }
                }}
                onPointerMove={(e) => {
                  if (e.buttons === 1) {
                    updateTimingFromPointer(item.id, e.clientX);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    nudgeTiming(item.id, 500);
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    nudgeTiming(item.id, -500);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    setTimings((c) => ({ ...c, [item.id]: 0 }));
                  } else if (e.key === "End") {
                    e.preventDefault();
                    setTimings((c) => ({ ...c, [item.id]: safeDuration }));
                  }
                }}
                style={{ left: `${pct}%` }}
                className="relative inline-flex min-h-[38px] cursor-grab items-center gap-2 rounded-full border border-[var(--accent,#F2705C)]/40 bg-[var(--ink)] py-1 pl-1.5 pr-3 text-xs font-bold tabular-nums text-[color:var(--text-inverse)] shadow-sm active:cursor-grabbing"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbSrc}
                  alt=""
                  className="h-6 w-10 rounded-full object-cover border border-white/25"
                />
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent,#F2705C)]" />
                <span>{`#${idx + 1} ${(ms / 1000).toFixed(1)}s`}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Photo Strip when no custom markers exist yet */}
      {mediaItems.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--cream,#F3E7D3)]/35 p-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[color:var(--text)]">
            <ImageIcon aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
            <span>Cooking stage visuals synced to this audio track</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {COOKING_STEP_IMAGES.map((stage) => (
              <div
                key={stage.id}
                className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="aspect-video w-full overflow-hidden bg-[var(--cream)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stage.src} alt={stage.caption} className="h-full w-full object-cover" />
                </div>
                <div className="px-2 py-1 text-[11px] font-bold text-[color:var(--text)]">
                  {stage.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Per-marker visual controls & one-click stage picker */}
      {mediaItems.map((item, idx) => {
        const ms = timings[item.id] ?? item.show_at_ms;
        const thumbSrc = resolveItemThumb(item, idx);
        return (
          <div
            key={item.id}
            className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-3"
          >
            <div className="flex flex-wrap items-end gap-3">
              {/* Visual 16:9 thumbnail beside marker controls */}
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--cream)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbSrc}
                  alt={altTexts[item.id] || `Step marker #${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {`${(ms / 1000).toFixed(1)}s`}
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-mono font-bold text-[color:var(--text)]">
                  {`Photo #${idx + 1} at ${(ms / 1000).toFixed(1)}s`}
                </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => nudgeTiming(item.id, -500)}
                    className="!min-h-[36px] !px-2.5 !py-1 text-xs"
                  >
                    <Minus aria-hidden="true" className="h-3 w-3" />
                    <span>-0.5s</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => nudgeTiming(item.id, 500)}
                    className="!min-h-[36px] !px-2.5 !py-1 text-xs"
                  >
                    <Plus aria-hidden="true" className="h-3 w-3" />
                    <span>+0.5s</span>
                  </Button>
                </div>
              </div>

              <div className="min-w-[180px] flex-1">
                <Input
                  label={`${copy.uploads.altTextLabel} #${idx + 1}`}
                  value={altTexts[item.id] ?? item.alt_text}
                  onChange={(e) =>
                    setAltTexts((c) => ({ ...c, [item.id]: e.target.value }))
                  }
                />
              </div>

              <Button
                type="button"
                variant="accent"
                disabled={patchMutation.isPending}
                onClick={() => patchMutation.mutate(item)}
                className="!min-h-[40px] !px-4 !py-1.5 text-xs"
              >
                <Save aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{copy.uploads.saveMarker}</span>
              </Button>
            </div>

            {/* One-click Visual Stage Photo Picker strip */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-[var(--ink-muted,#524E48)]">
                Quick stage visual:
              </span>
              {COOKING_STEP_IMAGES.map((stage) => {
                const isSelected = thumbSrc === stage.src;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      setSelectedStages((c) => ({ ...c, [item.id]: stage.src }));
                      setAltTexts((c) => ({
                        ...c,
                        [item.id]: c[item.id]?.trim() ? c[item.id]! : stage.caption,
                      }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border p-1 pr-2.5 text-[11px] font-bold transition-colors ${
                      isSelected
                        ? "border-[var(--accent,#F2705C)] bg-[var(--blush,#F6D2C9)]/65 text-[var(--blush-text,#7C2D22)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:bg-[var(--cream,#F3E7D3)]"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={stage.src}
                      alt=""
                      className="h-5 w-8 rounded-full object-cover"
                    />
                    <span>{stage.label}</span>
                    {isSelected ? <Check aria-hidden="true" className="h-3 w-3" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
