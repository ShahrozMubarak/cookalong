"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import Link from "next/link";
import { Camera } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, Input, Textarea, useToast } from "@cookalong/ui";
import { delightBudget, PolaroidDevelop, SpiceJar } from "@/components/delight";
import { analyticsClient } from "@/lib/analytics";
import { island } from "@/lib/island";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";
import { recipeKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

interface PairingItem {
  recipe: {
    id: string;
    slug: string;
    title: string;
    total_min: number;
    creator: { display_name: string };
  };
  reasons?: string[];
}

export function CookingCompletionView({
  recipe,
  onCookAgain,
}: {
  recipe: MockRecipeDetail;
  onCookAgain: () => void;
}) {
  const { notify } = useToast();
  const { status: sessionStatus } = useSession();
  const reducedMotion = useReducedMotionPolicy();

  const [rating, setRating] = useState(5);
  const [note, setNote] = useState("");
  const [tweaksText, setTweaksText] = useState("");
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pinchAllowed, setPinchAllowed] = useState(false);

  useEffect(() => {
    setPinchAllowed(delightBudget.claim(`complete:${recipe.id}`, "spice-jar"));
    island.show({
      id: `cook-complete-${recipe.id}`,
      kind: "toast",
      data: {
        title: copy.cooking.completedTitle,
        subtitle: recipe.title,
        tone: "success",
        autoDismissMs: 3600,
      },
    });
  }, [recipe.id, recipe.title]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const pairsQuery = useQuery({
    queryKey: recipeKeys.pairsWell(recipe.id),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipe.id)}/pairs-well-with?limit=4`,
        { credentials: "include" },
      );
      if (!res.ok) return { data: [] as PairingItem[] };
      return (await res.json()) as { data: PairingItem[] };
    },
  });

  const postCookMutation = useMutation({
    mutationFn: async () => {
      const tweaks = tweaksText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/cooked`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          rating,
          note: note.trim(),
          tweaks,
          photo_media_id: photoName ? "99000000-0000-4000-8000-000000000001" : null,
        }),
      });
      if (!res.ok) throw new Error("Failed to submit cook post");
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      notify({ title: copy.cooking.cookPostSubmitted, tone: "success" });
    },
    onError: () => {
      notify({ title: copy.errors.unknown, tone: "error" });
    },
  });

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhotoName(file ? file.name : null);
    if (!file) {
      setPhotoPreviewUrl(null);
      return;
    }
    const url =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'/>";
    setPhotoPreviewUrl(url);
  };

  const handleSaveRecipe = async () => {
    if (sessionStatus !== "authed") {
      notify({ title: "Log in to save this recipe to your library.", tone: "info" });
      return;
    }
    const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/save`, {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
    if (res?.ok) {
      setSaved((s) => !s);
      void analyticsClient.track({ kind: "save", recipeId: recipe.id });
    }
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/r/${recipe.slug}` : `/r/${recipe.slug}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title: recipe.title, url }).catch(() => undefined);
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    void analyticsClient.track({ kind: "share", recipeId: recipe.id });
    notify({ title: "Recipe link copied.", tone: "info" });
  };

  return (
    <main className="mx-auto max-w-2xl px-6 pb-10 pt-24 space-y-8 bg-[var(--canvas)] text-[color:var(--text)]">
      <section
        aria-label={copy.cooking.completedTitle}
        className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2.5">
            <h1 className="type-h1 text-[color:var(--text)]">
              Nice <span className="rv-hl-tomato">cook!</span>
            </h1>
            <span className="inline-flex items-center rounded-full bg-[var(--cream)] px-3.5 py-1 text-xs font-extrabold text-[var(--ink)]">
              {recipe.title}
            </span>
          </div>
          <SpiceJar totalCooks={11} playPinch={pinchAllowed} size={88} />
        </div>

        <form
          className="space-y-5 pt-5 border-t border-[var(--border)]"
          onSubmit={(e) => {
            e.preventDefault();
            postCookMutation.mutate();
          }}
        >
          <div className="space-y-2.5">
            <span className="block text-sm font-extrabold">{copy.cooking.ratingLabel}</span>
            <div role="group" aria-label={copy.cooking.ratingLabel} className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((stars) => {
                const filled = stars <= rating;
                const selected = rating === stars;
                return (
                  <button
                    key={stars}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRating(stars)}
                    className={`inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-extrabold transition-all duration-150 ${
                      selected
                        ? "bg-[var(--ink)] text-[var(--ink-inverse)] shadow-sm"
                        : filled
                          ? "bg-[var(--butter)] text-[var(--butter-text,#6B4E08)]"
                          : "bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--butter)]"
                    }`}
                  >
                    <motion.span
                      animate={
                        reducedMotion
                          ? undefined
                          : filled
                            ? { scale: 1.06 }
                            : { scale: 0.96 }
                      }
                      transition={SPRING.snappy}
                      className="inline-flex items-center gap-1 tabular-nums"
                    >
                      {`${stars} ★`}
                    </motion.span>
                  </button>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Cook note"
            placeholder={copy.cooking.notePlaceholder}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <Input
            label="Tweaks"
            placeholder={copy.cooking.tweaksPlaceholder}
            value={tweaksText}
            onChange={(e) => setTweaksText(e.target.value)}
          />

          <div className="flex flex-col items-start gap-2">
            <label
              htmlFor="cook-dish-photo"
              className="rv-liquid-pill inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-bold text-[var(--ink)]"
            >
              <Camera className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>{photoName ? `Photo: ${photoName}` : copy.cooking.addDishPhoto}</span>
            </label>
            <input
              id="cook-dish-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="sr-only"
            />
            {photoPreviewUrl ? (
              <div className="pt-2">
                <PolaroidDevelop
                  src={photoPreviewUrl}
                  alt={photoName ?? copy.cooking.addDishPhoto}
                  caption={note.trim() || recipe.title}
                  developKey={photoName ?? photoPreviewUrl}
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={postCookMutation.isPending}
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-transform hover:scale-[1.02] active:scale-[0.97] disabled:opacity-50"
            >
              {copy.cooking.submitCookPost}
            </button>
            {submitted ? <Badge tone="info">Shared</Badge> : null}
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[var(--border)]">
          <button
            type="button"
            aria-pressed={saved}
            onClick={() => void handleSaveRecipe()}
            className={`inline-flex min-h-[42px] items-center rounded-full px-4 text-sm font-bold transition-colors ${
              saved
                ? "bg-[var(--basil)] text-[var(--basil-text,#225430)]"
                : "bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--basil)]"
            }`}
          >
            {saved ? copy.recipe.saved : copy.cooking.saveRecipe}
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="rv-liquid-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-sm font-bold text-[var(--ink)]"
          >
            {copy.cooking.shareRecipe}
          </button>
          <Button type="button" onClick={onCookAgain}>
            {copy.cooking.cookAgain}
          </Button>
          <Link
            href={`/r/${recipe.slug}`}
            className="inline-flex min-h-[42px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)] transition-colors hover:bg-[var(--cream)]"
          >
            {copy.cooking.backToRecipe}
          </Link>
        </div>
      </section>

      {(pairsQuery.data?.data?.length ?? 0) > 0 ? (
        <section aria-label={copy.cooking.pairsWellHeading} className="border border-[var(--ui-border)] p-4 space-y-3">
          <h2 className="text-base font-semibold">{copy.cooking.pairsWellHeading}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {pairsQuery.data!.data.map((item) => (
              <li key={item.recipe.id} className="border border-[var(--ui-border)] p-3 text-sm space-y-1">
                <Link href={`/r/${item.recipe.slug}`} className="font-medium underline">
                  {item.recipe.title}
                </Link>
                <div className="text-xs text-[var(--ui-muted)]">
                  {`${item.recipe.creator.display_name} · ${item.recipe.total_min} min`}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
