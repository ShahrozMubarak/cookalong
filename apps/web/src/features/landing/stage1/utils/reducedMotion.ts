export const reducedMotion: MediaQueryList =
  typeof window !== "undefined"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : ({ addEventListener: () => {}, removeEventListener: () => {}, matches: false } as unknown as MediaQueryList);
