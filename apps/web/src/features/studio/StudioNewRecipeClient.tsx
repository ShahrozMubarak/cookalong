"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  Check,
  ImagePlus,
  Mic,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { copy } from "@cookalong/config";
import { Button, Input, Textarea, useToast } from "@cookalong/ui";
import { COOKING_STEP_IMAGES } from "@/lib/recipeMedia";
import { AudioRecorderWidget } from "./media/AudioRecorderWidget";

const PRESET_COVERS = [
  { label: "Karahi", src: "/images/recipes/lahori-chicken-karahi.png" },
  { label: "Biryani", src: "/images/recipes/grand-20-step-biryani.png" },
  { label: "Chai", src: "/images/recipes/masala-chai-single-step.png" },
  { label: "Butter Chicken", src: "/images/recipes/ai-illustrated-butter-chicken.png" },
] as const;

export function StudioNewRecipeClient() {
  const router = useRouter();
  const { notify } = useToast();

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
      notify({ title: "Recipe saved", tone: "success" });
      router.push(`/studio/recipes/${created.id}/edit`);
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-extrabold tracking-[-0.035em] text-[color:var(--text)]">
          Upload recipe
        </h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || createMutation.isPending) return;
          createMutation.mutate();
        }}
        className="space-y-12"
      >
        {/* 1. Audio Upload from Gallery / Files or Mic Record (YouTube-style top dropzone) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[color:var(--text)]">1. Cooking audio</h2>
            <button
              type="button"
              onClick={() => setShowRecorder((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
            >
              <Mic className="h-4 w-4" />
              <span>{showRecorder ? "Hide recorder" : "Record voice instead"}</span>
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[var(--border-hover)] bg-[var(--surface)] px-6 py-10 text-center transition-colors hover:border-[var(--ink)]">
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

        {/* 2. Title & Summary */}
        <section className="space-y-5">
          <h2 className="text-lg font-bold text-[color:var(--text)]">2. Title &amp; summary</h2>
          <Input
            label="Recipe title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sunday Lahori Karahi"
            required
          />
          <Textarea
            label="Summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="What makes this dish special?"
          />
        </section>

        {/* 3. Cover Image from Gallery or Preset */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[color:var(--text)]">3. Cover photo</h2>
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]">
              <ImagePlus className="h-4 w-4" />
              <span>Upload from gallery</span>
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
        </section>

        {/* 4. Ingredients & Steps (Simple single-scroll list) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[color:var(--text)]">4. Ingredients</h2>
            <button
              type="button"
              onClick={() => setIngredients((prev) => [...prev, ""])}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3.5 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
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
                    setIngredients((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  placeholder={`Ingredient ${idx + 1} (e.g. 4 ripe tomatoes)`}
                  className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[color:var(--text)]"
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

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[color:var(--text)]">5. Steps</h2>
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3.5 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--cream)]"
            >
              <Plus className="h-4 w-4" />
              <span>Add step</span>
            </button>
          </div>
          <div className="space-y-4">
            {steps.map((step, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={step.image}
                  alt={`Step ${idx + 1}`}
                  className="aspect-video w-full shrink-0 rounded-xl object-cover sm:w-32"
                />
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item)),
                    )
                  }
                  placeholder={`Step ${idx + 1} instruction`}
                  className="min-h-[46px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-medium text-[color:var(--text)]"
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

        {/* Single Focal Submit */}
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            type="submit"
            variant="primary"
            disabled={!title.trim() || createMutation.isPending}
            className="min-h-[50px] !px-8 text-base"
          >
            {createMutation.isPending ? "Saving..." : "Continue to publish"}
          </Button>
        </div>
      </form>
    </main>
  );
}
