"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Bell,
  Bookmark,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Flame,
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
import { useReducedMotionPolicy } from "@/lib/motion";
import { useUiStore } from "@/stores/uiStore";
import {
  APPLE_CONTENT_SPRING,
  APPLE_SPRING,
  resolveIslandGeometry,
} from "./adaptiveIsland";
import { computeIslandPresentation, island, useIslandStore } from "./store";
import type { IslandActivity, IslandKind } from "./types";

function CulinaryCoverArt({ size = "sm" }: { size?: "sm" | "md" }) {
  const cls =
    size === "sm"
      ? "h-7 w-7 rounded-full shadow-[0_0_12px_rgba(242,112,92,0.45)]"
      : "h-10 w-10 rounded-[12px] shadow-[0_4px_16px_rgba(242,112,92,0.3)]";
  return (
    <span
      aria-hidden="true"
      className={`${cls} relative inline-flex shrink-0 items-center justify-center overflow-hidden`}
      style={{
        background:
          "linear-gradient(145deg, #F2705C 0%, #F4A261 48%, #BFD8B4 100%)",
      }}
    >
      <ChefHat className={size === "sm" ? "h-3.5 w-3.5 text-[#0B0B0C]" : "h-5 w-5 text-[#0B0B0C]"} strokeWidth={2.2} />
    </span>
  );
}

