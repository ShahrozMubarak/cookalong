"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, AudioLines, ChevronLeft, ChevronRight, Minus, Play, Plus, Square } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { useStepVoice } from "./useStepVoice";
import "./kitchen.css";

const LandingTour = lazy(() => import("./LandingTour"));

const steps = [
  "Slice the garlic and halve the tomatoes. Bring a large pot of salted water to a boil.",
  "Warm the oil in a pan. Stir in the garlic for thirty seconds. Add the tomatoes and simmer until soft.",
  "Cook the spaghetti according to the packet. Save a cup of pasta water before you drain it.",
  "Toss the spaghetti in the sauce with a splash of pasta water. Finish with basil and grated cheese.",
] as const;

const ingredients = [
  ["Spaghetti", 100, "g"],
  ["Cherry tomatoes", 150, "g"],
  ["Garlic", 1, "clove"],
  ["Olive oil", 1, "tbsp"],
  ["Parmesan", 15, "g"],
] as const;

export interface LandingPageClientProps {
  isAuthed?: boolean;
}

function ScaleRecipe() {
  const [people, setPeople] = useState(2);
  return (
    <section id="ingredients" className="kt-scale kt-wrap" aria-labelledby="scale-heading" data-testid="landing-scene-scale">
      <div className="kt-prep">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/images/pantry.webp" width="960" height="960" loading="lazy"
          alt="Cherry tomatoes, basil, garlic, olive oil and dried spaghetti" />
      </div>
      <div className="kt-list kt-rise">
        <h2 id="scale-heading">How many<br /> for dinner?</h2>
        <p>Change the servings to adjust the ingredients.</p>
        <div className="kt-quantity">
          <button type="button" aria-label="Fewer servings" disabled={people === 1}
            onClick={() => setPeople(n => Math.max(1, n - 1))}><Minus /></button>
          <output data-testid="landing-servings-value" aria-live="polite">
            {people} {people === 1 ? "serving" : "servings"}
          </output>
          <button type="button" aria-label="More servings" disabled={people === 8}
            onClick={() => setPeople(n => Math.min(8, n + 1))}><Plus /></button>
        </div>
        <dl>
          {ingredients.map(([name, amount, unit]) => (
            <div key={name}><dt>{name}</dt>
              <dd>{amount * people} {unit === "clove" && people > 1 ? "cloves" : unit}</dd>
            </div>
          ))}
          <div><dt>Basil and salt</dt><dd>To taste</dd></div>
        </dl>
      </div>
    </section>
  );
}

function SoundLine({ playing }: { playing: boolean }) {
  return (
    <span className="kt-wave" aria-hidden="true" data-playing={playing}>
      {[8,15,24,12,30,18,10,22,34,14,25,18,8,13,23,11,6].map((height, i) => (
        <i key={i} style={{ height, animationDelay: `-${(i * 73) % 530}ms` }} />
      ))}
    </span>
  );
}

