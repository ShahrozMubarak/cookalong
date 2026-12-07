import { copy } from "@cookalong/config";

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  request_id?: string;
  errors?: Array<{ field?: string; message?: string }>;
  fieldErrors?: Record<string, string>;
}

export type MappedErrorKind =
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "payload_too_large"
  | "rate_limited"
  | "quota_exceeded"
  | "unavailable"
  | "offline"
  | "unknown";

export interface MappedError {
  kind: MappedErrorKind;
  message: string;
  fieldErrors?: Record<string, string>;
  retryAfter?: number;
  action?: "login" | "refresh" | "open_credits" | "retry" | "view_downloads";
  requestId?: string;
}

export interface MapApiErrorInput {
  status?: number;
  problem?: ApiProblem | null;
  retryAfterHeader?: string | null;
  error?: unknown;
  isOnline?: boolean;
}

function parseRetryAfter(raw?: string | null): number | undefined {
  if (!raw) return undefined;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) return Math.ceil(secs);
  return undefined;
}

function extractFieldErrors(problem?: ApiProblem | null): Record<string, string> | undefined {
  if (!problem) return undefined;
  const out: Record<string, string> = {};
  if (problem.fieldErrors) {
    for (const [k, v] of Object.entries(problem.fieldErrors)) {
      out[k] = v;
    }
  }
  if (Array.isArray(problem.errors)) {
    for (const item of problem.errors) {
      if (item.field && item.message) {
        out[item.field] = item.message;
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Maps HTTP / problem+json errors into safe, user-friendly UI error states.
 * Never surfaces raw server messages, stack traces, or request_ids to normal UI copy.
 */
export function mapApiError(input: MapApiErrorInput): MappedError {
  const online =
    input.isOnline ??
    (typeof navigator !== "undefined" ? navigator.onLine : true);
  const problem = input.problem ?? null;
  const status = input.status ?? problem?.status;
  const code = problem?.code?.toUpperCase();
  const requestId = problem?.request_id;

  if (!online || (input.error instanceof TypeError && /fetch|network/i.test(input.error.message))) {
    return {
      kind: "offline",
      message: copy.errors.offline,
      action: "view_downloads",
      requestId,
    };
  }

  if (code === "QUOTA_EXCEEDED" || status === 402) {
    return {
      kind: "quota_exceeded",
      message: copy.errors.quotaExceeded,
      action: "open_credits",
      requestId,
    };
  }

  if (status === 429 || code === "RATE_LIMITED") {
    return {
      kind: "rate_limited",
      message: copy.errors.rateLimited,
      retryAfter: parseRetryAfter(input.retryAfterHeader) ?? 30,
      requestId,
    };
  }

  if (status === 400 || status === 422 || code === "VALIDATION_ERROR") {
    return {
      kind: "validation",
      message: copy.errors.validation,
      fieldErrors: extractFieldErrors(problem),
      requestId,
    };
  }

  if (status === 401 || code === "UNAUTHORIZED") {
    return {
      kind: "unauthorized",
      message: copy.errors.unauthorized,
      action: "login",
      requestId,
    };
  }

  if (status === 403 || code === "FORBIDDEN") {
    return {
      kind: "forbidden",
      message: copy.errors.forbidden,
      requestId,
    };
  }

  if (status === 404 || code?.endsWith("_NOT_FOUND")) {
    return {
      kind: "not_found",
      message: copy.errors.notFound,
      requestId,
    };
  }

  if (status === 409 || code === "CONFLICT") {
    return {
      kind: "conflict",
      message: copy.errors.conflict,
      action: "refresh",
      requestId,
    };
  }

  if (status === 413 || code === "PAYLOAD_TOO_LARGE") {
    return {
      kind: "payload_too_large",
      message: copy.errors.payloadTooLarge,
      requestId,
    };
  }

  if (status === 503 || code === "SERVICE_UNAVAILABLE" || code === "MAINTENANCE_MODE") {
    return {
      kind: "unavailable",
      message: copy.errors.unavailable,
      retryAfter: parseRetryAfter(input.retryAfterHeader),
      action: "retry",
      requestId,
    };
  }

  return {
    kind: "unknown",
    message: copy.errors.unknown,
    action: "retry",
    requestId,
  };
}

export function getApiErrorResult(res: {
  error?: unknown;
  response?: Response;
}): MappedError | null {
  if (!res.error) return null;
  return mapApiError({
    status: res.response?.status,
    problem: res.error as ApiProblem,
    retryAfterHeader: res.response?.headers.get("retry-after") ?? null,
  });
}
