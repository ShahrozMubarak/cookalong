import type { CSSProperties } from "react";

export interface ViewTransitionResult {
  finished: Promise<void>;
  usedNative: boolean;
}

type DocWithViewTransition = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => {
    finished: Promise<void>;
    ready: Promise<void>;
  };
};

export function runViewTransition(
  update: () => void | Promise<void>,
  options: { reducedMotion?: boolean } = {},
): ViewTransitionResult {
  if (typeof document === "undefined" || options.reducedMotion) {
    const maybe = update();
    return {
      finished: Promise.resolve(maybe).then(() => undefined),
      usedNative: false,
    };
  }

  const doc = document as DocWithViewTransition;
  if (typeof doc.startViewTransition === "function") {
    const transition = doc.startViewTransition(update);
    return {
      finished: transition.finished.catch(() => undefined),
      usedNative: true,
    };
  }

  const maybe = update();
  return {
    finished: Promise.resolve(maybe).then(() => undefined),
    usedNative: false,
  };
}

export function sharedElementStyle(name: string, enabled = true): CSSProperties {
  if (!enabled) return {};
  return { viewTransitionName: name } as CSSProperties;
}
