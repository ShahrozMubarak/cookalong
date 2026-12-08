/**
 * Computes lowercase SHA-256 hex digest using WebCrypto SubtleCrypto.
 */
export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("SubtleCrypto is unavailable for integrity verification.");
  }
  const view = new Uint8Array(buffer);
  const currentRealmBytes = new Uint8Array(view.length);
  currentRealmBytes.set(view);
  const digest = await subtle.digest("SHA-256", currentRealmBytes);
  const bytes = new Uint8Array(digest);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}
