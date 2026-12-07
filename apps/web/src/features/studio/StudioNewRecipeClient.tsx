"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Button, Input, useToast } from "@cookalong/ui";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";

export function StudioNewRecipeClient() {
  const router = useRouter();
  const { notify } = useToast();

  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"scratch" | "magic">("scratch");

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: title.trim() }),
      });
      if (!res.ok) throw new Error("Failed to create recipe draft.");
      return (await res.json()) as { id: string };
    },
    onSuccess: (created) => {
      const tab = mode === "magic" ? "ai" : "details";
      router.push(`/studio/recipes/${created.id}/edit?tab=${tab}`);
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-6 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studio.newRecipeTitle}</h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || createMutation.isPending) return;
          createMutation.mutate();
        }}
        className="space-y-5"
      >
        <Input
          label="Recipe title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sunday Nihari"
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Creation mode">
          <button
            type="button"
            onClick={() => setMode("scratch")}
            aria-pressed={mode === "scratch"}
            className={`border p-4 text-left space-y-1 ${mode === "scratch" ? "border-[var(--ui-fg)] bg-[var(--ui-surface)]" : "border-[var(--ui-border)]"}`}
          >
            <div className="font-semibold">{copy.studio.newRecipeModeScratch}</div>
            <p className="text-xs text-[var(--ui-muted)]">{copy.studio.newRecipeModeScratchHint}</p>
          </button>

          <button
            type="button"
            onClick={() => setMode("magic")}
            aria-pressed={mode === "magic"}
            className={`border p-4 text-left space-y-1 ${mode === "magic" ? "border-[var(--ui-fg)] bg-[var(--ui-surface)]" : "border-[var(--ui-border)]"}`}
          >
            <div className="font-semibold">{copy.studio.newRecipeModeMagic}</div>
            <p className="text-xs text-[var(--ui-muted)]">{copy.studio.newRecipeModeMagicHint}</p>
          </button>
        </div>

        <Button type="submit" disabled={!title.trim() || createMutation.isPending}>
          {copy.studio.createRecipeSubmit}
        </Button>
      </form>
    </main>
  );
}
