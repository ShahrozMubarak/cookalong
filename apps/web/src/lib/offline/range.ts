export const OFFLINE_MEDIA_CACHE = "cookalong-offline-media-v1";
export const OFFLINE_PAGES_CACHE = "cookalong-offline-pages-v1";
export const OFFLINE_API_CACHE = "cookalong-recipe-api-v1";

/**
 * Parses an HTTP `Range: bytes=...` header against a known entity byte length.
 * Returns null if missing, malformed, multi-range, or outside `[0, totalBytes - 1]`.
 */
export function parseByteRange(
  rangeHeader: string | null | undefined,
  totalBytes: number,
): { start: number; end: number } | null {
  if (!rangeHeader || totalBytes <= 0) return null;
  const trimmed = rangeHeader.trim();
  if (!trimmed.toLowerCase().startsWith("bytes=")) return null;
  const spec = trimmed.slice(6).trim();
  if (!spec || spec.includes(",")) return null;

  const dashIdx = spec.indexOf("-");
  if (dashIdx === -1) return null;
  const startStr = spec.slice(0, dashIdx).trim();
  const endStr = spec.slice(dashIdx + 1).trim();

  if (startStr === "") {
    if (!/^\d+$/.test(endStr)) return null;
    const suffixLen = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return null;
    const start = Math.max(0, totalBytes - suffixLen);
    return { start, end: totalBytes - 1 };
  }

  if (!/^\d+$/.test(startStr)) return null;
  const start = Number.parseInt(startStr, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalBytes) return null;

  if (endStr === "") {
    return { start, end: totalBytes - 1 };
  }
  if (!/^\d+$/.test(endStr)) return null;
  const rawEnd = Number.parseInt(endStr, 10);
  if (!Number.isFinite(rawEnd) || rawEnd < start) return null;
  const end = Math.min(totalBytes - 1, rawEnd);
  return { start, end };
}

/**
 * Builds an HTTP 206 Partial Content (or 416 / 200) Response from a cached full response.
 * Required for Safari/iOS and Chrome offline HTML5 audio seeking and playback.
 */
export async function createRangeResponse(
  cachedResponse: Response,
  rangeHeader: string | null | undefined,
): Promise<Response> {
  const contentType = cachedResponse.headers.get("content-type") || "application/octet-stream";
  const buffer = await cachedResponse.arrayBuffer();
  const totalBytes = buffer.byteLength;

  if (!rangeHeader) {
    return new Response(buffer, {
      status: 200,
      statusText: "OK",
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(totalBytes),
        "Accept-Ranges": "bytes",
      },
    });
  }

  const parsed = parseByteRange(rangeHeader, totalBytes);
  if (!parsed) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: {
        "Content-Range": `bytes */${totalBytes}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  const sliced = buffer.slice(parsed.start, parsed.end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": contentType,
      "Content-Range": `bytes ${parsed.start}-${parsed.end}/${totalBytes}`,
      "Content-Length": String(sliced.byteLength),
      "Accept-Ranges": "bytes",
    },
  });
}
