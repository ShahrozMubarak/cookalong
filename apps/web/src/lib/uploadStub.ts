"use client";

import { copy } from "@cookalong/config";

export const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface UploadStubResult {
  ok: true;
  mediaId: string;
}

export interface UploadStubError {
  ok: false;
  error: string;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return copy.social.invalidPhotoType;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return copy.social.photoTooLarge;
  }
  return null;
}

/**
 * Stage 13 lightweight upload stub for dish photos & avatars (replaced by full Stage 18 upload manager).
 */
export async function uploadImageStub(file: File): Promise<UploadStubResult | UploadStubError> {
  const validationError = validateImageFile(file);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const res = await fetch("/api/v1/media/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      kind: "image",
      mime: file.type,
      bytes: file.size,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: copy.errors.unknown };
  }
  const data = (await res.json()) as { media_id: string };
  await fetch(`/api/v1/media/${encodeURIComponent(data.media_id)}/complete`, {
    method: "POST",
    credentials: "include",
  }).catch(() => undefined);

  return { ok: true, mediaId: data.media_id };
}