export function LandingPageClient({ isAuthed = false }: LandingPageClientProps) {
  const [tour, setTour] = useState(false);
  const [index, setIndex] = useState(0);
  const voice = useStepVoice();
  const href = isAuthed ? ROUTES.feed : ROUTES.explore;
  const label = isAuthed ? "Open my feed" : "Explore recipes";
  const step = steps[index] ?? steps[0];
  const playIcon = voice.busy ? <Square fill="currentColor" size={16} /> : <Play fill="currentColor" size={19} />;
  const failed = voice.state === "failed";
  const listen = () => voice.toggle(step);

  function move(next: number) {
    voice.stop();
    setIndex(Math.min(steps.length - 1, Math.max(0, next)));
  }

  function showTour(enabled: boolean) {
    voice.stop();
    setTour(enabled);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (tour) {
    return (
      <>
        <button className="kt-back" type="button" onClick={() => showTour(false)}>← Back to Cookalong</button>
        <Suspense fallback={<p role="status">Loading the tour…</p>}>
          <LandingTour isAuthed={isAuthed} />
        </Suspense>
      </>
    );
  }

  return (
    <div className="kt" data-testid="landing-root" id="top">
      <header className="kt-bar">
        <div className="kt-wrap">
          <a className="kt-brand" href="#top"><AudioLines aria-hidden="true" />{BRAND_NAME}</a>
          <nav aria-label="Landing">
            <a href="#try">How it works</a>
            <Link href={ROUTES.fridge}>Cook from my fridge</Link>
          </nav>
          <LightSwitchCord />
          <Link className="kt-button kt-small" href={href}>{isAuthed ? "My feed" : "Browse"} <ArrowRight size={17} /></Link>
        </div>
      </header>
      <main>
        <section className="kt-hero kt-wrap" aria-labelledby="landing-hero-heading" data-testid="landing-hero">
          <div className="kt-intro">
            <h1 id="landing-hero-heading">Hands full?<br /> Just listen.</h1>
            <p>Pick a recipe. Hear each step as you cook. Keep your eyes on the pan.</p>
            <div className="kt-links">
              <Link className="kt-button" href={href}>{label} <ArrowRight size={20} /></Link>
              <a href="#try" className="kt-text">Try a step <ArrowDown size={18} /></a>
            </div>
          </div>
          <div className="kt-stage">
            <div className="kt-plate">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/images/pomodoro.webp" alt="Spaghetti with roasted cherry tomatoes, parmesan and fresh basil"
                width="1254" height="1254" fetchPriority="high" />
            </div>
            <button type="button" className="kt-sample" data-testid="landing-hear-recipe"
              aria-pressed={voice.busy} onClick={listen}>
              <span className="kt-disc">{playIcon}</span>
              <span>{voice.busy ? "Stop sample" : failed ? "Retry audio" : "Hear a sample"}
                <small>Tomato spaghetti</small>
              </span>
              <SoundLine playing={voice.state === "speaking"} />
            </button>
          </div>
          {failed && <a className="kt-fallback" href="#try">Audio unavailable. Read the steps below ↓</a>}
        </section>

        <section className="kt-demo" id="try" aria-labelledby="try-heading">
          <div className="kt-wrap">
            <div className="kt-rise">
              <h2 id="try-heading">One step<br /> at a time.</h2>
              <p>Press play to hear the instructions. Move on when you’re ready.</p>
              <a href="#ingredients" className="kt-text">See ingredients <ArrowDown size={18} /></a>
            </div>
            <div className="kt-player kt-rise">
              <div className="kt-track">
                <strong>Tomato spaghetti</strong>
                <span>Step {index + 1} of {steps.length}</span>
              </div>
              <div className="kt-meter" aria-hidden="true">
                {steps.map((item, i) => <i key={item} data-on={i <= index} />)}
              </div>
              <div aria-live="polite" aria-atomic="true">
                <p key={step} className="kt-script"><span className="kt-sr">Step {index + 1}. </span>{step}</p>
              </div>
              <div className="kt-transport">
                <button type="button" disabled={index === 0} onClick={() => move(index - 1)}
                  aria-label="Previous step"><ChevronLeft /></button>
                <button type="button" className="kt-play" onClick={listen}>
                  {playIcon} {voice.busy ? "Stop" : failed ? "Retry" : "Play step"}
                </button>
                <button type="button" disabled={index === steps.length - 1} onClick={() => move(index + 1)}
                  aria-label="Next step"><ChevronRight /></button>
              </div>
              <div role="status" className="kt-status">{failed ? "Voice unavailable. Follow the text above." : voice.state === "starting" ? "Starting audio…" : ""}</div>
            </div>
          </div>
        </section>

        <ScaleRecipe />

        <section className="kt-end" aria-labelledby="finish-heading" data-testid="landing-scene-final-cta">
          <div className="kt-wrap kt-rise">
            <h2 id="finish-heading">What’s cooking?</h2>
            <div className="kt-links">
              <Link href={href} className="kt-button" data-testid="final-cta-button">{label} <ArrowRight size={20} /></Link>
              <Link href={ROUTES.fridge} className="kt-text">Use what I have <ArrowRight size={18} /></Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="kt-wrap kt-foot" data-testid="landing-footer">
        <a className="kt-brand" href="#top"><AudioLines aria-hidden="true" />{BRAND_NAME}</a>
        <nav aria-label="Footer navigation">
          <button type="button" onClick={() => showTour(true)}>Full tour</button>
          <Link href={ROUTES.studio}>Creator Studio</Link>
          {copy.landing.footer.links.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>
      </footer>
    </div>
  );
}
