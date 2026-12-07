export const sessionKeys = {
  all: ["session"] as const,
  me: () => [...sessionKeys.all, "me"] as const,
  devices: () => [...sessionKeys.all, "devices"] as const,
  flags: () => ["flags"] as const,
};

export const recipeKeys = {
  all: ["recipes"] as const,
  list: (filters?: Record<string, unknown>) => [...recipeKeys.all, "list", filters ?? {}] as const,
  detail: (idOrSlug: string) => [...recipeKeys.all, "detail", idOrSlug] as const,
  scaled: (idOrSlug: string, servings: number, unit: string, strict: boolean) =>
    [...recipeKeys.all, "scaled", idOrSlug, servings, unit, strict] as const,
  versions: (idOrSlug: string) => [...recipeKeys.all, "versions", idOrSlug] as const,
  related: (idOrSlug: string) => [...recipeKeys.all, "related", idOrSlug] as const,
  pairsWell: (idOrSlug: string) => [...recipeKeys.all, "pairsWell", idOrSlug] as const,
  faq: (idOrSlug: string) => [...recipeKeys.all, "faq", idOrSlug] as const,
  comments: (idOrSlug: string, stepId?: string) =>
    [...recipeKeys.all, "comments", idOrSlug, stepId ?? "all"] as const,
};

export const feedKeys = {
  all: ["feed"] as const,
  personal: () => [...feedKeys.all, "personal"] as const,
  continueCooking: () => [...feedKeys.all, "continue"] as const,
  explore: () => [...feedKeys.all, "explore"] as const,
  trending: (filters?: Record<string, unknown>) => [...feedKeys.all, "trending", filters ?? {}] as const,
};

export const searchKeys = {
  all: ["search"] as const,
  query: (params: Record<string, unknown>) => [...searchKeys.all, "query", params] as const,
  suggest: (q: string) => [...searchKeys.all, "suggest", q] as const,
  fridge: (params: Record<string, unknown>) => [...searchKeys.all, "fridge", params] as const,
};

export const studioKeys = {
  all: ["studio"] as const,
  dashboard: (days: number) => [...studioKeys.all, "dashboard", days] as const,
  recipes: (filters?: Record<string, unknown>) => [...studioKeys.all, "recipes", filters ?? {}] as const,
  sfx: (q?: string) => [...studioKeys.all, "sfx", q ?? ""] as const,
  recipeVersions: (id: string) => [...studioKeys.all, "versions", id] as const,
  recipeReview: (id: string) => [...studioKeys.all, "review", id] as const,
  recipeJobs: (id: string) => [...studioKeys.all, "jobs", id] as const,
  analytics: (id: string, days: number) => [...studioKeys.all, "analytics", id, days] as const,
  inbox: (status: string) => [...studioKeys.all, "inbox", status] as const,
  aiUsage: () => [...studioKeys.all, "aiUsage"] as const,
};

export const notificationsKeys = {
  all: ["notifications"] as const,
  list: () => [...notificationsKeys.all, "list"] as const,
  prefs: () => [...notificationsKeys.all, "prefs"] as const,
};

export const cookbookKeys = {
  all: ["cookbooks"] as const,
  list: () => [...cookbookKeys.all, "list"] as const,
  detail: (id: string) => [...cookbookKeys.all, "detail", id] as const,
};

export const listKeys = {
  all: ["lists"] as const,
  list: () => [...listKeys.all, "list"] as const,
  detail: (id: string) => [...listKeys.all, "detail", id] as const,
};

export const dawatKeys = {
  all: ["dawat"] as const,
  list: () => [...dawatKeys.all, "list"] as const,
  detail: (id: string) => [...dawatKeys.all, "detail", id] as const,
};

export const vaultKeys = {
  all: ["vaults"] as const,
  list: () => [...vaultKeys.all, "list"] as const,
  detail: (id: string) => [...vaultKeys.all, "detail", id] as const,
};

export const opsKeys = {
  all: ["ops"] as const,
  modQueue: () => [...opsKeys.all, "modQueue"] as const,
  adminFlags: () => [...opsKeys.all, "adminFlags"] as const,
  adminCosts: () => [...opsKeys.all, "adminCosts"] as const,
  adminMetrics: () => [...opsKeys.all, "adminMetrics"] as const,
};

export const profileKeys = {
  all: ["profile"] as const,
  detail: (handle: string) => [...profileKeys.all, "detail", handle] as const,
  recipes: (creatorId: string) => [...profileKeys.all, "recipes", creatorId] as const,
  cookbooks: (handle: string) => [...profileKeys.all, "cookbooks", handle] as const,
  cooked: (handle: string) => [...profileKeys.all, "cooked", handle] as const,
};
