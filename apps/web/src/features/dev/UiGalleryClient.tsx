"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { copy } from "@cookalong/config";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Select,
  Sheet,
  Skeleton,
  Slider,
  Switch,
  Tabs,
  Textarea,
  useToast,
} from "@cookalong/ui";
import {
  DevFpsOverlay,
  SPRING,
  usePressable,
  useReducedMotionPolicy,
  useReveal,
  useScrub,
} from "@/lib/motion";
import { useIsland } from "@/lib/island";
import {
  PolaroidDevelop,
  ReceiptPrint,
  SpiceJar,
  StickerPeel,
  triggerReceiptPrint,
} from "@/components/delight";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { createMicLevelController, VoiceOrb, type VoiceOrbState } from "@/features/voice";
import { resolveEffectiveTheme, useUiStore } from "@/stores/uiStore";

const DEMO_REORDER_ITEMS = [
  { id: "prep-onions", title: "Slice red onions", detail: "2 min · sharp blade" },
  { id: "toast-spices", title: "Toast cumin & coriander", detail: "1 min · dry skillet" },
  { id: "simmer-base", title: "Simmer tomato base", detail: "8 min · gentle boil" },
  { id: "garnish-serve", title: "Finish with coriander & ginger", detail: "1 min · hot pan" },
] as const;

const COLOR_SWATCHES = [
  { name: "Canvas (60%)", token: "--canvas", bg: "var(--canvas)", fg: "var(--text)" },
  { name: "Surface (60%)", token: "--surface", bg: "var(--surface)", fg: "var(--text)" },
  { name: "Surface 2 (60%)", token: "--surface-2", bg: "var(--surface-2)", fg: "var(--text)" },
  { name: "Ink (30%)", token: "--ink", bg: "var(--ink)", fg: "var(--text-inverse)" },
  { name: "Butter (30%)", token: "--butter", bg: "var(--butter)", fg: "var(--text)" },
  { name: "Sage (30%)", token: "--sage", bg: "var(--sage)", fg: "var(--text)" },
  { name: "Blush (30%)", token: "--blush", bg: "var(--blush)", fg: "var(--text)" },
  { name: "Cream (30%)", token: "--cream", bg: "var(--cream)", fg: "var(--text)" },
  { name: "Accent (10%)", token: "--accent", bg: "var(--accent)", fg: "#000000" },
  { name: "Island", token: "--island", bg: "var(--island)", fg: "#FFFFFF" },
];

