"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Mic,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { copy } from "@cookalong/config";
import { Input, Textarea, useToast } from "@cookalong/ui";
import { COOKING_STEP_IMAGES } from "@/lib/recipeMedia";
import { AudioRecorderWidget } from "./media/AudioRecorderWidget";

type WizardStep = 1 | 2 | 3 | 4;

const WIZARD_LABELS: Record<WizardStep, string> = {
  1: "Audio",
  2: "Dish & cover",
  3: "Ingredients",
  4: "Steps & publish",
};

const PRESET_COVERS = [
  { label: "Tagliatelle", src: "/images/recipes/truffle-tagliatelle.jpg" },
  { label: "Risotto", src: "/images/recipes/saffron-risotto.jpg" },
  { label: "Miso Salmon", src: "/images/recipes/miso-glazed-salmon.jpg" },
  { label: "Matcha Tiramisu", src: "/images/recipes/matcha-tiramisu.jpg" },
] as const;

export function StudioNewRecipeClient() {
  const router = useRouter();
  const { notify } = useToast();

  const [wizardStep, setWizardStep] = useState<WizardStep>(1);

  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [showRecorder, setShowRecorder] = useState(false);

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [coverUrl, setCoverUrl] = useState<string>(PRESET_COVERS[0].src);

  const [ingredients, setIngredients] = useState<string[]>([""]);
  const [steps, setSteps] = useState<Array<{ title: string; image: string }>>([
    { title: "", image: COOKING_STEP_IMAGES[0]!.src },
  ]);

  const step1Ready = Boolean(audioFileName);
  const step2Ready = title.trim().length >= 3;
  const step3Ready = ingredients.some((item) => item.trim().length > 0);
  const step4Ready = steps.some((item) => item.title.trim().length > 0);

  const currentStepReady =
    wizardStep === 1
      ? step1Ready
      : wizardStep === 2
        ? step2Ready
        : wizardStep === 3
          ? step3Ready
          : step4Ready;

  const handleAudioPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFileName(file.name);
    if (typeof URL.createObjectURL === "function") {
      setAudioPreviewUrl(URL.createObjectURL(file));
    }
    notify({ title: `Audio added: ${file.name}`, tone: "success" });
  };

  const handleCoverPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (typeof URL.createObjectURL === "function") {
      setCoverUrl(URL.createObjectURL(file));
    }
    notify({ title: `Cover photo added: ${file.name}`, tone: "success" });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to create recipe.");
      return (await res.json()) as { id: string; slug?: string };
    },
    onSuccess: (created) => {
      notify({ title: "Recipe published", tone: "success" });
      router.push(`/studio/recipes/${created.id}/edit`);
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const handleAdvance = () => {
    if (!currentStepReady) return;
    if (wizardStep < 4) {
      setWizardStep((s) => (s + 1) as WizardStep);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-[-0.035em] text-[color:var(--text)]">
            Upload <span className="rv-hl-tomato">recipe</span>
          </h1>
          <span
            data-testid="upload-step-indicator"
            className="text-sm font-bold tabular-nums text-[color:var(--text)]"
          >
            Step {wizardStep} of 4 · {WIZARD_LABELS[wizardStep]}
          </span>
        </div>

        {/* Non-clickable progress bar so steps stay strictly gated */}
        <div
          aria-hidden="true"
          className="grid grid-cols-4 gap-2"
        >
          {([1, 2, 3, 4] as const).map((idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                idx <= wizardStep ? "bg-[var(--accent)]" : "bg-[var(--border)]"
              }`}
            />
          ))}
        </div>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (wizardStep < 4) {
            handleAdvance();
            return;
          }
          if (!step4Ready || createMutation.isPending) return;
          createMutation.mutate();
        }}
        className="space-y-8"
      >
        {wizardStep === 1 ? (
          <section aria-label="Cooking audio" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[color:var(--text)]">
                Add cooking audio
              </h2>
              <button
                type="button"
                onClick={() => setShowRecorder((v) => !v)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
              >
                <Mic className="h-4 w-4" />
                <span>{showRecorder ? "Hide recorder" : "Record voice"}</span>
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[var(--border-hover)] bg-[var(--surface)] px-6 py-12 text-center transition-colors hover:border-[var(--ink)]">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cream)] text-[var(--ink)]">
                <Upload className="h-5 w-5" />
              </span>
              <span className="text-base font-bold text-[color:var(--text)]">
                {audioFileName ? audioFileName : "Choose cooking audio from files"}
              </span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioPick}
                className="sr-only"
              />
            </label>

            {audioPreviewUrl ? (
              <audio controls src={audioPreviewUrl} className="w-full" />
            ) : null}

            {showRecorder ? (
              <div className="pt-2">
                <AudioRecorderWidget
                  stepId="draft-step-1"
                  stepLabel="Voice guide"
                  onUploaded={(mediaId) => {
                    setAudioFileName(`Voice recording (${mediaId.slice(0, 6)})`);
                    setShowRecorder(false);
                  }}
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {wizardStep === 2 ? (
          <section aria-label="Dish details and cover photo" className="space-y-6">
            <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[color:var(--text)]">
              Dish details
            </h2>
            <Input
              label="Recipe title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Truffle Mushroom Tagliatelle"
              required
            />
            <Textarea
              label="Summary"
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short note (optional)"
            />

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-[color:var(--text)]">Cover photo</span>
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]">
                  <ImagePlus className="h-4 w-4" />
                  <span>Upload photo</span>
                  <input type="file" accept="image/*" onChange={handleCoverPick} className="sr-only" />
                </label>
              </div>

              <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--cream)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl} alt="Recipe cover preview" className="aspect-video w-full object-cover" />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PRESET_COVERS.map((preset) => {
                  const selected = coverUrl === preset.src;
                  return (
                    <button
                      key={preset.src}
                      type="button"
                      onClick={() => setCoverUrl(preset.src)}
                      className={`relative overflow-hidden rounded-2xl border-2 text-left transition-all ${
                        selected ? "border-[var(--ink)]" : "border-transparent opacity-80 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preset.src} alt={preset.label} className="aspect-video w-full object-cover" />
                      {selected ? (
                        <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--ink-inverse)]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {wizardStep === 3 ? (
          <section aria-label="Ingredients" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[color:var(--text)]">
                Ingredients
              </h2>
              <button
                type="button"
                onClick={() => setIngredients((prev) => [...prev, ""])}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
              >
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </button>
            </div>
            <div className="space-y-3">
              {ingredients.map((val, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={val}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item)),
                      )
                    }
                    placeholder={`Ingredient ${idx + 1} (e.g. 200g fresh pasta)`}
                    className="min-h-[48px] flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[color:var(--text)]"
                  />
                  {ingredients.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Remove ingredient"
                      onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--cream)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {wizardStep === 4 ? (
          <section aria-label="Cooking steps" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[color:var(--text)]">
                Steps
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    {
                      title: "",
                      image: COOKING_STEP_IMAGES[prev.length % COOKING_STEP_IMAGES.length]!.src,
                    },
                  ])
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
              >
                <Plus className="h-4 w-4" />
                <span>Add step</span>
              </button>
            </div>
            <div className="space-y-4">
              {steps.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={`Step ${idx + 1}`}
                    className="aspect-video w-full shrink-0 rounded-xl object-cover sm:w-32"
                  />
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row)),
                      )
                    }
                    placeholder={`Step ${idx + 1} instruction`}
                    className="min-h-[48px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-medium text-[color:var(--text)]"
                  />
                  {steps.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Remove step"
                      onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--cream)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-6">
          {wizardStep > 1 ? (
            <button
              type="button"
              onClick={() => setWizardStep((s) => (s - 1) as WizardStep)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[color:var(--text)] hover:bg-[var(--cream)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          ) : (
            <span />
          )}

          {wizardStep < 4 ? (
            <button
              type="button"
              data-testid="upload-next-btn"
              disabled={!currentStepReady}
              onClick={handleAdvance}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[var(--accent)] px-8 text-base font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-colors hover:bg-[var(--accent-press)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              <span>Next</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              data-testid="upload-publish-btn"
              disabled={!step4Ready || createMutation.isPending}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[var(--accent)] px-8 text-base font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-colors hover:bg-[var(--accent-press)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              <span>{createMutation.isPending ? "Publishing..." : "Publish recipe"}</span>
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
