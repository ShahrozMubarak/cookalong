"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Button, Skeleton, useToast } from "@cookalong/ui";
import { sessionKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import { useCookingStore } from "@/stores/cookingStore";

interface MeWithPrefs {
  prefs?: {
    units?: "metric" | "us" | "desi";
    diets?: string[];
    avoid_allergens?: string[];
    spice_level?: "mild" | "medium" | "hot";
    pantry_staples?: string[];
    default_playback_speed?: number;
    auto_advance?: boolean;
    voice_control_default?: boolean;
  };
}

const DIET_OPTIONS = ["halal", "vegetarian", "vegan", "gluten-free", "dairy-free"];
const ALLERGEN_OPTIONS = ["peanut", "tree_nut", "dairy", "gluten", "egg", "soy", "shellfish"];

export function SettingsPreferencesClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();
  const setAutoAdvance = useCookingStore((s) => s.setAutoAdvance);
  const setVoiceEnabled = useCookingStore((s) => s.setVoiceEnabled);

  const prefs = (user as MeWithPrefs | null)?.prefs;
  const [units, setUnits] = useState<"metric" | "us" | "desi">("metric");
  const [spiceLevel, setSpiceLevel] = useState<"mild" | "medium" | "hot">("medium");
  const [diets, setDiets] = useState<string[]>([]);
  const [avoidAllergens, setAvoidAllergens] = useState<string[]>(["peanut"]);
  const [pantryText, setPantryText] = useState("salt, water, oil, sugar, pepper");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [autoAdvanceDefault, setAutoAdvanceDefault] = useState(true);
  const [voiceDefault, setVoiceDefault] = useState(false);

  useEffect(() => {
    if (!prefs) return;
    setUnits(prefs.units ?? "metric");
    setSpiceLevel(prefs.spice_level ?? "medium");
    setDiets(prefs.diets ?? []);
    setAvoidAllergens(prefs.avoid_allergens ?? ["peanut"]);
    if (prefs.pantry_staples?.length) setPantryText(prefs.pantry_staples.join(", "));
    setPlaybackSpeed(prefs.default_playback_speed ?? 1);
    setAutoAdvanceDefault(prefs.auto_advance ?? true);
    setVoiceDefault(prefs.voice_control_default ?? false);
  }, [prefs]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const pantryStaples = pantryText
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const res = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          prefs: {
            units,
            spice_level: spiceLevel,
            diets,
            avoid_allergens: avoidAllergens,
            pantry_staples: pantryStaples,
            default_playback_speed: playbackSpeed,
            auto_advance: autoAdvanceDefault,
            voice_control_default: voiceDefault,
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save preferences.");
    },
    onSuccess: () => {
      setAutoAdvance(autoAdvanceDefault);
      setVoiceEnabled(voiceDefault);
      notify({ title: copy.settings.preferencesSaved, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  if (sessionStatus === "loading") {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.settings.preferencesTitle}</h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-5 text-sm"
      >
        <div className="space-y-2">
          <div className="font-medium">{copy.settings.dietsLabel}</div>
          <div className="flex flex-wrap gap-2">
            {DIET_OPTIONS.map((d) => (
              <label key={d} className="inline-flex items-center gap-1.5 border border-[var(--ui-border)] px-2 py-1">
                <input
                  type="checkbox"
                  checked={diets.includes(d)}
                  onChange={() =>
                    setDiets((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))
                  }
                />
                <span>{d}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-medium">{copy.settings.allergensLabel}</div>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_OPTIONS.map((a) => (
              <label key={a} className="inline-flex items-center gap-1.5 border border-[var(--ui-border)] px-2 py-1">
                <input
                  type="checkbox"
                  checked={avoidAllergens.includes(a)}
                  onChange={() =>
                    setAvoidAllergens((cur) =>
                      cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a],
                    )
                  }
                />
                <span>{a}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.unitsLabel}</span>
          <select
            value={units}
            onChange={(e) => setUnits(e.target.value as "metric" | "us" | "desi")}
            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
          >
            <option value="metric">Metric</option>
            <option value="us">US</option>
            <option value="desi">Desi</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.spiceLabel}</span>
          <select
            value={spiceLevel}
            onChange={(e) => setSpiceLevel(e.target.value as "mild" | "medium" | "hot")}
            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
          >
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="hot">Hot</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.playbackSpeedLabel}</span>
          <select
            value={String(playbackSpeed)}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
          >
            <option value="0.75">0.75x</option>
            <option value="1">1x</option>
            <option value="1.25">1.25x</option>
            <option value="1.5">1.5x</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.pantryLabel}</span>
          <input
            type="text"
            value={pantryText}
            onChange={(e) => setPantryText(e.target.value)}
            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.autoAdvanceLabel}</span>
          <input
            type="checkbox"
            checked={autoAdvanceDefault}
            onChange={(e) => setAutoAdvanceDefault(e.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.voiceDefaultLabel}</span>
          <input
            type="checkbox"
            checked={voiceDefault}
            onChange={(e) => setVoiceDefault(e.target.checked)}
          />
        </label>

        <Button type="submit" disabled={saveMutation.isPending}>
          {copy.settings.savePreferences}
        </Button>
      </form>
    </main>
  );
}
