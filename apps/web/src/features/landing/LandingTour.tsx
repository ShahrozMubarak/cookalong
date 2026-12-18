"use client";

import { LandingHero } from "./LandingHero";
import { LandingIngredientsRise } from "./LandingIngredientsRise";
import { LandingScenes3To5 } from "./LandingScenes3To5";
import { LandingScenes6To9 } from "./LandingScenes6To9";
import { LandingScrollToCook } from "./LandingScrollToCook";

export interface LandingPageClientProps {
  isAuthed?: boolean;
}

export default function LandingTour({ isAuthed = false }: LandingPageClientProps) {
  return (
    <main
      data-testid="landing-root"
      className="min-h-screen w-full overflow-x-clip bg-[var(--canvas)] text-[color:var(--text)]"
    >
      <LandingHero isAuthed={isAuthed} />
      <LandingIngredientsRise />
      <LandingScrollToCook />
      <LandingScenes3To5 />
      <LandingScenes6To9 isAuthed={isAuthed} />
    </main>
  );
}
