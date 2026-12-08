"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, useToast } from "@cookalong/ui";
import { PolaroidDevelop } from "@/components/delight";
import { recipeKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import { uploadImageStub } from "@/lib/uploadStub";

export function CookPostComposer({
  recipeId,
  recipeSlug,
}: {
  recipeId: string;
  recipeSlug: string;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { status: sessionStatus } = useSession();

  const [rating, setRating] = useState(5);
  const [note, setNote] = useState("");
  const [tweaksInput, setTweaksInput] = useState("");
  const [photoMediaId, setPhotoMediaId] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  if (sessionStatus !== "authed") {
    return (
      <div className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span>{copy.social.cookPostHeading}</span>
        <Link
          href={`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${recipeSlug}`)}`}
          className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
        >
          {copy.nav.login}
        </Link>
      </div>
    );
  }

  const handlePhotoChange = async (file: File | undefined) => {
    setPhotoError(null);
    if (!file) {
      setPhotoMediaId(null);
      setPhotoPreviewUrl(null);
      return;
    }
    const result = await uploadImageStub(file);
    if (!result.ok) {
      setPhotoError(result.error);
      setPhotoMediaId(null);
      setPhotoPreviewUrl(null);
      return;
    }
    setPhotoMediaId(result.mediaId);
    const nextUrl =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'/>";
    setPhotoPreviewUrl(nextUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const tweaks = tweaksInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipeId)}/cooked`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          rating,
          note: note.trim(),
          tweaks,
          ...(photoMediaId ? { photo_media_id: photoMediaId } : {}),
        }),
      });
      if (!res.ok) {
        notify({ title: copy.errors.unknown, tone: "error" });
        return;
      }
      setNote("");
      setTweaksInput("");
      setPhotoMediaId(null);
      setPhotoPreviewUrl(null);
      notify({ title: copy.social.cookPostSaved, tone: "success" });
      await queryClient.invalidateQueries({ queryKey: [...recipeKeys.detail(recipeId), "cooked"] });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="border border-[var(--ui-border)] p-4 space-y-3 text-sm">
      <h3 className="font-semibold">{copy.social.cookPostHeading}</h3>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={copy.social.ratingLabel}>
        <span className="text-xs text-[var(--ui-muted)]">{copy.social.ratingLabel}:</span>
        {[1, 2, 3, 4, 5].map((star) => (
          <Button
            key={star}
            type="button"
            variant={rating === star ? "primary" : "secondary"}
            aria-pressed={rating === star}
            onClick={() => setRating(star)}
          >
            {`${star} ★`}
          </Button>
        ))}
      </div>

      <textarea
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={copy.social.notePlaceholder}
        className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
      />

      <input
        type="text"
        value={tweaksInput}
        onChange={(e) => setTweaksInput(e.target.value)}
        placeholder={copy.social.tweaksPlaceholder}
        className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
      />

      <div className="space-y-1">
        <label className="block text-xs font-medium">
          <span>{copy.social.photoLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block mt-1 text-xs"
            onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
          />
        </label>
        {photoError ? (
          <p role="alert" className="text-xs text-red-600">
            {photoError}
          </p>
        ) : null}
        {photoMediaId ? (
          <p className="text-xs text-[var(--ui-muted)]">{`Photo attached (${photoMediaId.slice(0, 8)}…)`}</p>
        ) : null}
        {photoPreviewUrl ? (
          <div className="pt-2">
            <PolaroidDevelop
              src={photoPreviewUrl}
              alt={copy.social.photoLabel}
              caption={note.trim() || copy.delight.polaroidCaptionFallback}
              developKey={photoMediaId ?? photoPreviewUrl}
            />
          </div>
        ) : null}
      </div>

      <Button type="submit" disabled={submitting}>
        {copy.social.submitCookPost}
      </Button>
    </form>
  );
}
