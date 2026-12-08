"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { useReducedMotionPolicy, webGLManager } from "@/lib/motion";

function shouldSkipGlobe(reducedMotion: boolean): boolean {
  if (reducedMotion || typeof window === "undefined") return true;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    hardwareConcurrency?: number;
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) return true;
  return false;
}

export function ExploreGlobe() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotionPolicy();
  const [inView, setInView] = useState(false);
  const [webglReady, setWebglReady] = useState(false);
  const skipWebGL = shouldSkipGlobe(reducedMotion);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (skipWebGL || !inView) {
      setWebglReady(false);
      return;
    }

    const host = containerRef.current;
    if (!host) return;

    let cancelled = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    void (async () => {
      try {
        const THREE = await import("three");
        if (cancelled) return;

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(220, 220);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
        camera.position.z = 3.1;

        // Lightweight procedural canvas dot texture (zero external image assets)
        const texCanvas = document.createElement("canvas");
        texCanvas.width = 256;
        texCanvas.height = 128;
        const tctx = texCanvas.getContext("2d");
        if (tctx) {
          tctx.fillStyle = "#F6E3A1";
          tctx.fillRect(0, 0, 256, 128);
          tctx.fillStyle = "#0B0B0C";
          for (let y = 12; y < 120; y += 14) {
            for (let x = 10; x < 248; x += 14) {
              if (((x * 13 + y * 7) % 11) < 5) {
                tctx.beginPath();
                tctx.arc(x, y, 2.2, 0, Math.PI * 2);
                tctx.fill();
              }
            }
          }
          tctx.fillStyle = "#F2705C";
          [
            [168, 52],
            [154, 58],
            [128, 46],
            [205, 48],
          ].forEach(([hx, hy]) => {
            tctx.beginPath();
            tctx.arc(hx ?? 0, hy ?? 0, 5, 0, Math.PI * 2);
            tctx.fill();
          });
        }
        const texture = new THREE.CanvasTexture(texCanvas);
        const geo = new THREE.SphereGeometry(1, 32, 24);
        const mat = new THREE.MeshBasicMaterial({ map: texture });
        const sphere = new THREE.Mesh(geo, mat);
        scene.add(sphere);

        const canvas = renderer.domElement;
        canvas.className = "mx-auto block h-[220px] w-[220px] cursor-grab active:cursor-grabbing";
        host.innerHTML = "";
        host.appendChild(canvas);

        let dragging = false;
        let lastX = 0;
        let rotVel = 0.003;

        const onDown = (e: PointerEvent) => {
          dragging = true;
          lastX = e.clientX;
        };
        const onMove = (e: PointerEvent) => {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          lastX = e.clientX;
          sphere.rotation.y += dx * 0.01;
          rotVel = dx * 0.002;
        };
        const onUp = () => {
          dragging = false;
        };

        canvas.addEventListener("pointerdown", onDown);
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("pointerup", onUp, { passive: true });

        const teardown = () => {
          if (rafId) window.cancelAnimationFrame(rafId);
          canvas.removeEventListener("pointerdown", onDown);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          texture.dispose();
          geo.dispose();
          mat.dispose();
          renderer.dispose();
          if (host.contains(canvas)) host.removeChild(canvas);
        };

        cleanupFn = teardown;
        webGLManager.acquire("explore-globe", teardown);
        setWebglReady(true);

        const tick = () => {
          if (cancelled) return;
          if (!document.hidden && !dragging) {
            sphere.rotation.y += rotVel;
            rotVel = rotVel * 0.96 + 0.003 * 0.04;
          }
          renderer.render(scene, camera);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        setWebglReady(false);
      }
    })();

    return () => {
      cancelled = true;
      webGLManager.release("explore-globe");
      cleanupFn?.();
    };
  }, [inView, skipWebGL]);

  return (
    <section
      data-testid="explore-globe-section"
      aria-labelledby="explore-globe-heading"
      className="rounded-[var(--radius-card)] bg-[var(--surface-2)] p-6 space-y-5"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-[46ch] space-y-2">
          <h2 id="explore-globe-heading" className="type-h2 text-[color:var(--text)]">
            {copy.exploreGlobe.heading}
          </h2>
          <p className="text-sm font-medium text-[color:var(--text)]">
            {copy.exploreGlobe.subtitle}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {copy.exploreGlobe.regions.map((region) => (
              <Link
                key={region.slug}
                href={`${ROUTES.search}?cuisine=${encodeURIComponent(region.slug)}`}
                className="ui-touch-target inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] border-2 border-[var(--ink)] px-4 text-sm font-bold text-[color:var(--text)] hover:bg-[var(--ink)] hover:text-[color:var(--text-inverse)]"
              >
                {region.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <div
            ref={containerRef}
            data-globe-mode={skipWebGL ? "fallback" : webglReady ? "webgl" : "idle"}
            className="flex h-[220px] w-[220px] items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--butter)] text-center text-xs font-bold text-[#000000]"
          >
            {skipWebGL ? (
              <span className="px-4">{copy.exploreGlobe.fallbackNotice}</span>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ExploreGlobe;
