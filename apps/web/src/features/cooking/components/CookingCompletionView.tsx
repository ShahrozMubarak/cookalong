"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import Link from "next/link";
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
    <main className="mx-auto max-w-2xl p-6 space-y-8 bg-[var(--canvas)] text-[color:var(--text)]">
      <section
        aria-label={copy.cooking.completedTitle}
        className="rounded-[var(--radius-card)] bg-[var(--surface)] p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="type-h1 text-[color:var(--text)]">{copy.cooking.completedTitle}</h1>
            <p className="text-sm font-semibold text-[color:var(--text)]">{`${recipe.title} · ${copy.cooking.completedSubtitle}`}</p>
          </div>
          <SpiceJar totalCooks={11} playPinch={pinchAllowed} size={88} />
        </div>

        <form
          className="space-y-4 pt-4 border-t border-[var(--border)]"
          onSubmit={(e) => {
            e.preventDefault();
            postCookMutation.mutate();
          }}
        >
          <div className="space-y-2">
            <span className="block text-sm font-bold">{copy.cooking.ratingLabel}</span>
            <div role="group" aria-label={copy.cooking.ratingLabel} className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((stars) => {
                const filled = stars <= rating;
                return (
                  <Button
                    key={stars}
                    type="button"
                    variant={rating === stars ? "primary" : "secondary"}
                    aria-pressed={rating === stars}
                    onClick={() => setRating(stars)}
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
                  </Button>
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

          <div className="flex flex-col gap-1">
            <label htmlFor="cook-dish-photo" className="text-sm font-medium">
              {copy.cooking.addDishPhoto}
            </label>
            <input
              id="cook-dish-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="text-sm"
            />
            {photoName ? <Badge>{photoName}</Badge> : null}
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
            <Button type="submit" disabled={postCookMutation.isPending}>
              {copy.cooking.submitCookPost}
            </Button>
            {submitted ? <Badge tone="info">Shared</Badge> : null}
          </div>
        </form>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--ui-border)]">
          <Button type="button" variant="secondary" aria-pressed={saved} onClick={() => void handleSaveRecipe()}>
            {saved ? copy.recipe.saved : copy.cooking.saveRecipe}
          </Button>
          <Button type="button" variant="secondary" onClick={() => void handleShare()}>
            {copy.cooking.shareRecipe}
          </Button>
          <Button type="button" onClick={onCookAgain}>
            {copy.cooking.cookAgain}
          </Button>
          <Link
            href={`/r/${recipe.slug}`}
            className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-4 text-sm font-medium"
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
