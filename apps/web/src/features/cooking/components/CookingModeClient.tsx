"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  Keyboard,
  LifeBuoy,
  ListOrdered,
  MessageCircleQuestion,
  Mic,
  MicOff,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer as TimerIcon,
  UtensilsCrossed,
  Volume2,
  X,
} from "lucide-react";
import { copy, DEFAULT_FEATURE_FLAGS } from "@cookalong/config";
import { Badge, Button, Chip, LiveRegion, useToast } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { CookalongAudioEngine, type AudioEngineOptions, type StepCueMarker } from "@/lib/audio";
import { island } from "@/lib/island";
import { EASING, useReducedMotionPolicy } from "@/lib/motion";
import { createMicLevelController, VoiceOrb, type VoiceOrbState } from "@/features/voice";
import { pickAmbientTint } from "@/components/RecipeCard";
import {
  CookingSessionSyncClient,
  CookingVoiceController,
  computeRemainingMs,
  createTimer,
  fireTimerCompletionAlert,
  formatTimerMs,
  getOrCreateDeviceId,
  isVoiceSupported,
  needsBackgroundTimerWarning,
  pauseTimer,
  resumeTimer,
  type SpeechRecognitionLike,
  type SyncStatus,
  WakeLockController,
} from "@/lib/cooking";
import { generateUuid } from "@/lib/idempotency";
import { offlineManager } from "@/lib/offline";
import { sessionKeys } from "@/lib/query-keys";
import { getStepImageUrl } from "@/lib/recipeMedia";
import { useSession } from "@/lib/session";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useUiStore } from "@/stores/uiStore";
import { buildAudioProgramFromRecipe } from "../program";
import { CookingCompletionView } from "./CookingCompletionView";
import { CookingDialogs } from "./CookingDialogs";
import { CookingExtrasSheets } from "./CookingExtrasSheets";

const SPEED_STEPS = [0.75, 1, 1.25, 1.5, 2];
const TEXT_SIZE_CLASS = {
  normal: "text-[clamp(1.65rem,4.2vw,2.15rem)] md:text-[clamp(2rem,3vw,2.65rem)] leading-tight tracking-[-0.015em]",
  large: "text-[clamp(1.85rem,4.6vw,2.45rem)] md:text-[clamp(2.25rem,3.4vw,2.95rem)] leading-tight tracking-[-0.02em]",
  xl: "text-[clamp(2rem,5vw,2.65rem)] md:text-[clamp(2.45rem,3.8vw,3.2rem)] leading-tight tracking-[-0.02em]",
} as const;

export function snapToStepTick(
  rawMs: number,
  totalMs: number,
  boundariesMs: number[],
): { snappedMs: number; snappedTickIndex: number | null } {
  if (totalMs <= 0 || boundariesMs.length === 0) {
    return { snappedMs: rawMs, snappedTickIndex: null };
  }
  const threshold = totalMs * 0.035;
  for (let i = 0; i < boundariesMs.length; i++) {
    const boundary = boundariesMs[i] ?? 0;
    if (Math.abs(rawMs - boundary) <= threshold) {
      return { snappedMs: boundary, snappedTickIndex: i };
    }
  }
  return { snappedMs: rawMs, snappedTickIndex: null };
}

