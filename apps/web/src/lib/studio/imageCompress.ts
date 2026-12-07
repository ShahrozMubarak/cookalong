export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

export interface MediaValidationResult {
  ok: boolean;
  error?: string;
}

export function validateMediaFile(
  file: Pick<File, "type" | "size" | "name">,
  kind: "image" | "audio",
): MediaValidationResult {
  if (!file || file.size <= 0) {
    return { ok: false, error: "Selected file is empty." };
  }
  const normalizedMime = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (kind === "image") {
    if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
      return { ok: false, error: "Unsupported image format. Use JPEG, PNG, or WebP." };
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return { ok: false, error: "Image must be 15 MB or smaller." };
    }
  } else {
    if (!ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
      return { ok: false, error: "Unsupported audio format. Use WebM, MP4, MP3, WAV, or OGG." };
    }
    if (file.size > MAX_AUDIO_BYTES) {
      return { ok: false, error: "Audio clip must be 50 MB or smaller." };
    }
  }
  return { ok: true };
}

export async function compressImageBeforeUpload(
  file: File,
  maxDimension = 2048,
): Promise<Blob> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }
  if (typeof URL.createObjectURL !== "function") {
    return file;
  }
  try {
    const imgUrl = URL.createObjectURL(file);
    const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);
    if (!loaded || !loaded.naturalWidth || !loaded.naturalHeight) {
      return file;
    }
    const longest = Math.max(loaded.naturalWidth, loaded.naturalHeight);
    if (longest <= maxDimension) {
      return file;
    }
    const scale = maxDimension / longest;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(loaded.naturalWidth * scale);
    canvas.height = Math.round(loaded.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(loaded, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, file.type === "image/png" ? "image/png" : "image/jpeg", 0.88),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}