export function UiGalleryClient() {
  const { notify } = useToast();
  const islandApi = useIsland();
  const cycleTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const [orbState, setOrbState] = useState<VoiceOrbState>("idle");
  const [orbLevel, setOrbLevel] = useState(0);
  const [orbForceFallback, setOrbForceFallback] = useState(false);
  const micCtrlRef = useRef<ReturnType<typeof createMicLevelController> | null>(null);
  const [receiptPlayKey, setReceiptPlayKey] = useState(0);
  const [polaroidKey, setPolaroidKey] = useState(0);
  const [spiceCooks, setSpiceCooks] = useState(9);
  const [spicePinchKey, setSpicePinchKey] = useState(0);
  const [stickerPeeled, setStickerPeeled] = useState(false);

  const demoReorderIds = useMemo(() => DEMO_REORDER_ITEMS.map((item) => item.id), []);
  const { orderedIds: demoOrderedIds, setOrder: setDemoOrder } = usePersistedOrder(
    "cookalong.layout.demo.v1",
    demoReorderIds,
  );
  const orderedDemoItems = useMemo(() => {
    const byId = new Map(DEMO_REORDER_ITEMS.map((item) => [item.id, item]));
    return demoOrderedIds
      .map((id) => byId.get(id as (typeof DEMO_REORDER_ITEMS)[number]["id"]))
      .filter((item): item is (typeof DEMO_REORDER_ITEMS)[number] => item !== undefined);
  }, [demoOrderedIds]);

  useEffect(() => {
    const timers = cycleTimersRef.current;
    return () => {
      for (const t of timers) clearTimeout(t);
      micCtrlRef.current?.stop();
    };
  }, []);
  const themePreference = useUiStore((s) => s.themePreference);
  const setThemePreference = useUiStore((s) => s.setThemePreference);
  const setReducedMotionOverride = useUiStore((s) => s.setReducedMotionOverride);
  const effectiveReducedMotion = useReducedMotionPolicy();
  const resolvedTheme = resolveEffectiveTheme(themePreference, false);

  const [sampleInput, setSampleInput] = useState("");
  const [sampleSelect, setSampleSelect] = useState("metric");
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(false);
  const [sliderVal, setSliderVal] = useState(4);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [morphExpanded, setMorphExpanded] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [scrubProgress, setScrubProgress] = useState(0);

  const scrubRef = useRef<HTMLDivElement | null>(null);
  useScrub(scrubRef, { onProgress: setScrubProgress });
  const pressable = usePressable();
  const reveal0 = useReveal(0);
  const reveal1 = useReveal(1);
  const reveal2 = useReveal(2);

  return (
    <main
      className="mx-auto max-w-[1200px] px-[20px] py-8 space-y-12 md:px-[32px] lg:px-[48px]"
      data-testid="dev-ui-gallery"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-6">
        <div className="space-y-2">
          <h1 className="type-h1 text-[var(--text)]">{copy.uiGallery.title}</h1>
          <p className="text-[var(--text)]">{copy.uiGallery.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={copy.theme.themeLabel}>
          <Button
            type="button"
            variant={themePreference === "light" ? "primary" : "secondary"}
            onClick={() => setThemePreference("light")}
          >
            {copy.theme.lightOption}
          </Button>
          <Button
            type="button"
            variant={themePreference === "dark" ? "primary" : "secondary"}
            onClick={() => setThemePreference("dark")}
          >
            {copy.theme.darkOption}
          </Button>
          <Button
            type="button"
            variant={themePreference === "system" ? "primary" : "secondary"}
            onClick={() => setThemePreference("system")}
          >
            {copy.theme.systemOption}
          </Button>
          <span className="sr-only" data-testid="gallery-theme-state">
            {resolvedTheme}
          </span>
        </div>
      </header>

      <section aria-labelledby="gallery-colors" className="space-y-4">
        <h2 id="gallery-colors" className="type-h2 text-[var(--text)]">
          {copy.uiGallery.colorsTitle}
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {COLOR_SWATCHES.map((swatch) => (
            <div
              key={swatch.token}
              className="rounded-[var(--radius-control)] border border-[var(--border)] p-4 space-y-1"
              style={{ backgroundColor: swatch.bg, color: swatch.fg }}
            >
              <div className="font-bold text-sm">{swatch.name}</div>
              <div className="text-xs font-mono">{swatch.token}</div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="gallery-type" className="space-y-4">
        <h2 id="gallery-type" className="type-h2 text-[var(--text)]">
          {copy.uiGallery.typographyTitle}
        </h2>
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] p-6 space-y-4 border border-[var(--border)]">
          <div className="type-display">Cook it by ear.</div>
          <div className="type-h1">Heading 1 · Voice-led recipes</div>
          <div className="type-h2">Heading 2 · Step timeline</div>
          <div className="type-h3">Heading 3 · Ingredients & cues</div>
          <div className="type-step">Step Text · Sear chicken on high flame</div>
          <p className="text-base font-semibold">
            Body copy in Inter Variable with pure black on warm paper light or pure white on obsidian dark.
          </p>
          <div className="tabular-nums text-2xl font-bold" data-testid="tabular-nums-sample">
            04:32 · 250 g · 100%
          </div>
        </div>
      </section>

      <section aria-labelledby="gallery-spacing" className="space-y-4">
        <h2 id="gallery-spacing" className="type-h2 text-[var(--text)]">
          {copy.uiGallery.spacingMotionTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4">
            Control radius: 14px
          </div>
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--butter)] p-4">
            Card radius: 32px
          </div>
          <div className="rounded-t-[var(--radius-sheet)] border border-[var(--border)] bg-[var(--sage)] p-4">
            Sheet top radius: 28px
          </div>
          <div
            className="rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--cream)] px-5 py-4"
            style={{ boxShadow: "var(--shadow-float)" }}
          >
            Pill 999px · Float shadow
          </div>
        </div>
      </section>

      <section aria-labelledby="gallery-primitives" className="space-y-6">
        <h2 id="gallery-primitives" className="type-h2 text-[var(--text)]">
          {copy.uiGallery.primitivesTitle}
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => notify({ title: "Primary pressed" })}>
            Primary pill
          </Button>
          <Button variant="accent">Start cooking (accent)</Button>
          <Button variant="secondary">Secondary 2px</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <IconButton label="Sample action" icon={<span>▶</span>} />
          <Badge tone="neutral">Neutral</Badge>
          <Badge tone="info">Sage / Info</Badge>
          <Badge tone="warn">Butter / Warn</Badge>
          <Badge tone="accent">Accent</Badge>
          <Chip selected>Selected chip</Chip>
          <Chip>Default chip</Chip>
          <Avatar name="Chef Zainab" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card variant="butter">
            <div className="font-bold">Butter pastel card</div>
            <p className="text-sm font-medium mt-1">Soft two-tone surface, 32px radius.</p>
          </Card>
          <Card variant="sage">
            <div className="font-bold">Sage pastel card</div>
            <p className="text-sm font-medium mt-1">Pure black/white ink, zero shadows.</p>
          </Card>
          <Card variant="blush">
            <div className="font-bold">Blush pastel card</div>
            <p className="text-sm font-medium mt-1">Flat liquid gradient, tactile craft.</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Recipe title"
            placeholder="Lahori Karahi"
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
          />
          <Select
            label="Units"
            value={sampleSelect}
            onValueChange={setSampleSelect}
            options={[
              { value: "metric", label: "Metric (g, ml)" },
              { value: "desi", label: "Desi (katori, spoon)" },
            ]}
          />
          <Textarea label="Story note" placeholder="Grandmother's Sunday pot technique" />
          <div className="space-y-3 pt-2">
            <Checkbox label="Always show transcript" checked={checked} onCheckedChange={setChecked} />
            <Switch label="Hands-free cues" checked={switched} onCheckedChange={setSwitched} />
            <Slider
              label="Servings multiplier"
              min={1}
              max={8}
              value={[sliderVal]}
              onValueChange={(vals) => setSliderVal(vals[0] ?? 4)}
            />
          </div>
        </div>

        <Tabs
          defaultValue="overview"
          items={[
            { value: "overview", label: "Overview", content: <p>Tab panel content cleanly aligned.</p> },
            { value: "states", label: "Empty & Error", content: <EmptyState description="Flat waveform preview" /> },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <EmptyState title="No saved recipes" description="Recipes you bookmark appear here." />
          <ErrorState message="Could not load feed" onRetry={() => notify({ title: "Retried" })} />
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Open Dialog
          </Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Open Sheet
          </Button>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen} title="Dialog primitive">
          <p>Focus-trapped accessible modal.</p>
        </Dialog>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Sheet primitive">
          <p>Side panel on desktop, 28px rounded sheet on mobile.</p>
        </Sheet>
      </section>

      <section aria-labelledby="gallery-motion" className="space-y-5" data-testid="motion-demo-section">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="gallery-motion" className="type-h2 text-[color:var(--text)]">
            Motion System (Reveal · Scrub · Morph)
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <Switch
              label="Reduce motion preview"
              checked={effectiveReducedMotion}
              onCheckedChange={(v) => setReducedMotionOverride(v)}
            />
            <Switch label="Show FPS overlay" checked={showFps} onCheckedChange={setShowFps} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[reveal0, reveal1, reveal2].map((rev, idx) => (
            <motion.div
              key={idx}
              initial={rev.initial}
              whileInView={rev.whileInView}
              viewport={rev.viewport}
              transition={rev.transition}
              className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--cream)] p-5"
            >
              <div className="font-bold">Reveal item #{idx + 1}</div>
              <p className="text-sm font-medium mt-1">Stagger +{idx * 40}ms</p>
            </motion.div>
          ))}
        </div>

        <div
          ref={scrubRef}
          className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
        >
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>Scrub progress</span>
            <span className="tabular-nums">{Math.round(scrubProgress * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full origin-left rounded-full bg-[var(--accent)]"
              style={{ transform: `scaleX(${Math.max(0.05, scrubProgress)})` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <motion.button
            type="button"
            whileTap={pressable.whileTap}
            transition={pressable.transition}
            onClick={() => {
              pressable.triggerHaptic();
              setMorphExpanded((v) => !v);
            }}
            data-testid="motion-morph-pill"
            layout
            className={`ui-touch-target inline-flex items-center justify-center rounded-[var(--radius-pill)] border border-[var(--island-border)] bg-[var(--island)] text-[#FFFFFF] font-semibold ${
              morphExpanded ? "px-8 py-4 text-base" : "px-5 py-2.5 text-sm"
            }`}
          >
            <motion.span layout="position" transition={SPRING.island}>
              {morphExpanded ? "Morph expanded (tap to compact)" : "Morph pill"}
            </motion.span>
          </motion.button>
        </div>
      </section>

      <section className="space-y-6" data-testid="dev-ui-island-section">
        <div className="space-y-1">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.island.demoTitle}</h2>
          <p className="text-sm text-[color:var(--text)]">{copy.island.demoSubtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-idle",
                kind: "idle",
                data: { title: "Listening ready", badge: "Live" },
              });
            }}
          >
            Island Idle
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-timer",
                kind: "timer-running",
                data: {
                  title: "Simmer karahi",
                  remainingText: "04:32",
                  onPauseToggle: () => {},
                  onCancel: () => islandApi.end("demo-timer"),
                },
              });
            }}
          >
            Island Compact
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-audio",
                kind: "audio-playing",
                data: {
                  title: "Step 2 · Brown onions",
                  remainingText: "Step 2",
                  onPlayToggle: () => {},
                  onPrev: () => {},
                  onNext: () => {},
                },
              });
              islandApi.show({
                id: "demo-timer",
                kind: "timer-running",
                data: { title: "Onions", remainingText: "02:15", onPauseToggle: () => {} },
              });
            }}
          >
            Island Split
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-timer",
                kind: "timer-running",
                data: {
                  title: "Simmer karahi",
                  subtitle: "Medium flame",
                  remainingText: "04:32",
                  preferredSize: "medium",
                  onPauseToggle: () => {},
                  onCancel: () => islandApi.end("demo-timer"),
                },
              });
            }}
          >
            Island Medium
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-upload",
                kind: "progress",
                data: { title: "Uploading audio", progress: 68 },
              });
              islandApi.show({
                id: "demo-timer-2",
                kind: "timer-running",
                data: { title: "Garlic toast", remainingText: "01:45", onPauseToggle: () => {} },
              });
              islandApi.show({
                id: "demo-timer-1",
                kind: "timer-running",
                data: { title: "Tomatoes", remainingText: "04:10", preferredSize: "large", onPauseToggle: () => {} },
              });
            }}
          >
            Island Large
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              islandApi.clearAll();
              islandApi.show({
                id: "demo-alert",
                kind: "alert",
                data: {
                  title: copy.island.timerDoneLabel,
                  subtitle: "Simmer karahi finished",
                  onDismiss: () => {},
                },
              });
            }}
          >
            Island Alert
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              notify({
                title: "Saved to Cookbook",
                description: "Lahori Chicken Karahi",
                tone: "success",
                undoLabel: "Undo",
                onUndo: () => {},
              })
            }
          >
            Toast via useToast
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              for (const t of cycleTimersRef.current) clearTimeout(t);
              cycleTimersRef.current = [];
              islandApi.clearAll();
              islandApi.show({ id: "cyc-1", kind: "idle", data: { title: "Active", badge: "Live" } });
              cycleTimersRef.current.push(
                setTimeout(() => {
                  islandApi.clearAll();
                  islandApi.show({ id: "cyc-2", kind: "timer-running", data: { title: "Simmer", remainingText: "04:32" } });
                }, 120),
                setTimeout(() => {
                  islandApi.show({ id: "cyc-3", kind: "audio-playing", data: { title: "Voice guide", remainingText: "Step 2" } });
                }, 240),
                setTimeout(() => {
                  islandApi.expand("medium");
                }, 360),
                setTimeout(() => {
                  islandApi.expand("large");
                }, 480),
                setTimeout(() => {
                  islandApi.collapse();
                  islandApi.show({ id: "cyc-4", kind: "alert", data: { title: copy.island.timerDoneLabel, subtitle: "Simmer finished" } });
                }, 600),
              );
            }}
          >
            Cycle Island states
          </Button>
          <Button type="button" variant="ghost" onClick={() => islandApi.clearAll()}>
            Clear Island
          </Button>
        </div>
      </section>

      <section className="space-y-6" data-testid="dev-ui-voice-orb-section">
        <div className="space-y-1">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.voiceOrb.title}</h2>
          <p className="text-sm text-[color:var(--text)]">{copy.voiceOrb.subtitle}</p>
        </div>

        <div className="flex flex-col items-start gap-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:flex-row sm:items-center">
          <VoiceOrb
            size={160}
            state={orbState}
            level={orbLevel}
            forceFallback={orbForceFallback}
            showPrivacyCue
            onToggle={() => setOrbState((s) => (s === "listening" ? "idle" : "listening"))}
          />

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Voice orb state">
              {(["idle", "listening", "thinking", "speaking", "error"] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  variant={orbState === st ? "primary" : "secondary"}
                  aria-pressed={orbState === st}
                  onClick={() => setOrbState(st)}
                >
                  {copy.voiceOrb.states[st]}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!micCtrlRef.current) {
                    micCtrlRef.current = createMicLevelController();
                  }
                  setOrbState("listening");
                  micCtrlRef.current.startFixturePulse((lvl) => setOrbLevel(lvl), 1800);
                }}
              >
                {copy.voiceOrb.demoFixtureAudio}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  islandApi.clearAll();
                  islandApi.show({
                    id: "demo-voice-orb",
                    kind: "voice-listening",
                    data: {
                      title: copy.voiceOrb.title,
                      subtitle: copy.voiceOrb.states[orbState],
                      preferredSize: "large",
                      customContent: (
                        <div className="flex items-center justify-between gap-3">
                          <VoiceOrb
                            size={84}
                            state={orbState}
                            level={orbLevel}
                            forceFallback={orbForceFallback}
                            onToggle={() => islandApi.end("demo-voice-orb")}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-bold text-[#FFFFFF]">{copy.voiceOrb.states[orbState]}</div>
                            <p className="text-[11px] font-medium text-[#FFFFFF]/80">
                              {copy.voiceOrb.privacyNotice}
                            </p>
                          </div>
                        </div>
                      ),
                    },
                  });
                }}
              >
                {copy.voiceOrb.demoShowInIsland}
              </Button>

              <span data-testid="voice-orb-level" className="text-xs font-bold tabular-nums text-[color:var(--text)]">
                {`Level: ${orbLevel.toFixed(2)}`}
              </span>
            </div>

            <Switch
              label={copy.voiceOrb.demoForceFallback}
              checked={orbForceFallback}
              onCheckedChange={setOrbForceFallback}
            />
          </div>
        </div>
      </section>

      <section className="space-y-6" data-testid="dev-ui-delight-section">
        <div className="space-y-1">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.delight.sectionTitle}</h2>
          <p className="text-sm text-[color:var(--text)]">{copy.delight.sectionSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <ReceiptPrint
              listId="demo-list"
              listTitle="Friday Karahi Shop"
              playKey={receiptPlayKey}
              items={[
                { id: "1", quantity: "500", unit: "g", name: "Chicken" },
                { id: "2", quantity: "4", unit: "pc", name: "Tomatoes" },
                { id: "3", quantity: "2", unit: "tbsp", name: "Ginger paste" },
                { id: "4", quantity: "1", unit: "tbsp", name: "Cumin seeds" },
                { id: "5", quantity: "1", unit: "tsp", name: "Red chili" },
                { id: "6", quantity: "3", unit: "pc", name: "Green chilies" },
                { id: "7", quantity: "1", unit: "bunch", name: "Fresh coriander" },
                { id: "8", quantity: "2", unit: "tbsp", name: "Ghee" },
                { id: "9", quantity: "1", unit: "tsp", name: "Salt" },
              ]}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReceiptPlayKey((k) => k + 1);
                triggerReceiptPrint({
                  listId: "demo-list",
                  listTitle: "Friday Karahi Shop",
                  items: [
                    { id: "1", quantity: "500", unit: "g", name: "Chicken" },
                    { id: "2", quantity: "4", unit: "pc", name: "Tomatoes" },
                    { id: "3", quantity: "2", unit: "tbsp", name: "Ginger paste" },
                    { id: "4", quantity: "1", unit: "tbsp", name: "Cumin seeds" },
                    { id: "5", quantity: "1", unit: "tsp", name: "Red chili" },
                    { id: "6", quantity: "3", unit: "pc", name: "Green chilies" },
                    { id: "7", quantity: "1", unit: "bunch", name: "Fresh coriander" },
                    { id: "8", quantity: "2", unit: "tbsp", name: "Ghee" },
                    { id: "9", quantity: "1", unit: "tsp", name: "Salt" },
                  ],
                });
              }}
            >
              {copy.delight.demoReceiptCta}
            </Button>
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <PolaroidDevelop
                src="/favicon.ico"
                alt="Lahori Chicken Karahi"
                caption="Lahori Chicken Karahi"
                tiltDeg={-2}
                draggable
                developKey={polaroidKey}
              />
            </div>
            <Button type="button" variant="secondary" onClick={() => setPolaroidKey((k) => k + 1)}>
              {copy.delight.demoPolaroidCta}
            </Button>
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <SpiceJar
              totalCooks={spiceCooks}
              playPinch={spicePinchKey > 0}
              pinchKey={spicePinchKey}
            />
            <div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSpiceCooks((c) => c + 1);
                  setSpicePinchKey((k) => k + 1);
                }}
              >
                {copy.delight.spiceJarPinchCta}
              </Button>
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <StickerPeel
              id="demo-milestone"
              title="First 10 cooks"
              subtitle={copy.delight.stickerPeeledLabel}
              tone="sage"
              peeled={stickerPeeled}
              onPeel={() => setStickerPeeled(true)}
            />
            <div>
              <Button type="button" variant="ghost" onClick={() => setStickerPeeled(false)}>
                {copy.delight.demoStickerCta}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4" data-testid="dev-ui-reorder-section">
        <div className="space-y-1">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.reorder.sectionTitle}</h2>
          <p className="text-sm text-[color:var(--text)]">{copy.reorder.sectionSubtitle}</p>
        </div>

        <ReorderList
          dataTestId="demo-reorder-list"
          listLabel={copy.reorder.sectionTitle}
          items={orderedDemoItems}
          getId={(item) => item.id}
          getLabel={(item) => item.title}
          onReorder={(next) => setDemoOrder(next.map((item) => item.id))}
          itemClassName="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4"
          renderItem={(item, idx, controls) => (
            <>
              <div className="flex items-center gap-3">
                {controls.dragHandle}
                <div>
                  <div className="text-sm font-bold text-[color:var(--text)]">
                    {`${idx + 1}. ${item.title}`}
                  </div>
                  <div className="text-xs font-medium text-[color:var(--text)]">
                    {item.detail}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {controls.moveUpButton}
                {controls.moveDownButton}
              </div>
            </>
          )}
        />
      </section>

      <DevFpsOverlay enabled={showFps} />
    </main>
  );
}
