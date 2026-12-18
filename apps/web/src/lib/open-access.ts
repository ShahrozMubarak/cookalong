/**
 * Open-access testing mode lets reviewers browse every tab (Feed, Studio,
 * Dawat, Vaults, Library) in mock mode without forced sign-in redirects,
 * while preserving real auth checks during unit tests and live API runs.
 */
export function isOpenAccessTesting(): boolean {
  return (
    (process.env.NEXT_PUBLIC_API_MODE ?? "mock") === "mock" &&
    process.env.NODE_ENV !== "test"
  );
}
