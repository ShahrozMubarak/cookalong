"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Timer,
  Upload,
  X,
} from "lucide-react";
import { copy } from "@cookalong/config";
import { EASING, SPRING, useReducedMotionPolicy } from "@/lib/motion";
import { useUiStore } from "@/stores/uiStore";
import { computeIslandPresentation, island, useIslandStore } from "./store";
import { ISLAND_DIMENSIONS, type IslandActivity, type IslandKind } from "./types";

function WaveformGlyph({ accentCenter = true, count = 3 }: { accentCenter?: boolean; count?: 3 | 5 }) {
  const heights = count === 3 ? [8, 14, 10] : [7, 13, 16, 11, 8];
  const centerIdx = Math.floor(heights.length / 2);
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-[2px]">
      {heights.map((h, idx) => (
        <span
          key={idx}
          className={`w-[2.5px] rounded-full ${
            accentCenter && idx === centerIdx ? "bg-[var(--accent)]" : "bg-[#FFFFFF]"
          }`}
          style={{ height: `${h}px` }}
        />
      ))}
    </span>
  );
}

function ProgressRing({ progress }: { progress: number }) {
  const clamped = Math.max(0, Math.min(100, progress));
  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 18 18"
      className="h-4 w-4 shrink-0 -rotate-90"
    >
      <circle
        cx="9"
        cy="9"
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2.2"
      />
      <circle
        cx="9"
        cy="9"
        r={radius}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
      />
    </svg>
  );
}

