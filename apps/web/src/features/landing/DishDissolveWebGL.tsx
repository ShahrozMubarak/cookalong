"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotionPolicy, webGLManager } from "@/lib/motion";
import { LANDING_DISH_STAGES } from "./assets";
import { CutoutImage } from "./CutoutImage";

export interface DishDissolveWebGLProps {
  stageIndex: number;
  nextStageIndex: number;
  blend: number;
  forceFallback?: boolean;
}

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uProgress;
uniform float uTime;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  float n = valueNoise(vUv * 7.0 + vec2(0.0, uTime * 0.08));
  float edge = smoothstep(uProgress - 0.14, uProgress + 0.14, n);
  float displace = (n - 0.5) * 0.025 * sin(uProgress * 3.14159);

  vec4 colA = texture2D(uTexA, clamp(vUv + displace * uProgress, 0.0, 1.0));
  vec4 colB = texture2D(uTexB, clamp(vUv - displace * (1.0 - uProgress), 0.0, 1.0));

  float alpha = mix(colA.a, colB.a, 1.0 - edge);
  if (alpha < 0.01) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 unpremulA = colA.a > 0.01 ? colA.rgb / colA.a : vec3(0.0);
  vec3 unpremulB = colB.a > 0.01 ? colB.rgb / colB.a : vec3(0.0);
  vec3 rgb = mix(unpremulA, unpremulB, 1.0 - edge);
  gl_FragColor = vec4(rgb * alpha, alpha);
}
`;

function canUseWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function DishDissolveWebGL({
  stageIndex,
  nextStageIndex,
  blend,
  forceFallback = false,
}: DishDissolveWebGLProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotionPolicy();

  const [inView, setInView] = useState(false);
  const [lowEnd, setLowEnd] = useState(false);
  const [webglReady, setWebglReady] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const stageRef = useRef({ stageIndex, nextStageIndex, blend });
  stageRef.current = { stageIndex, nextStageIndex, blend };

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const conn =
      "connection" in navigator
        ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        : undefined;
    const lowCpu =
      typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;
    if (conn?.saveData || lowCpu || !canUseWebGL()) {
      setLowEnd(true);
    }
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const useWebGL = !forceFallback && !reducedMotion && !lowEnd && !webglUnsupported && inView;

  useEffect(() => {
    if (!useWebGL) {
      setWebglReady(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let teardown: (() => void) | null = null;

    void import("three")
      .then((THREE) => {
        if (disposed) return;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
            powerPreference: "high-performance",
          });
        } catch {
          setWebglUnsupported(true);
          return;
        }

        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        renderer.setSize(canvas.clientWidth || 480, canvas.clientHeight || 360, false);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const geometry = new THREE.PlaneGeometry(2, 2);
        const loader = new THREE.TextureLoader();

        const loadedTextures = LANDING_DISH_STAGES.map((asset) => {
          const tex = loader.load(
            asset.src,
            () => {
              if (!disposed) setWebglReady(true);
            },
            undefined,
            () => {
              if (!disposed) setWebglUnsupported(true);
            },
          );
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          return tex;
        });

        const uniforms = {
          uTexA: { value: loadedTextures[stageRef.current.stageIndex] ?? loadedTextures[0] },
          uTexB: { value: loadedTextures[stageRef.current.nextStageIndex] ?? loadedTextures[0] },
          uProgress: { value: stageRef.current.blend },
          uTime: { value: 0 },
        };

        const material = new THREE.ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms,
          transparent: true,
          depthWrite: false,
        });

        const quad = new THREE.Mesh(geometry, material);
        scene.add(quad);

        const cleanup = () => {
          if (disposed) return;
          disposed = true;
          if (rafId) cancelAnimationFrame(rafId);
          geometry.dispose();
          material.dispose();
          for (const tex of loadedTextures) {
            tex.dispose();
          }
          try {
            renderer.dispose();
            renderer.forceContextLoss();
          } catch {
            // Ignore disposal issues in virtualized environments
          }
          webGLManager.release("landing-scroll-to-cook");
        };
        teardown = cleanup;
        webGLManager.acquire("landing-scroll-to-cook", cleanup);

        const startAt = performance.now();
        const renderLoop = (now: number) => {
          if (disposed) return;
          if (!document.hidden) {
            const { stageIndex: cur, nextStageIndex: next, blend: b } = stageRef.current;
            uniforms.uTexA.value = loadedTextures[cur] ?? loadedTextures[0];
            uniforms.uTexB.value = loadedTextures[next] ?? loadedTextures[cur] ?? loadedTextures[0];
            uniforms.uProgress.value = b;
            uniforms.uTime.value = (now - startAt) * 0.001;
            renderer.render(scene, camera);
          }
          rafId = requestAnimationFrame(renderLoop);
        };

        rafId = requestAnimationFrame(renderLoop);
      })
      .catch(() => {
        if (!disposed) setWebglUnsupported(true);
      });

    return () => {
      disposed = true;
      if (teardown) teardown();
    };
  }, [useWebGL]);

  const curStage = LANDING_DISH_STAGES[stageIndex] ?? LANDING_DISH_STAGES[0]!;
  const nextStage = LANDING_DISH_STAGES[nextStageIndex] ?? curStage;
  const mode = reducedMotion ? "reduced-motion" : webglReady && useWebGL ? "webgl" : "fallback";

  return (
    <div
      ref={wrapRef}
      data-testid="dish-dissolve-stage"
      data-dissolve-mode={mode}
      className="relative mx-auto w-full max-w-[460px]"
      style={{ aspectRatio: `${curStage.width} / ${curStage.height}` }}
    >
      {/* Fallback / base layer cleanly visible when WebGL is inactive or loading */}
      <div
        className={`absolute inset-0 transition-opacity duration-200 ${
          webglReady && useWebGL ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div
          style={{
            opacity: 1 - blend,
            transform: reducedMotion ? "none" : `scale(${(1 - blend * 0.015).toFixed(4)})`,
          }}
          className="absolute inset-0"
        >
          <CutoutImage id={curStage.id} alt={curStage.label} priority />
        </div>
        {blend > 0.01 && nextStage.id !== curStage.id ? (
          <div
            style={{
              opacity: blend,
              transform: reducedMotion ? "none" : `scale(${(0.985 + blend * 0.015).toFixed(4)})`,
            }}
            className="absolute inset-0"
          >
            <CutoutImage id={nextStage.id} alt={nextStage.label} shadow={false} />
          </div>
        ) : null}
      </div>

      {/* WebGL shader plane canvas */}
      {useWebGL ? (
        <>
          <div
            aria-hidden="true"
            className="landing-cutout-shadow pointer-events-none absolute inset-x-[16%] bottom-[3%] h-[15%] rounded-full blur-[7px]"
          />
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={`relative block h-full w-full ${webglReady ? "opacity-100" : "opacity-0"}`}
          />
        </>
      ) : null}
    </div>
  );
}
