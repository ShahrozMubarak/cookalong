import { BRAND_NAME } from "./constants";

/**
 * Centralized placeholder copy module (Section 17 Rule 5).
 * Visual copy and brand tone will be finalized in the UI phase.
 */
export const copy = {
  brandName: BRAND_NAME,
  nav: {
    home: "Home",
    explore: "Explore",
    trending: "Trending",
    fridge: "Fridge search",
    create: "Create",
    saved: "Saved",
    me: "Me",
    downloads: "Downloads",
    notifications: "Notifications",
    searchPlaceholder: "Search recipes, ingredients, creators",
    login: "Log in",
  },
  landing: {
    listen: "Start listening",
    share: "Share a recipe",
    how: "How it works",
    explore: "Explore",
    see: "See how it works",
  },
  common: {
    loading: "Loading...",
    retry: "Retry",
    empty: "Nothing here yet.",
    offlineNotice: "You are offline. Showing saved content where available.",
    noPermission: "You do not have permission to view this page.",
    notFound: "Page not found.",
    aiGeneratedFlag: "AI generated",
  },
  errors: {
    validation: "Please check the highlighted fields.",
    unauthorized: "Please log in to continue.",
    forbidden: "You do not have permission to perform this action.",
    notFound: "We could not find what you were looking for.",
    conflict: "This item changed elsewhere. Refresh and try again.",
    payloadTooLarge: "This file is too large.",
    rateLimited: "Too many requests. Please wait before trying again.",
    quotaExceeded: "You have run out of AI credits for this period.",
    unavailable: "Service temporarily unavailable. Please try again.",
    offline: "No internet connection detected.",
    unknown: "Something went wrong. Please try again.",
  },
} as const;