function ActivityIcon({
  kind,
  tone,
  progress,
}: {
  kind: IslandKind;
  tone?: "info" | "success" | "error";
  progress?: number;
}) {
  if (kind === "audio-playing" || kind === "voice-listening" || kind === "idle") {
    return <WaveformGlyph count={3} />;
  }
  if (kind === "timer-running" || kind === "alert") {
    return <Timer aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (kind === "progress") {
    if (progress !== undefined) {
      return <ProgressRing progress={progress} />;
    }
    return <Upload aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (kind === "notification") {
    return <Bell aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (tone === "error") {
    return <AlertCircle aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  return <CheckCircle2 aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
}

function getAnnouncementText(primary: IslandActivity | null, secondary: IslandActivity | null): string {
  if (!primary) return "";
  const parts = [primary.data.title];
  if (primary.data.remainingText) parts.push(primary.data.remainingText);
  else if (primary.data.subtitle) parts.push(primary.data.subtitle);
  if (secondary) parts.push(secondary.data.title);
  return parts.filter(Boolean).join(" — ");
}

export function Island() {
  const activities = useIslandStore((s) => s.activities);
  const queue = useIslandStore((s) => s.queue);
  const expanded = useIslandStore((s) => s.expanded);
  const hoverPaused = useIslandStore((s) => s.hoverPaused);
  const focusNonce = useIslandStore((s) => s.focusNonce);
  const hapticsEnabled = useUiStore((s) => s.hapticsEnabled);
  const reducedMotion = useReducedMotionPolicy();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [focusedViaShortcut, setFocusedViaShortcut] = useState(false);

  const presentation = useMemo(
    () =>
      computeIslandPresentation({
        activities,
        queue,
        expanded,
        hoverPaused,
        focusNonce,
      }),
    [activities, queue, expanded, hoverPaused, focusNonce],
  );

  const triggerHaptic = () => {
    if (!reducedMotion && hapticsEnabled && typeof navigator !== "undefined" && navigator.vibrate) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore unsupported vibration errors
      }
    }
  };

  // Global keyboard shortcut: `g` then `i` focuses Island; `Escape` collapses/dismisses.
  useEffect(() => {
    let lastGAt = 0;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      const tag = targetEl?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || targetEl?.isContentEditable) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "g") {
        lastGAt = Date.now();
        return;
      }

      if (key === "i" && Date.now() - lastGAt <= 800) {
        lastGAt = 0;
        const container = containerRef.current;
        if (!container) return;
        event.preventDefault();
        setFocusedViaShortcut(true);
        const focusable = container.querySelector<HTMLElement>(
          "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
        );
        (focusable ?? container).focus();
        return;
      }

      if (event.key === "Escape") {
        const currentExpanded = useIslandStore.getState().expanded;
        const insideIsland =
          event.target instanceof Node && Boolean(containerRef.current?.contains(event.target));
        if (currentExpanded !== "none" || insideIsland) {
          island.dismissCurrent();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Programmatic focus request
  useEffect(() => {
    if (focusNonce === 0) return;
    const container = containerRef.current;
    if (!container) return;
    const focusable = container.querySelector<HTMLElement>(
      "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
    );
    (focusable ?? container).focus();
  }, [focusNonce]);

  // Tap/click outside collapses expanded state
  useEffect(() => {
    if (expanded === "none") return;
    const handleOutside = (event: PointerEvent) => {
      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      island.collapse();
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [expanded]);

  const { size, primary, secondary, items, overflowCount } = presentation;
  const announcement = getAnnouncementText(primary, secondary);
  const isAlert = size === "alert";

  if (size === "hidden" || !primary) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="ui-sr-only"
        data-testid="island-live-region"
      />
    );
  }

  const dims = ISLAND_DIMENSIONS[size];
  const contentKey = `${size}-${primary.id}-${secondary?.id ?? "none"}`;

  const handleExpandFromCompact = () => {
    triggerHaptic();
    island.expand(overflowCount > 0 ? "large" : "medium");
  };

  const handleDismissOrCollapse = () => {
    triggerHaptic();
    island.dismissCurrent();
  };

  const contentTransition = reducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.12 } },
        exit: { opacity: 0, transition: { duration: 0.12 } },
      }
    : {
        initial: { opacity: 0, scale: 0.94, filter: "blur(6px)" },
        animate: {
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
          transition: { duration: 0.22, delay: 0.08, ease: EASING.out },
        },
        exit: {
          opacity: 0,
          filter: "blur(6px)",
          transition: { duration: 0.12, ease: EASING.out },
        },
      };

  const isExpandedCard = size === "medium" || size === "large" || size === "alert";

  return (
    <>
      {!isExpandedCard ? (
        <div
          role="status"
          aria-live={isAlert ? "assertive" : "polite"}
          aria-atomic="true"
          className="ui-sr-only"
          data-testid="island-live-region"
        >
          {announcement}
        </div>
      ) : null}

      <div
        ref={containerRef}
        tabIndex={-1}
        aria-label={copy.island.regionLabel}
        role="region"
        data-testid="cookalong-island"
        data-island-size={size}
        data-island-kind={primary.kind}
        onMouseEnter={() => island.setHoverPaused(true)}
        onMouseLeave={() => island.setHoverPaused(false)}
        onBlur={(e) => {
          if (focusedViaShortcut && !containerRef.current?.contains(e.relatedTarget as Node)) {
            setFocusedViaShortcut(false);
          }
        }}
        className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+8px)] z-[60] -translate-x-1/2 outline-none"
      >
        <motion.div
          role={isExpandedCard ? "status" : undefined}
          aria-live={isExpandedCard ? (isAlert ? "assertive" : "polite") : undefined}
          aria-atomic={isExpandedCard ? "true" : undefined}
          data-testid={isExpandedCard ? "island-live-region" : undefined}
          initial={false}
          animate={{
            width: dims.width,
            height: dims.height,
            borderRadius: dims.borderRadius,
          }}
          transition={reducedMotion ? { duration: 0.12 } : SPRING.island}
          drag={reducedMotion ? false : "y"}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.35, bottom: 0.08 }}
          onDragEnd={(_, info) => {
            if (info.offset.y < -28 || info.velocity.y < -300) {
              handleDismissOrCollapse();
            }
          }}
          style={{ maxWidth: "calc(100vw - 24px)" }}
          className={`relative overflow-hidden border border-[var(--island-border)] bg-[var(--island)] text-[#FFFFFF] shadow-[var(--shadow-float)] ${
            isAlert && !reducedMotion ? "island-alert-pulse" : ""
          }`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={contentKey}
              initial={contentTransition.initial}
              animate={contentTransition.animate}
              exit={contentTransition.exit}
              className="flex h-full w-full items-center justify-between px-3 text-xs font-semibold text-[#FFFFFF]"
            >
              {size === "idle" ? (
                <button
                  type="button"
                  onClick={handleExpandFromCompact}
                  aria-label={`${primary.data.title || copy.island.idleLabel} (${copy.island.expandHint})`}
                  className="flex h-full w-full items-center justify-center gap-1.5 rounded-full text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#FFFFFF] focus-visible:outline-offset-[-2px]"
                >
                  <WaveformGlyph count={3} />
                  <span className="truncate text-[11px]">{primary.data.badge ?? copy.island.idleLabel}</span>
                </button>
              ) : null}

              {size === "compact" ? (
                <div className="flex w-full items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleExpandFromCompact}
                    aria-label={`${primary.data.title} (${copy.island.expandHint})`}
                    className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#FFFFFF] focus-visible:outline-offset-2 rounded-full"
                  >
                    <ActivityIcon kind={primary.kind} tone={primary.data.tone} progress={primary.data.progress} />
                    <span className="truncate tabular-nums">
                      {primary.data.remainingText ??
                        (primary.data.progress !== undefined
                          ? `${Math.round(primary.data.progress)}%`
                          : primary.data.title)}
                    </span>
                    {primary.data.onPipToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPipToggle}
                        aria-label={
                          primary.data.pipActive
                            ? copy.island.pipCloseLabel
                            : copy.island.pipOpenLabel
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/22 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        <PictureInPicture2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {overflowCount > 0 ? (
                      <span
                        data-testid="island-overflow-badge"
                        className="shrink-0 rounded-full bg-[#FFFFFF]/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#FFFFFF]"
                      >
                        {`+${overflowCount}`}
                      </span>
                    ) : null}
                  </button>

                  {primary.kind === "audio-playing" && primary.data.onPlayToggle ? (
                    <button
                      type="button"
                      onClick={primary.data.onPlayToggle}
                      aria-label={primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF]/15 text-[#FFFFFF] hover:bg-[#FFFFFF]/25 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                    >
                      {primary.data.paused ? (
                        <Play aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {size === "split" && secondary ? (
                <div className="flex w-full items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleExpandFromCompact}
                    aria-label={`${primary.data.title} (${copy.island.expandHint})`}
                    className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full py-1 text-left text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                  >
                    <ActivityIcon kind={primary.kind} tone={primary.data.tone} progress={primary.data.progress} />
                    <span className="truncate tabular-nums">
                      {primary.data.remainingText ?? primary.data.title}
                    </span>
                  </button>

                  <span aria-hidden="true" className="h-4 w-[1px] bg-[#FFFFFF]/20 shrink-0" />

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      island.expand("large");
                    }}
                    aria-label={`${secondary.data.title} (${copy.island.expandHint})`}
                    className="flex min-w-0 max-w-[116px] items-center justify-end gap-1.5 rounded-full py-1 text-right text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                  >
                    <ActivityIcon kind={secondary.kind} tone={secondary.data.tone} progress={secondary.data.progress} />
                    <span className="truncate tabular-nums">
                      {secondary.data.remainingText ??
                        (secondary.data.progress !== undefined
                          ? `${Math.round(secondary.data.progress)}%`
                          : secondary.data.title)}
                    </span>
                  </button>
                </div>
              ) : null}

              {size === "medium" || size === "alert" ? (
                <div className="flex w-full items-center justify-between gap-2.5 px-1">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF]">
                      {primary.data.avatarText ? (
                        <span className="text-xs font-bold">{primary.data.avatarText}</span>
                      ) : (
                        <ActivityIcon kind={primary.kind} tone={primary.data.tone} progress={primary.data.progress} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-[#FFFFFF]">
                        {primary.data.title}
                      </div>
                      {primary.data.remainingText || primary.data.subtitle ? (
                        <div className="truncate text-xs font-medium tabular-nums text-[#FFFFFF]/85">
                          {primary.data.remainingText ?? primary.data.subtitle}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {primary.data.onUndo ? (
                      <button
                        type="button"
                        onClick={() => {
                          primary.data.onUndo?.();
                          island.end(primary.id);
                        }}
                        className="min-h-[32px] rounded-full bg-[#FFFFFF] px-3 text-xs font-bold text-[#000000] focus-visible:outline-2 focus-visible:outline-[#FFFFFF] focus-visible:outline-offset-2"
                      >
                        {primary.data.undoLabel ?? copy.island.undoLabel}
                      </button>
                    ) : null}

                    {primary.data.onView ? (
                      <button
                        type="button"
                        onClick={primary.data.onView}
                        className="min-h-[32px] rounded-full bg-[#FFFFFF] px-3 text-xs font-bold text-[#000000] focus-visible:outline-2 focus-visible:outline-[#FFFFFF] focus-visible:outline-offset-2"
                      >
                        {primary.data.viewLabel ?? copy.island.viewLabel}
                      </button>
                    ) : null}

                    {primary.data.onPrev ? (
                      <button
                        type="button"
                        onClick={primary.data.onPrev}
                        aria-label="Previous step"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/20 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        <SkipBack aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {primary.data.onPlayToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPlayToggle}
                        aria-label={primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF] text-[#000000] focus-visible:outline-2 focus-visible:outline-[#FFFFFF] focus-visible:outline-offset-2"
                      >
                        {primary.data.paused ? (
                          <Play aria-hidden="true" className="h-3.5 w-3.5" />
                        ) : (
                          <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}

                    {primary.data.onNext ? (
                      <button
                        type="button"
                        onClick={primary.data.onNext}
                        aria-label="Next step"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/20 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {primary.data.onPauseToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPauseToggle}
                        className="min-h-[32px] rounded-full bg-[#FFFFFF]/15 px-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#FFFFFF]/25 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        {primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                      </button>
                    ) : null}

                    {primary.data.onCancel ? (
                      <button
                        type="button"
                        onClick={primary.data.onCancel}
                        className="min-h-[32px] rounded-full bg-[#FFFFFF]/15 px-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#FFFFFF]/25 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        {copy.island.cancelLabel}
                      </button>
                    ) : null}

                    {primary.data.onPipToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPipToggle}
                        aria-label={
                          primary.data.pipActive
                            ? copy.island.pipCloseLabel
                            : copy.island.pipOpenLabel
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/22 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        <PictureInPicture2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {overflowCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => island.expand("large")}
                        aria-label={copy.island.expandHint}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/15 text-[#FFFFFF] hover:bg-[#FFFFFF]/25 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                      >
                        <ChevronDown aria-hidden="true" className="h-4 w-4" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleDismissOrCollapse}
                      aria-label={expanded !== "none" ? copy.island.collapseHint : copy.island.dismissLabel}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/22 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                    >
                      {expanded !== "none" ? (
                        <ChevronUp aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <X aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {size === "large" ? (
                <div className="flex h-full w-full flex-col justify-between px-1 py-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#FFFFFF]/15 pb-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <ActivityIcon kind={primary.kind} tone={primary.data.tone} progress={primary.data.progress} />
                      <span className="truncate text-xs font-bold uppercase tracking-wide text-[#FFFFFF]">
                        {primary.data.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (primary.data.preferredSize === "large") {
                          handleDismissOrCollapse();
                        } else {
                          island.collapse();
                        }
                      }}
                      aria-label={copy.island.collapseHint}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/22 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                    >
                      <ChevronUp aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>

                  {primary.data.customContent ? (
                    <div className="min-h-0 flex-1 overflow-y-auto pt-2 text-xs text-[#FFFFFF]">
                      {primary.data.customContent}
                    </div>
                  ) : (
                    <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pt-2">
                      {items.slice(0, 4).map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FFFFFF]/8 px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <ActivityIcon kind={item.kind} tone={item.data.tone} progress={item.data.progress} />
                            <span className="truncate text-xs font-semibold text-[#FFFFFF]">
                              {item.data.title}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.data.remainingText ? (
                              <span className="text-xs font-bold tabular-nums text-[#FFFFFF]">
                                {item.data.remainingText}
                              </span>
                            ) : null}
                            {item.data.onPauseToggle ? (
                              <button
                                type="button"
                                onClick={item.data.onPauseToggle}
                                aria-label={item.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                                className="inline-flex h-6 items-center rounded-full bg-[#FFFFFF]/15 px-2 text-[11px] font-semibold text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                              >
                                {item.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => island.end(item.id)}
                              aria-label={`${copy.island.dismissLabel} ${item.data.title}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFFFF]/12 text-[#FFFFFF] hover:bg-[#FFFFFF]/25 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                            >
                              <X aria-hidden="true" className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}
