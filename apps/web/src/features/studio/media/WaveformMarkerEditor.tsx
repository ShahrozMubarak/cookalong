"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { Button, Input, useToast } from "@cookalong/ui";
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

  return (
    <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--text)]">
        {copy.uploads.waveformHeading}
      </div>

      <div ref={trackRef} className="relative rounded-[var(--radius-control)] bg-[var(--surface-2)] p-3">
        <svg
          role="img"
          aria-label="Audio waveform bars"
          viewBox={`0 0 ${bars.length * 10} 60`}
          className="h-14 w-full"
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
                opacity={0.78}
              />
            );
          })}
        </svg>

        {mediaItems.map((item, idx) => {
          const ms = timings[item.id] ?? item.show_at_ms;
          const pct = Math.max(0, Math.min(92, (ms / safeDuration) * 100));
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
              className="mt-2 inline-flex min-h-[36px] cursor-grab items-center gap-1.5 rounded-[var(--radius-pill)] bg-[var(--ink)] px-3 py-1 text-xs font-bold tabular-nums text-[color:var(--text-inverse)] active:cursor-grabbing relative"
            >
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              {`#${idx + 1} ${(ms / 1000).toFixed(1)}s`}
            </button>
          );
        })}
      </div>

      {mediaItems.map((item, idx) => {
        const ms = timings[item.id] ?? item.show_at_ms;
        return (
          <div key={item.id} className="flex flex-wrap items-end gap-2 border-t border-[var(--ui-border)] pt-2">
            <div className="text-xs font-mono">{`Photo #${idx + 1} at ${(ms / 1000).toFixed(1)}s`}</div>
            <div className="flex gap-1">
              <Button type="button" variant="secondary" onClick={() => nudgeTiming(item.id, -500)}>
                -0.5s
              </Button>
              <Button type="button" variant="secondary" onClick={() => nudgeTiming(item.id, 500)}>
                +0.5s
              </Button>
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
              variant="secondary"
              disabled={patchMutation.isPending}
              onClick={() => patchMutation.mutate(item)}
            >
              {copy.uploads.saveMarker}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
