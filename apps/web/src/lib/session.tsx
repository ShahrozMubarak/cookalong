"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MockUserProfile } from "@/mocks/fixtures/users";
import { getApiClient } from "./api";
import { sessionKeys } from "./query-keys";

export type SessionStatus = "loading" | "guest" | "authed";

export type SessionUser = MockUserProfile & {
  prefs?: {
    units?: "metric" | "us" | "desi";
    diets?: string[];
    avoid_allergens?: string[];
  };
};

export interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
  role: MockUserProfile["role"] | "guest";
  creator: { onboarded: boolean } | null;
  credits: number | null;
  refetch: () => Promise<void> | void;
  setSessionUser?: (user: SessionUser | null) => void;
  clearSession: () => void;
}

export function useSession(): SessionState {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: sessionKeys.me(),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/me");
      if (res.response.status === 401 || res.error) {
        return null;
      }
      return res.data ?? null;
    },
  });

  const user = query.data ?? null;
  const status: SessionStatus = query.isPending ? "loading" : user ? "authed" : "guest";
  const isCreator = user?.role === "creator" || user?.role === "admin";

  return {
    status,
    user,
    role: user?.role ?? "guest",
    creator: isCreator ? { onboarded: true } : null,
    credits: isCreator ? 50 : null,
    refetch: () => {
      return queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
    },
    setSessionUser: (nextUser: SessionUser | null) => {
      queryClient.setQueryData(sessionKeys.me(), nextUser);
    },
    clearSession: () => {
      queryClient.setQueryData(sessionKeys.me(), null);
    },
  };
}