function MiniEqualizer({ playing, reducedMotion }: { playing: boolean; reducedMotion: boolean }) {
  const heights = [0.45, 0.9, 0.65, 1, 0.55];
  return (
    <span className="inline-flex h-4 items-end gap-[2px]" aria-hidden="true">
      {heights.map((h, idx) => (
        <motion.span
          key={idx}
          className="w-[2.5px] rounded-full bg-[var(--accent)]"
          animate={
            playing && !reducedMotion
              ? {
                  height: [5, Math.round(15 * h), 6, Math.round(13 * (1.15 - h * 0.35)), 5],
                }
              : { height: 6 }
          }
          transition={
            playing && !reducedMotion
              ? {
                  duration: 0.85 + idx * 0.11,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
              : { duration: 0.2 }
          }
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
    <svg aria-hidden="true" viewBox="0 0 18 18" className="h-4 w-4 shrink-0 -rotate-90">
      <circle cx="9" cy="9" r={radius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.2" />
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
  paused,
  title,
  reducedMotion,
}: {
  kind: IslandKind;
  tone?: "info" | "success" | "error";
  progress?: number;
  paused?: boolean;
  title?: string;
  reducedMotion: boolean;
}) {
  if (kind === "audio-playing" || kind === "voice-listening" || kind === "idle") {
    return <MiniEqualizer playing={!paused} reducedMotion={reducedMotion} />;
  }
  if (kind === "timer-running") {
    return <Timer aria-hidden="true" strokeWidth={2.1} className="h-4 w-4 text-[#ff9f0a] shrink-0" />;
  }
  if (kind === "alert") {
    return <Flame aria-hidden="true" strokeWidth={2.2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (kind === "progress") {
    if (progress !== undefined) {
      return <ProgressRing progress={progress} />;
    }
    return <Upload aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[#ece45a] shrink-0" />;
  }
  if (kind === "notification") {
    return <Bell aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (tone === "error") {
    return <AlertCircle aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[var(--accent)] shrink-0" />;
  }
  if (title && /saved|bookmark/i.test(title)) {
    return <Bookmark aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[#7ce88c] shrink-0" />;
  }
  return <CheckCircle2 aria-hidden="true" strokeWidth={2} className="h-4 w-4 text-[#7ce88c] shrink-0" />;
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
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1440,
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth || 1440);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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

  useEffect(() => {
    if (focusNonce === 0) return;
    const container = containerRef.current;
    if (!container) return;
    const focusable = container.querySelector<HTMLElement>(
      "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
    );
    (focusable ?? container).focus();
  }, [focusNonce]);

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

  const geom = resolveIslandGeometry(size, viewportWidth);
  const contentKey = `${size}-${primary.id}-${secondary?.id ?? "none"}`;
  const springTransition = reducedMotion ? { duration: 0.12 } : APPLE_SPRING;
  const contentSpring = reducedMotion
    ? { duration: 0.1 }
    : APPLE_CONTENT_SPRING;

  const handleExpandFromCompact = () => {
    triggerHaptic();
    island.expand(overflowCount > 0 ? "large" : "medium");
  };

  const handleDismissOrCollapse = () => {
    triggerHaptic();
    island.dismissCurrent();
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

      {/* Hidden SVG liquid metaball filter for split dual-pill neck */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="island-goo-filter">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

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
        className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+10px)] lg:top-[26px] z-[60] -translate-x-1/2 outline-none"
      >
        {size === "split" && secondary ? (
          <motion.div
            layout
            initial={reducedMotion ? { opacity: 0 } : { y: -44, scale: 0.78, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1, width: geom.width, height: geom.height }}
            transition={springTransition}
            className="relative flex items-center justify-between"
          >
            {/* Gooey liquid-black metaball silhouette layer */}
            <div
              className="pointer-events-none absolute inset-0 drop-shadow-[0_18px_34px_rgba(0,0,0,0.28)]"
              aria-hidden="true"
            >
              <div
                className="flex h-full w-full items-center justify-between"
                style={{ filter: "url(#island-goo-filter)" }}
              >
                <motion.div
                  animate={{
                    width: (geom.splitMainWidth ?? 196) + 10,
                    height: geom.height,
                    borderRadius: 999,
                  }}
                  transition={springTransition}
                  className="bg-[#050507]"
                />
                <motion.div
                  animate={{ scaleY: 0.48, opacity: 1 }}
                  transition={springTransition}
                  className="-mx-4 h-7 w-12 bg-[#050507]"
                />
                <motion.div
                  animate={{
                    width: geom.splitBubbleSize ?? 46,
                    height: geom.splitBubbleSize ?? 46,
                    borderRadius: 999,
                  }}
                  transition={springTransition}
                  className="bg-[#050507]"
                />
              </div>
            </div>

            {/* Left primary pill */}
            <button
              type="button"
              onClick={handleExpandFromCompact}
              aria-label={`${primary.data.title} (${copy.island.expandHint})`}
              style={{ width: geom.splitMainWidth ?? 200 }}
              className="relative z-10 flex h-full items-center justify-between gap-2 px-3.5 text-left text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <ActivityIcon
                kind={primary.kind}
                tone={primary.data.tone}
                progress={primary.data.progress}
                paused={primary.data.paused}
                title={primary.data.title}
                reducedMotion={reducedMotion}
              />
              <span className="truncate tabular-nums">
                {primary.data.remainingText ??
                  (primary.data.progress !== undefined
                    ? `${Math.round(primary.data.progress)}%`
                    : primary.data.title)}
              </span>
            </button>

            {/* Right satellite bubble */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                island.expand("large");
              }}
              aria-label={`${secondary.data.title} (${copy.island.expandHint})`}
              style={{
                width: geom.splitBubbleSize ?? 46,
                height: geom.splitBubbleSize ?? 46,
              }}
              className="relative z-10 flex items-center justify-center rounded-full text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-white"
            >
              {secondary.kind === "audio-playing" ? (
                <CulinaryCoverArt size="sm" />
              ) : (
                <ActivityIcon
                  kind={secondary.kind}
                  tone={secondary.data.tone}
                  progress={secondary.data.progress}
                  paused={secondary.data.paused}
                  title={secondary.data.title}
                  reducedMotion={reducedMotion}
                />
              )}
            </button>
          </motion.div>
        ) : (
          <motion.div
            role={isExpandedCard ? "status" : undefined}
            aria-live={isExpandedCard ? (isAlert ? "assertive" : "polite") : undefined}
            aria-atomic={isExpandedCard ? "true" : undefined}
            data-testid={isExpandedCard ? "island-live-region" : undefined}
            initial={false}
            animate={{
              width: geom.width,
              height: geom.height,
              borderRadius: geom.borderRadius,
            }}
            transition={springTransition}
            drag={reducedMotion ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.35, bottom: 0.08 }}
            onDragEnd={(_, info) => {
              if (info.offset.y < -28 || info.velocity.y < -300) {
                handleDismissOrCollapse();
              }
            }}
            style={{ maxWidth: "calc(100vw - 24px)" }}
            className={`island-obsidian relative overflow-hidden text-white ${
              isAlert && !reducedMotion ? "island-alert-pulse" : ""
            }`}
          >
            {/* Specular OLED glass rim sheen */}
            <div
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
              style={{
                boxShadow:
                  "inset 0 1px 0.5px rgba(255,255,255,0.16), inset 0 -1px 1px rgba(255,255,255,0.05)",
              }}
              aria-hidden="true"
            />

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={contentKey}
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.92, filter: "blur(5px)" }
                }
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1, filter: "blur(0px)" }
                }
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.92, filter: "blur(4px)" }
                }
                transition={contentSpring}
                className="flex h-full w-full items-center justify-between px-3.5 text-xs font-semibold text-white"
              >
                {size === "idle" ? (
                  <button
                    type="button"
                    onClick={handleExpandFromCompact}
                    aria-label={`${primary.data.title || copy.island.idleLabel} (${copy.island.expandHint})`}
                    className="flex h-full w-full items-center justify-center gap-2 rounded-full text-white focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px]"
                  >
                    <ActivityIcon
                      kind={primary.kind}
                      reducedMotion={reducedMotion}
                      paused={primary.data.paused}
                    />
                    <span className="truncate text-[11px]">{primary.data.badge ?? copy.island.idleLabel}</span>
                  </button>
                ) : null}

                {size === "compact" ? (
                  <div className="flex w-full items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleExpandFromCompact}
                      aria-label={`${primary.data.title} (${copy.island.expandHint})`}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-full py-1 text-left text-white focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                    >
                      <ActivityIcon
                        kind={primary.kind}
                        tone={primary.data.tone}
                        progress={primary.data.progress}
                        paused={primary.data.paused}
                        title={primary.data.title}
                        reducedMotion={reducedMotion}
                      />
                      <span className="truncate font-semibold text-white">
                        {primary.data.title}
                      </span>
                      {primary.data.remainingText || primary.data.progress !== undefined ? (
                        <span className="ml-auto shrink-0 font-bold text-[#ff9f0a] tabular-nums">
                          {primary.data.remainingText ??
                            `${Math.round(primary.data.progress ?? 0)}%`}
                        </span>
                      ) : null}
                      {overflowCount > 0 ? (
                        <span
                          data-testid="island-overflow-badge"
                          className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white"
                        >
                          {`+${overflowCount}`}
                        </span>
                      ) : null}
                    </button>

                    {primary.data.onPipToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPipToggle}
                        aria-label={
                          primary.data.pipActive
                            ? copy.island.pipCloseLabel
                            : copy.island.pipOpenLabel
                        }
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <PictureInPicture2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {primary.kind === "audio-playing" && primary.data.onPlayToggle ? (
                      <button
                        type="button"
                        onClick={primary.data.onPlayToggle}
                        aria-label={primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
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

                {size === "medium" || size === "alert" ? (
                  <div className="flex w-full items-center justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {primary.kind === "audio-playing" ? (
                        <CulinaryCoverArt size="md" />
                      ) : (
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-white">
                          {primary.data.avatarText ? (
                            <span className="text-xs font-bold">{primary.data.avatarText}</span>
                          ) : (
                            <ActivityIcon
                              kind={primary.kind}
                              tone={primary.data.tone}
                              progress={primary.data.progress}
                              paused={primary.data.paused}
                              title={primary.data.title}
                              reducedMotion={reducedMotion}
                            />
                          )}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-semibold leading-tight text-white">
                          {primary.data.title}
                        </div>
                        {primary.data.remainingText || primary.data.subtitle ? (
                          <div className="mt-0.5 truncate text-[12px] font-medium tabular-nums text-white/70">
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
                          className="min-h-[32px] rounded-full bg-white px-3 text-xs font-bold text-black focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                        >
                          {primary.data.undoLabel ?? copy.island.undoLabel}
                        </button>
                      ) : null}

                      {primary.data.onView ? (
                        <button
                          type="button"
                          onClick={primary.data.onView}
                          className="min-h-[32px] rounded-full bg-white px-3 text-xs font-bold text-black focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                        >
                          {primary.data.viewLabel ?? copy.island.viewLabel}
                        </button>
                      ) : null}

                      {primary.data.onPrev ? (
                        <button
                          type="button"
                          onClick={primary.data.onPrev}
                          aria-label="Previous step"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          <SkipBack aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      {primary.data.onPlayToggle ? (
                        <button
                          type="button"
                          onClick={primary.data.onPlayToggle}
                          aria-label={primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-black focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      {primary.data.onPauseToggle ? (
                        <button
                          type="button"
                          onClick={primary.data.onPauseToggle}
                          className="min-h-[32px] rounded-full bg-white/15 px-2.5 text-xs font-semibold text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          {primary.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                        </button>
                      ) : null}

                      {primary.data.onCancel ? (
                        <button
                          type="button"
                          onClick={primary.data.onCancel}
                          className="min-h-[32px] rounded-full bg-white/15 px-2.5 text-xs font-semibold text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          <PictureInPicture2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      {overflowCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => island.expand("large")}
                          aria-label={copy.island.expandHint}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          <ChevronDown aria-hidden="true" className="h-4 w-4" />
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={handleDismissOrCollapse}
                        aria-label={expanded !== "none" ? copy.island.collapseHint : copy.island.dismissLabel}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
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
                  <div className="flex h-full w-full flex-col justify-between py-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {primary.kind === "audio-playing" ? (
                          <CulinaryCoverArt size="sm" />
                        ) : (
                          <ActivityIcon
                            kind={primary.kind}
                            tone={primary.data.tone}
                            progress={primary.data.progress}
                            paused={primary.data.paused}
                            title={primary.data.title}
                            reducedMotion={reducedMotion}
                          />
                        )}
                        <span className="truncate text-xs font-bold uppercase tracking-wide text-white">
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
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <ChevronUp aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>

                    {primary.data.customContent ? (
                      <div className="min-h-0 flex-1 overflow-y-auto pt-2 text-xs text-white">
                        {primary.data.customContent}
                      </div>
                    ) : (
                      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pt-2">
                        {items.slice(0, 4).map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-[14px] bg-white/8 px-2.5 py-1.5"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <ActivityIcon
                                kind={item.kind}
                                tone={item.data.tone}
                                progress={item.data.progress}
                                paused={item.data.paused}
                                title={item.data.title}
                                reducedMotion={reducedMotion}
                              />
                              <span className="truncate text-xs font-semibold text-white">
                                {item.data.title}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {item.data.remainingText ? (
                                <span className="text-xs font-bold tabular-nums text-[#ff9f0a]">
                                  {item.data.remainingText}
                                </span>
                              ) : null}
                              {item.data.onPauseToggle ? (
                                <button
                                  type="button"
                                  onClick={item.data.onPauseToggle}
                                  aria-label={item.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                                  className="inline-flex h-6 items-center rounded-full bg-white/15 px-2 text-[11px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-white"
                                >
                                  {item.data.paused ? copy.island.resumeLabel : copy.island.pauseLabel}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => island.end(item.id)}
                                aria-label={`${copy.island.dismissLabel} ${item.data.title}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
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
        )}
      </div>
    </>
  );
}