export function CookingModeClient({
  recipe,
  initialStep = 1,
  engineOptions,
  wakeLockEnabled = true,
  voiceRecognitionFactory,
}: {
  recipe: MockRecipeDetail;
  initialStep?: number;
  engineOptions?: AudioEngineOptions;
  wakeLockEnabled?: boolean;
  voiceRecognitionFactory?: () => SpeechRecognitionLike | null;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();
  const online = useOfflineStore((s) => s.online);
  const chimeVolume = useUiStore((s) => s.chimeVolume);
  const hapticsEnabled = useUiStore((s) => s.hapticsEnabled);
  const textSize = useUiStore((s) => s.textSize);
  const alwaysShowTranscript = useUiStore((s) => s.alwaysShowTranscript);
  const kitchenMode = useUiStore((s) => s.kitchenMode);
  const reducedMotion = useReducedMotionPolicy();

  const sessionId = useCookingStore((s) => s.sessionId);
  const storeRecipeId = useCookingStore((s) => s.recipeId);
  const servings = useCookingStore((s) => s.servings);
  const currentStep = useCookingStore((s) => s.currentStep);
  const checkedIngredients = useCookingStore((s) => s.checkedIngredients);
  const timers = useCookingStore((s) => s.timers);
  const voiceEnabled = useCookingStore((s) => s.voiceEnabled);
  const setVoiceEnabled = useCookingStore((s) => s.setVoiceEnabled);
  const startSession = useCookingStore((s) => s.startSession);
  const setStoreStep = useCookingStore((s) => s.setStep);
  const upsertTimer = useCookingStore((s) => s.upsertTimer);
  const removeTimer = useCookingStore((s) => s.removeTimer);
  const clearCookingSession = useCookingStore((s) => s.clearCookingSession);

  const loadPlayerRecipe = usePlayerStore((s) => s.loadRecipe);
  const setPlayerPlaying = usePlayerStore((s) => s.setPlaying);
  const speed = usePlayerStore((s) => s.speed);
  const setSpeed = usePlayerStore((s) => s.setSpeed);

  useEffect(() => {
    return () => {
      useUiStore.getState().setKitchenMode(false);
    };
  }, []);

  const program = useMemo(() => buildAudioProgramFromRecipe(recipe), [recipe]);
  const initialIndex = Math.max(0, Math.min(recipe.steps.length - 1, initialStep - 1));

  const [stepIndex, setStepIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(program.steps[initialIndex]?.durationMs ?? 2500);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [wholeRecipeProgress, setWholeRecipeProgress] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [keepAwakePref, setKeepAwakePref] = useState(wakeLockEnabled);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [ingredientsOpen, setIngredientsOpen] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [timedStepNotice, setTimedStepNotice] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<
    "off" | "listening" | "paused_for_audio" | "unsupported"
  >("off");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const micCtrlRef = useRef<ReturnType<typeof createMicLevelController> | null>(null);
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());
  const [warnedBackgroundTimer, setWarnedBackgroundTimer] = useState(false);

  const flagsQuery = useQuery({
    queryKey: sessionKeys.flags(),
    queryFn: async () => {
      const res = await fetch("/api/v1/flags", { credentials: "include" });
      if (!res.ok) return { flags: DEFAULT_FEATURE_FLAGS };
      return (await res.json()) as { flags: Record<string, boolean> };
    },
  });
  const voiceFlagEnabled =
    flagsQuery.data?.flags["voice.control"] ?? DEFAULT_FEATURE_FLAGS["voice.control"];
  const browserVoiceSupported = useMemo(
    () => Boolean(voiceRecognitionFactory) || isVoiceSupported(),
    [voiceRecognitionFactory],
  );
  const voiceAvailable = browserVoiceSupported && voiceFlagEnabled;

  const engineRef = useRef<CookalongAudioEngine | null>(null);
  const wakeLockRef = useRef<WakeLockController | null>(null);
  const syncRef = useRef<CookingSessionSyncClient | null>(null);
  const voiceRef = useRef<CookingVoiceController | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alertedTimersRef = useRef(new Set<string>());
  const touchStartXRef = useRef<number | null>(null);

  const activeStep = recipe.steps[stepIndex] ?? recipe.steps[0]!;
  const activeTrack = program.steps[stepIndex] ?? program.steps[0]!;
  const stepPhotos = activeTrack.media;
  const currentPhoto = stepPhotos[activePhotoIndex] ?? stepPhotos[0] ?? null;

  // Bootstrap session in cookingStore + backend when authed
  useEffect(() => {
    const activeSameRecipe = storeRecipeId === recipe.id && sessionId !== null;
    const chosenStep = activeSameRecipe ? currentStep : initialStep;
    const localId = activeSameRecipe && sessionId ? sessionId : generateUuid();

    if (!activeSameRecipe) {
      startSession({
        sessionId: localId,
        recipeId: recipe.id,
        servings: recipe.servings_default,
        step: chosenStep,
      });
      void analyticsClient.track({
        kind: "cook_start",
        recipeId: recipe.id,
        versionNo: recipe.version_no ?? undefined,
        dedupeKey: `cook-start:${localId}`,
      });
    }

    if (sessionStatus === "authed" && user) {
      void fetch("/api/v1/cooking-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipe_id: recipe.id,
          ...(recipe.current_version_id ? { version_id: recipe.current_version_id } : {}),
          servings: recipe.servings_default,
          device_id: getOrCreateDeviceId(),
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { id?: string; current_step?: number };
          if (json.id && json.id !== localId && !activeSameRecipe) {
            startSession({
              sessionId: json.id,
              recipeId: recipe.id,
              servings: recipe.servings_default,
              step: initialStep > 1 ? initialStep : json.current_step ?? 1,
            });
          }
        })
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe.id, sessionStatus]);

  // Setup AudioEngine, WakeLock, and SessionSync cleanly
  useEffect(() => {
    const engine = new CookalongAudioEngine(engineOptions);
    const wakeLock = new WakeLockController();
    wakeLock.setEnabled(wakeLockEnabled);
    const removeVisWake = wakeLock.attachVisibilityRestore();
    const syncClient = new CookingSessionSyncClient({
      onStatusChange: (nextStatus) => setSyncStatus(nextStatus),
    });

    engineRef.current = engine;
    wakeLockRef.current = wakeLock;
    syncRef.current = syncClient;

    const clearPendingAdvance = () => {
      if (autoAdvanceTimerRef.current !== null) {
        clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };

    const unsubStep = engine.on("stepchange", (e) => {
      clearPendingAdvance();
      setTimedStepNotice(false);
      setStepIndex(e.stepIndex);
      setActivePhotoIndex(0);
      setActiveWordIndex(-1);
      setPositionMs(0);
      setDurationMs(e.step.durationMs);
      setStoreStep(e.stepIndex + 1);
      void analyticsClient.track({
        kind: "step_enter",
        recipeId: recipe.id,
        stepId: e.step.stepId,
        stepPosition: e.step.position,
        dedupeKey: `step-enter:${recipe.id}:${e.step.position}`,
      });
    });

    const unsubTime = engine.on("timeupdate", (e) => {
      setPositionMs(e.positionMs);
      setDurationMs(e.durationMs || program.steps[e.stepIndex]?.durationMs || 2500);
      setPlaying(engine.getState().playing);
      if (e.sync.activeMediaIndex >= 0) {
        setActivePhotoIndex(e.sync.activeMediaIndex);
      }
      setActiveWordIndex(e.sync.activeWordIndex);
    });

    const unsubEnd = engine.on("ended", (e) => {
      setPlaying(false);
      void analyticsClient.track({
        kind: "step_complete",
        recipeId: recipe.id,
        stepId: program.steps[e.stepIndex]?.stepId,
        stepPosition: e.stepIndex + 1,
      });

      const finishedStep = recipe.steps[e.stepIndex];
      const shouldAdvance =
        useCookingStore.getState().autoAdvance && e.stepIndex < recipe.steps.length - 1;
      if (shouldAdvance && finishedStep) {
        if (finishedStep.timer_seconds && finishedStep.timer_seconds > 0) {
          setTimedStepNotice(true);
        } else {
          clearPendingAdvance();
          autoAdvanceTimerRef.current = setTimeout(() => {
            autoAdvanceTimerRef.current = null;
            void engine.next();
          }, 500);
        }
      }
    });

    const unsubErr = engine.on("error", (e) => {
      setPlaying(false);
      notify({ title: e.message, tone: "error" });
    });

    engine.load(program, initialIndex);
    engine.setSpeed(speed);

    const onPageHide = () => syncClient.flushOnPageHide();
    const onOnline = () => {
      void syncClient.flushOutbox();
      void offlineManager.flushOutbox();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("online", onOnline);

    return () => {
      clearPendingAdvance();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("online", onOnline);
      unsubStep();
      unsubTime();
      unsubEnd();
      unsubErr();
      removeVisWake();
      wakeLock.destroy();
      syncClient.destroy();
      engine.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program]);

  // Queue debounced session updates online, or persist offline session events to Dexie outbox
  useEffect(() => {
    if (!sessionId) return;
    if (!online || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setSyncStatus("offline");
      void offlineManager.enqueueOutboxMutation({
        kind: "session_event",
        endpoint: "/api/v1/offline/events",
        method: "POST",
        payload: {
          id: generateUuid(),
          session_id: sessionId,
          recipe_id: recipe.id,
          ...(recipe.current_version_id ? { version_id: recipe.current_version_id } : {}),
          type: "step_change",
          occurred_at: new Date().toISOString(),
          servings,
          current_step: stepIndex + 1,
        },
      });
      return;
    }
    if (sessionStatus !== "authed") return;
    syncRef.current?.queueUpdate(sessionId, {
      recipe_id: recipe.id,
      current_step: stepIndex + 1,
      servings,
      device_id: getOrCreateDeviceId(),
      client_updated_at: new Date().toISOString(),
      state: {
        checked_ingredients: checkedIngredients,
        timers: timers.map((t) => ({
          id: t.id,
          label: t.label,
          duration_seconds: Math.max(1, Math.round(computeRemainingMs(t, Date.now()) / 1000)),
          started_at: new Date().toISOString(),
          ...(t.pausedRemainingMs !== null ? { paused_at: new Date().toISOString() } : {}),
        })),
      },
    });
  }, [
    sessionId,
    sessionStatus,
    online,
    recipe.id,
    recipe.current_version_id,
    stepIndex,
    servings,
    checkedIngredients,
    timers,
  ]);

  const hasRunningTimer = timers.some((t) => t.pausedRemainingMs === null);

  // Timer tick & visibilitychange recomputation (never drifts when backgrounded)
  useEffect(() => {
    if (!hasRunningTimer) return;

    const evaluateTimers = () => {
      const now = Date.now();
      setTimerNowMs(now);
      for (const timer of useCookingStore.getState().timers) {
        if (timer.pausedRemainingMs === null && computeRemainingMs(timer, now) === 0) {
          if (!alertedTimersRef.current.has(timer.id)) {
            alertedTimersRef.current.add(timer.id);
            fireTimerCompletionAlert(timer.label, {
              sfxBus: engineRef.current?.getSfxBus(),
              chimeVolume,
              hapticsEnabled,
            });
            notify({ title: `${timer.label} timer done`, tone: "info" });
          }
        }
      }
    };

    evaluateTimers();
    const interval = setInterval(evaluateTimers, 500);
    const onVis = () => {
      if (document.visibilityState === "visible") evaluateTimers();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [hasRunningTimer, chimeVolume, hapticsEnabled, notify]);

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getState().playing) {
      engine.pause();
      setPlaying(false);
      return;
    }
    const acquired = await wakeLockRef.current?.request();
    setWakeLockActive(Boolean(acquired));
    await engine.play();
    setPlaying(engine.getState().playing);
  }, []);

  const handleStartStepTimer = useCallback(() => {
    const seconds = activeStep.timer_seconds ?? 60;
    const label = activeStep.timer_label || activeStep.title || `Step ${activeStep.position}`;
    const id = `timer-${activeStep.id}-${Date.now()}`;
    upsertTimer(createTimer(id, label, seconds));
    if (!warnedBackgroundTimer && needsBackgroundTimerWarning()) {
      setWarnedBackgroundTimer(true);
      notify({ title: copy.cooking.timerKeepOpenWarn, tone: "info" });
    }
  }, [activeStep, upsertTimer, warnedBackgroundTimer, notify]);

  const handleCycleSpeed = useCallback(() => {
    const idx = SPEED_STEPS.indexOf(speed);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length] ?? 1;
    setSpeed(next);
    engineRef.current?.setSpeed(next);
  }, [speed, setSpeed]);

  const handleRequestExit = useCallback(() => {
    if (playing || hasRunningTimer) {
      setExitOpen(true);
      return;
    }
    router.push(`/r/${recipe.slug}`);
  }, [playing, hasRunningTimer, router, recipe.slug]);

  const handleConfirmLeave = useCallback(() => {
    setExitOpen(false);
    loadPlayerRecipe({
      recipeId: recipe.id,
      recipeSlug: recipe.slug,
      recipeTitle: recipe.title,
      stepIndex,
      totalSteps: recipe.steps.length,
    });
    setPlayerPlaying(playing);
    syncRef.current?.flushOnPageHide();
    router.push(`/r/${recipe.slug}`);
  }, [
    loadPlayerRecipe,
    recipe.id,
    recipe.slug,
    recipe.title,
    recipe.steps.length,
    stepIndex,
    playing,
    setPlayerPlaying,
    router,
  ]);

  const handleCompleteCook = useCallback(async () => {
    engineRef.current?.pause();
    await wakeLockRef.current?.release();
    setWakeLockActive(false);

    if (sessionId && sessionStatus === "authed") {
      await fetch(`/api/v1/cooking-sessions/${encodeURIComponent(sessionId)}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ device_id: getOrCreateDeviceId() }),
      }).catch(() => undefined);
    }

    void analyticsClient.track({
      kind: "cook_complete",
      recipeId: recipe.id,
      versionNo: recipe.version_no ?? undefined,
    });
    clearCookingSession();
    setCompleted(true);
  }, [sessionId, sessionStatus, recipe.id, recipe.version_no, clearCookingSession]);

  // Global keyboard shortcuts (desktop + external keyboards)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (event.key === " ") {
        event.preventDefault();
        void handleTogglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        void engineRef.current?.prev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        void engineRef.current?.next();
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        void engineRef.current?.replay();
      } else if (event.key.toLowerCase() === "t") {
        event.preventDefault();
        handleStartStepTimer();
      } else if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        setStepsOpen((open) => !open);
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((open) => !open);
      } else if (event.key === "Escape") {
        event.preventDefault();
        handleRequestExit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleTogglePlay, handleStartStepTimer, handleRequestExit]);

  useEffect(() => {
    wakeLockRef.current?.setEnabled(keepAwakePref);
    if (!keepAwakePref) {
      void wakeLockRef.current?.release();
      setWakeLockActive(false);
    }
  }, [keepAwakePref]);

  // Progressive hands-free voice command controller (pauses while voice clip plays)
  useEffect(() => {
    if (!voiceAvailable) {
      setVoiceStatus("unsupported");
      if (voiceEnabled) setVoiceEnabled(false);
      return;
    }

    const ctrl = new CookingVoiceController({
      factory: voiceRecognitionFactory,
      onStatus: (status) => setVoiceStatus(status),
      onCommand: (cmd) => {
        if (cmd === "next") void engineRef.current?.next();
        else if (cmd === "back") void engineRef.current?.prev();
        else if (cmd === "repeat") void engineRef.current?.replay();
        else if (cmd === "pause") {
          engineRef.current?.pause();
          setPlaying(false);
        } else if (cmd === "play") void handleTogglePlay();
        else if (cmd === "faster") {
          const idx = SPEED_STEPS.indexOf(speed);
          const next = SPEED_STEPS[Math.min(SPEED_STEPS.length - 1, idx + 1)] ?? 1.5;
          setSpeed(next);
          engineRef.current?.setSpeed(next);
        } else if (cmd === "slower") {
          const idx = SPEED_STEPS.indexOf(speed);
          const prev = SPEED_STEPS[Math.max(0, idx - 1)] ?? 0.75;
          setSpeed(prev);
          engineRef.current?.setSpeed(prev);
        } else if (cmd === "timer") {
          handleStartStepTimer();
        }
      },
    });
    voiceRef.current = ctrl;
    ctrl.setEnabled(voiceEnabled);
    return () => {
      ctrl.destroy();
      voiceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceAvailable, voiceRecognitionFactory]);

  useEffect(() => {
    voiceRef.current?.setEnabled(voiceEnabled);
  }, [voiceEnabled]);

  useEffect(() => {
    voiceRef.current?.setAudioPlaying(playing);
  }, [playing]);

  const orbState: VoiceOrbState = !voiceEnabled
    ? "idle"
    : voiceError
      ? "error"
      : voiceStatus === "paused_for_audio" || playing
        ? "speaking"
        : voiceStatus === "listening"
          ? "listening"
          : "thinking";

  // Capture mic level ONLY while visible orb + hands-free voice are active (and not paused for audio)
  useEffect(() => {
    if (!voiceAvailable || !voiceEnabled || voiceStatus === "paused_for_audio") {
      micCtrlRef.current?.stop();
      setVoiceLevel(0);
      if (!voiceEnabled) setVoiceError(null);
      return;
    }
    if (!micCtrlRef.current) {
      micCtrlRef.current = createMicLevelController();
    }
    void micCtrlRef.current.startMic(
      (lvl) => setVoiceLevel(lvl),
      (permErr) => {
        if (permErr === "denied") {
          setVoiceError(copy.voiceOrb.permissionDenied);
        }
      },
    );
    return () => {
      micCtrlRef.current?.stop();
    };
  }, [voiceAvailable, voiceEnabled, voiceStatus]);

  // Mount visible Voice Orb inside Island large view when hands-free is toggled on
  useEffect(() => {
    if (!voiceAvailable || !voiceEnabled) {
      island.end("activity:voice");
      return;
    }
    island.show({
      id: "activity:voice",
      kind: "voice-listening",
      data: {
        title: copy.voiceOrb.title,
        subtitle: voiceError ?? copy.voiceOrb.states[orbState],
        preferredSize: "large",
        customContent: (
          <div className="flex items-center justify-between gap-3">
            <VoiceOrb
              size={84}
              state={orbState}
              level={voiceLevel}
              onToggle={() => setVoiceEnabled(false)}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-bold text-[#FFFFFF]">
                {voiceError ?? copy.voiceOrb.states[orbState]}
              </div>
              <p className="text-[11px] font-medium text-[#FFFFFF]/80">
                {copy.voiceOrb.privacyNotice}
              </p>
            </div>
          </div>
        ),
        onDismiss: () => setVoiceEnabled(false),
      },
    });
  }, [orbState, setVoiceEnabled, voiceAvailable, voiceEnabled, voiceError, voiceLevel]);

  useEffect(() => {
    return () => {
      micCtrlRef.current?.stop();
      island.end("activity:voice");
    };
  }, []);

  const handlePlayCue = useCallback(
    async (cue: StepCueMarker) => {
      if (!sfxEnabled) {
        notify({ title: "Sound effects are muted in Options.", tone: "info" });
        return;
      }
      const sfxBus = engineRef.current?.getSfxBus();
      const releaseDuck = sfxBus?.applyDuck(cue.duckDb ?? -10, cue.gainDb ?? 0);
      const url = cue.sfxUrl ?? "/fixtures/step-sample.wav";
      let playedViaEl = false;
      if (typeof window !== "undefined" && typeof Audio !== "undefined") {
        try {
          const clip = new Audio(url);
          clip.onended = () => releaseDuck?.();
          clip.onerror = () => releaseDuck?.();
          await clip.play();
          playedViaEl = true;
        } catch {
          playedViaEl = false;
        }
      }
      if (!playedViaEl) {
        sfxBus?.playChime(0.6);
        setTimeout(() => releaseDuck?.(), 600);
      }
      void analyticsClient.track({
        kind: "sfx_play",
        recipeId: recipe.id,
        stepId: activeStep.id,
        stepPosition: activeStep.position,
      });
    },
    [sfxEnabled, notify, recipe.id, activeStep.id, activeStep.position],
  );

  const stepBoundariesMs = useMemo(() => {
    let acc = 0;
    return program.steps.map((s) => {
      const start = acc;
      acc += s.durationMs;
      return start;
    });
  }, [program.steps]);
  const lastSnappedTickRef = useRef<number | null>(null);

  if (completed) {
    return (
      <CookingCompletionView
        recipe={recipe}
        onCookAgain={() => {
          setCompleted(false);
          setStepIndex(0);
          engineRef.current?.load(program, 0);
        }}
      />
    );
  }

  const totalRecipeMs = program.steps.reduce((acc, s) => acc + s.durationMs, 0);
  const completedPriorMs = program.steps
    .slice(0, stepIndex)
    .reduce((acc, s) => acc + s.durationMs, 0);
  const sliderValue = wholeRecipeProgress ? completedPriorMs + positionMs : positionMs;
  const sliderMax = wholeRecipeProgress ? Math.max(1, totalRecipeMs) : Math.max(1, durationMs);
  const progressRatio = Math.min(1, Math.max(0, sliderValue / Math.max(1, sliderMax)));
  const ambientTint = pickAmbientTint(recipe.cuisine?.slug ?? recipe.id);

  const handleTouchStart = (e: TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartXRef.current === null || stepPhotos.length <= 1) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
    touchStartXRef.current = null;
    if (delta < -40) {
      setActivePhotoIndex((i) => Math.min(stepPhotos.length - 1, i + 1));
    } else if (delta > 40) {
      setActivePhotoIndex((i) => Math.max(0, i - 1));
    }
  };

  const stepStageImageUrl = getStepImageUrl(
    stepIndex,
    `${activeStep.title ?? ""} ${activeStep.text}`,
    currentPhoto?.url,
  );

  return (
    <main
      data-kitchen-active={kitchenMode ? "true" : "false"}
      className={`min-h-screen flex flex-col overflow-x-clip ${
        kitchenMode
          ? "bg-[#0B0B0C] text-[#FFFFFF]"
          : "bg-[var(--canvas)] text-[color:var(--text)]"
      }`}
    >
      <LiveRegion>{`Step ${stepIndex + 1} of ${recipe.steps.length}: ${activeStep.title}`}</LiveRegion>

      {/* Sleek single-row translucent header (zero multi-row wrapping at 390px) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <Button
            type="button"
            variant="ghost"
            aria-label={copy.cooking.exit}
            onClick={handleRequestExit}
            className="!min-h-[40px] !px-2.5 !py-1.5 shrink-0 text-sm"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.cooking.exit}</span>
          </Button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <h1 className="inline-flex shrink-0 items-center rounded-full bg-[var(--accent,#F2705C)] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#0B0B0C]">
              {`Step ${stepIndex + 1} / ${recipe.steps.length}`}
            </h1>
            <span className="truncate text-sm font-bold text-[color:var(--text)]">
              {recipe.title}
            </span>
          </div>

          <Button
            type="button"
            variant="secondary"
            aria-label={copy.cooking.moreButton}
            onClick={() => setMoreOpen(true)}
            className="!min-h-[40px] !px-3 !py-1.5 shrink-0 text-sm"
          >
            <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.cooking.moreButton}</span>
          </Button>
        </div>

        {/* Single-line horizontally scrollable utility pill bar */}
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto border-t border-[var(--border)]/60 px-3 py-2 sm:px-5 rv-scrollbar-hide">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setIngredientsOpen(true)}
            className="!min-h-[36px] shrink-0 !px-3 !py-1 text-xs"
          >
            <UtensilsCrossed aria-hidden="true" className="h-3.5 w-3.5 text-[var(--basil-text,#225430)]" />
            <span>{copy.cooking.ingredientsButton}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setRescueOpen(true)}
            className="!min-h-[36px] shrink-0 !px-3 !py-1 text-xs"
          >
            <LifeBuoy aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
            <span>{copy.cooking.ohNoButton}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setAskOpen(true)}
            className="!min-h-[36px] shrink-0 !px-3 !py-1 text-xs"
          >
            <MessageCircleQuestion aria-hidden="true" className="h-3.5 w-3.5 text-[var(--butter-text,#6B4E08)]" />
            <span>{copy.cooking.askButton}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setStepsOpen(true)}
            className="!min-h-[36px] shrink-0 !px-3 !py-1 text-xs"
          >
            <ListOrdered aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.cooking.stepsList}</span>
          </Button>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
            <Badge tone={online ? "neutral" : "warn"}>
              {!online
                ? copy.cooking.syncOffline
                : syncStatus === "pending"
                  ? copy.cooking.syncPending
                  : copy.cooking.syncSynced}
            </Badge>
            <Badge>{wakeLockActive ? copy.cooking.wakeLockOn : copy.cooking.wakeLockOff}</Badge>
            {voiceAvailable && voiceEnabled ? (
              <Badge tone="info">
                {voiceStatus === "paused_for_audio"
                  ? copy.cooking.voicePausedDuringAudio
                  : copy.cooking.voiceListening}
              </Badge>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-4 py-5 pb-8 md:grid-cols-2 md:gap-8 md:px-8">
        {/* Step Visual Stage + Step Text */}
        <section aria-label="Step instructions and timers" className="order-2 space-y-5">
          <motion.div
            key={activeStep.id}
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.2, ease: EASING.out }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cream,#F3E7D3)] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent-text,#C83E2B)]">
                <Flame aria-hidden="true" className="h-3.5 w-3.5" />
                {activeStep.heat ? `${activeStep.heat} heat` : `Step ${stepIndex + 1}`}
              </span>
              {activeStep.timer_seconds ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--butter,#F6E3A1)] px-3 py-1 text-xs font-bold tabular-nums text-[var(--butter-text,#6B4E08)]">
                  <TimerIcon aria-hidden="true" className="h-3.5 w-3.5" />
                  {`${Math.max(1, Math.round(activeStep.timer_seconds / 60))} min ${activeStep.timer_label || "timer"}`}
                </span>
              ) : null}
            </div>

            <h2 className="type-h2 text-[color:var(--text)]">{activeStep.title}</h2>
            <p
              className={`${TEXT_SIZE_CLASS[textSize]} break-words font-semibold`}
              data-text-size={textSize}
            >
              {alwaysShowTranscript && activeTrack.words.length > 0
                ? activeTrack.words.map((word, idx) => (
                    <span
                      key={`${word.w}-${idx}`}
                      data-active-word={idx === activeWordIndex ? "true" : undefined}
                      className={
                        idx === activeWordIndex
                          ? "rounded-xl bg-[var(--accent,#F2705C)] px-1.5 py-0.5 text-[#0B0B0C] font-extrabold shadow-sm"
                          : undefined
                      }
                    >
                      {`${word.w} `}
                    </span>
                  ))
                : activeStep.text}
            </p>
            {activeStep.tip ? (
              <div className="flex items-start gap-2 rounded-2xl bg-[var(--butter,#F6E3A1)]/50 px-3.5 py-2.5 text-sm font-semibold text-[var(--butter-text,#6B4E08)]">
                <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{`Tip: ${activeStep.tip}`}</span>
              </div>
            ) : null}
            {timedStepNotice ? (
              <p
                role="status"
                className="rounded-xl bg-[var(--blush,#F6D2C9)]/65 px-3 py-2 text-xs font-bold text-[var(--blush-text,#7C2D22)]"
              >
                {copy.cooking.autoAdvanceTimedHint}
              </p>
            ) : null}
          </motion.div>

          {activeTrack.cues.length > 0 ? (
            <div className="flex flex-wrap gap-2" aria-label="Sensory cues">
              {activeTrack.cues.map((cue) =>
                cue.kind === "sound" ? (
                  <Chip key={cue.id} onClick={() => void handlePlayCue(cue)}>
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
                      {`${copy.cooking.playSoundCue}: ${cue.text}`}
                    </span>
                  </Chip>
                ) : (
                  <Chip key={cue.id}>{`${cue.kind}: ${cue.text}`}</Chip>
                ),
              )}
            </div>
          ) : null}

          {/* Active Timers Panel */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[color:var(--text)]">
                <TimerIcon aria-hidden="true" className="h-4 w-4 text-[var(--accent-text,#C83E2B)]" />
                Timers
              </span>
              {timers.length === 0 ? (
                <span className="text-xs font-medium text-[var(--ink-muted,#524E48)]">
                  {activeStep.timer_seconds
                    ? `Ready: ${Math.round(activeStep.timer_seconds / 60)}m step timer`
                    : "Tap Timer below anytime"}
                </span>
              ) : null}
            </div>

            {timers.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {timers.map((timer) => {
                  const remaining = computeRemainingMs(timer, timerNowMs);
                  const isPaused = timer.pausedRemainingMs !== null;
                  return (
                    <li
                      key={timer.id}
                      data-testid="active-timer-row"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--butter,#F6E3A1)]/35 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[color:var(--text)]">{timer.label}</span>
                        <span className="rounded-full bg-[var(--ink)] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[color:var(--text-inverse)]">
                          {formatTimerMs(remaining)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            upsertTimer(isPaused ? resumeTimer(timer) : pauseTimer(timer))
                          }
                          className="!min-h-[36px] !px-2.5 !py-1 text-xs"
                        >
                          {isPaused ? copy.cooking.resumeTimer : copy.cooking.pauseTimer}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => removeTimer(timer.id)}
                          className="!min-h-[36px] !px-2.5 !py-1 text-xs"
                        >
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{copy.cooking.cancelTimer}</span>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </section>

        {/* Visual Photo Stage + Premium Control Dock */}
        <section aria-label="Step media and playback" className="order-1 space-y-4">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="space-y-2.5"
          >
            <div
              key={`${activeStep.id}-${activePhotoIndex}`}
              data-testid="cooking-photo-stage"
              className={`cover-edge-fade relative aspect-video max-h-[34vh] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--cream)] shadow-[0_14px_36px_rgba(11,11,12,0.12)] ${
                reducedMotion ? "" : "liquid-wipe-in"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stepStageImageUrl}
                alt={currentPhoto?.altText || `Step ${stepIndex + 1}: ${activeStep.title}`}
                className="h-full w-full object-cover"
              />
              <span
                aria-hidden="true"
                style={{
                  background: `radial-gradient(circle at 50% 40%, ${ambientTint}, transparent 75%)`,
                }}
                className="pointer-events-none absolute inset-0 opacity-20"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
              />
              <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                <div className="text-xs font-bold text-white drop-shadow-sm">
                  {currentPhoto ? currentPhoto.altText : `Audio step ${stepIndex + 1}`}
                </div>
                {currentPhoto?.aiGenerated ? (
                  <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge>
                ) : null}
              </div>
            </div>

            {stepPhotos.length > 1 ? (
              <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActivePhotoIndex((i) => Math.max(0, i - 1))}
                  className="!min-h-[36px] !px-3 !py-1 text-xs"
                >
                  <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{copy.cooking.prevPhoto}</span>
                </Button>
                <span>{`Photo ${activePhotoIndex + 1} / ${stepPhotos.length}`}</span>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setActivePhotoIndex((i) => Math.min(stepPhotos.length - 1, i + 1))
                  }
                  className="!min-h-[36px] !px-3 !py-1 text-xs"
                >
                  <span>{copy.cooking.nextPhoto}</span>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
          </div>

          {/* Waveform scrubber + Tactile Control Dock (zero clipping at 390x844) */}
          <div className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_8px_24px_rgba(11,11,12,0.06)]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums">
              <span>{`${formatTimerMs(sliderValue)} / ${formatTimerMs(sliderMax)}`}</span>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={wholeRecipeProgress}
                onClick={() => setWholeRecipeProgress((v) => !v)}
                className="!min-h-[34px] !px-3 !py-1 text-xs"
              >
                {copy.cooking.toggleRecipeProgress}
              </Button>
            </div>

            {/* Waveform bar visualizer with step ticks */}
            <div
              data-testid="cooking-waveform-scrubber"
              className="relative flex h-9 items-center gap-[3px] px-1"
              aria-hidden="true"
            >
              {Array.from({ length: 28 }, (_, i) => {
                const u = i / 27;
                const h = 10 + Math.round(18 * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.72 + stepIndex))));
                const filled = u <= progressRatio;
                return (
                  <span
                    key={i}
                    style={{ height: `${h}px` }}
                    className={`flex-1 rounded-full transition-colors ${
                      filled ? "bg-[var(--accent,#F2705C)]" : "bg-[var(--ink)] opacity-20"
                    }`}
                  />
                );
              })}
              {wholeRecipeProgress && totalRecipeMs > 0
                ? stepBoundariesMs.map((boundary, idx) => (
                    <span
                      key={idx}
                      data-testid="scrubber-step-tick"
                      style={{ left: `${Math.round((boundary / totalRecipeMs) * 100)}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[var(--ink)]"
                    />
                  ))
                : null}
            </div>

            <input
              type="range"
              role="slider"
              aria-label={copy.cooking.scrubberLabel}
              aria-valuemin={0}
              aria-valuemax={sliderMax}
              aria-valuenow={sliderValue}
              aria-valuetext={`${formatTimerMs(sliderValue)} of ${formatTimerMs(sliderMax)}`}
              min={0}
              max={sliderMax}
              value={sliderValue}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (wholeRecipeProgress) {
                  const { snappedMs, snappedTickIndex } = snapToStepTick(
                    raw,
                    totalRecipeMs,
                    stepBoundariesMs,
                  );
                  if (
                    snappedTickIndex !== null &&
                    snappedTickIndex !== lastSnappedTickRef.current &&
                    hapticsEnabled &&
                    typeof navigator !== "undefined" &&
                    typeof navigator.vibrate === "function"
                  ) {
                    navigator.vibrate(10);
                  }
                  lastSnappedTickRef.current = snappedTickIndex;
                  const localMs = Math.max(0, snappedMs - completedPriorMs);
                  engineRef.current?.seek(localMs);
                } else {
                  engineRef.current?.seek(raw);
                }
              }}
              className="w-full accent-[var(--accent)]"
            />

            {/* Main circular/pill transport dock */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                aria-label={copy.cooking.replayStep}
                onClick={() => void engineRef.current?.replay()}
                className="!h-11 !w-11 !min-h-[44px] !p-0 shrink-0 rounded-full"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={stepIndex === 0}
                aria-label={copy.cooking.prevStep}
                onClick={() => void engineRef.current?.prev()}
                className="!h-11 !min-h-[44px] !px-3.5 !py-0 shrink-0 rounded-full text-xs"
              >
                <SkipBack aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">{copy.cooking.prevStep}</span>
              </Button>

              <button
                type="button"
                aria-label={playing ? copy.cooking.pause : copy.cooking.play}
                aria-pressed={playing}
                onClick={() => void handleTogglePlay()}
                className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#0B0B0C]/15 bg-[var(--accent,#F2705C)] text-[#0B0B0C] shadow-[0_10px_26px_rgba(242,112,92,0.42)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.96]"
              >
                {playing ? (
                  <Pause aria-hidden="true" className="h-6 w-6 fill-current" />
                ) : (
                  <Play aria-hidden="true" className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </button>

              {stepIndex < recipe.steps.length - 1 ? (
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={copy.cooking.nextStep}
                  onClick={() => void engineRef.current?.next()}
                  className="!h-11 !min-h-[44px] !px-3.5 !py-0 shrink-0 rounded-full text-xs"
                >
                  <span className="hidden sm:inline">{copy.cooking.nextStep}</span>
                  <SkipForward aria-hidden="true" className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void handleCompleteCook()}
                  className="!h-11 !min-h-[44px] !px-3.5 !py-0 shrink-0 rounded-full text-xs !bg-[var(--basil,#BFD8B4)] !text-[var(--basil-text,#225430)] !border-[var(--basil-text,#225430)]/25"
                >
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                  <span>{copy.cooking.completeCook}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="secondary"
                aria-label={
                  activeStep.timer_seconds
                    ? `${copy.cooking.startTimer} (${Math.round(activeStep.timer_seconds / 60)}m)`
                    : copy.cooking.startTimer
                }
                onClick={handleStartStepTimer}
                className="!h-11 !w-11 !min-h-[44px] !p-0 shrink-0 rounded-full !bg-[var(--butter,#F6E3A1)] !text-[var(--butter-text,#6B4E08)] !border-[var(--butter-text,#6B4E08)]/20"
              >
                <TimerIcon aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>

            {/* Secondary quick controls: Hands-Free Voice, Speed, Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-3 text-xs">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!voiceAvailable}
                  aria-pressed={voiceAvailable ? voiceEnabled : undefined}
                  onClick={() => {
                    if (voiceAvailable) setVoiceEnabled(!voiceEnabled);
                  }}
                  className={`!min-h-[38px] !px-3 !py-1.5 text-xs ${
                    voiceAvailable && voiceEnabled
                      ? "!bg-[var(--basil,#BFD8B4)] !text-[var(--basil-text,#225430)] !border-[var(--basil-text,#225430)]/30"
                      : ""
                  }`}
                >
                  {voiceAvailable && voiceEnabled ? (
                    <Mic aria-hidden="true" className="h-3.5 w-3.5" />
                  ) : (
                    <MicOff aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  <span>{voiceEnabled ? "Hands-Free On" : "Hands-Free"}</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCycleSpeed}
                  className="!min-h-[38px] !px-3 !py-1.5 text-xs tabular-nums"
                >
                  <Gauge aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
                  <span>{`${copy.cooking.speedLabel}: ${speed}x`}</span>
                </Button>
              </div>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setShortcutsOpen(true)}
                className="!min-h-[38px] !px-3 !py-1.5 text-xs"
              >
                <Keyboard aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{copy.cooking.shortcutsButton}</span>
              </Button>
            </div>
          </div>
        </section>
      </div>

      <CookingDialogs
        recipe={recipe}
        currentStepIndex={stepIndex}
        stepsOpen={stepsOpen}
        onStepsOpenChange={setStepsOpen}
        onSelectStep={(idx) => {
          const target = recipe.steps[idx];
          if (!target) return;
          engineRef.current?.load(program, idx);
        }}
        exitOpen={exitOpen}
        onExitOpenChange={setExitOpen}
        onConfirmLeave={handleConfirmLeave}
        shortcutsOpen={shortcutsOpen}
        onShortcutsOpenChange={setShortcutsOpen}
      />

      <CookingExtrasSheets
        recipe={recipe}
        activeStep={activeStep}
        ingredientsOpen={ingredientsOpen}
        onIngredientsOpenChange={setIngredientsOpen}
        rescueOpen={rescueOpen}
        onRescueOpenChange={setRescueOpen}
        askOpen={askOpen}
        onAskOpenChange={setAskOpen}
        moreOpen={moreOpen}
        onMoreOpenChange={setMoreOpen}
        voiceAvailable={voiceAvailable}
        voiceStatus={voiceStatus}
        voiceOrbState={orbState}
        voiceLevel={voiceLevel}
        sfxEnabled={sfxEnabled}
        onSfxEnabledChange={setSfxEnabled}
        keepAwakePref={keepAwakePref}
        onKeepAwakePrefChange={setKeepAwakePref}
      />
    </main>
  );
}
