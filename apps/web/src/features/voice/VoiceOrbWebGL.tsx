"use client";

import { useEffect, useId, useRef } from "react";
import { webGLManager } from "@/lib/motion";
import type { VoiceOrbState } from "./micLevel";

const STATE_CODE: Record<VoiceOrbState, number> = {
  idle: 0,
  listening: 1,
  thinking: 2,
  speaking: 3,
  error: 4,
};

const VERTEX_SHADER = `
  uniform float uTime;
  uniform float uLevel;
  uniform float uState;
  varying vec3 vNormal;
  varying vec3 vPos;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec3 p = position;

    float freq = 2.4;
    float amp = 0.025;
    if (uState > 0.5 && uState < 1.5) {
      freq = 3.2;
      amp = 0.045 + uLevel * 0.14;
    } else if (uState >= 1.5 && uState < 2.5) {
      freq = 4.0;
      amp = 0.055;
    } else if (uState >= 2.5 && uState < 3.5) {
      freq = 3.6;
      amp = 0.06 + uLevel * 0.12;
    } else if (uState >= 3.5) {
      freq = 6.0;
      amp = 0.04;
    }

    float wave = sin(p.x * freq + uTime * 2.1) * cos(p.y * freq + uTime * 1.7) * sin(p.z * freq + uTime * 1.9);
    float breath = sin(uTime * 1.6) * 0.015;
    p += normal * (wave * amp + breath + uLevel * 0.06);

    vPos = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uLevel;
  uniform float uState;
  uniform float uDarkMode;
  varying vec3 vNormal;
  varying vec3 vPos;

  void main() {
    vec3 cream = vec3(0.953, 0.906, 0.827);
    vec3 butter = vec3(0.965, 0.890, 0.631);
    vec3 tomato = vec3(0.949, 0.439, 0.361);

    float grad = clamp(vPos.y * 0.5 + 0.5 + sin(uTime * 0.9 + vPos.x * 2.0) * 0.12, 0.0, 1.0);
    vec3 base = mix(cream, butter, grad);

    vec3 viewDir = normalize(vec3(0.0, 0.0, 1.0));
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.1);

    float accentMix = clamp(fresnel * (0.65 + uLevel * 0.55 + (uDarkMode * 0.2)), 0.0, 1.0);
    if (uState >= 3.5) {
      accentMix = 0.85;
    }
    vec3 color = mix(base, tomato, accentMix);
    if (uDarkMode > 0.5) {
      color = clamp(color * 1.08, 0.0, 1.0);
    }

    gl_FragColor = vec4(color, 0.96);
  }
`;

export function VoiceOrbWebGL({
  size,
  state,
  level,
  darkMode,
  onFallback,
}: {
  size: number;
  state: VoiceOrbState;
  level: number;
  darkMode: boolean;
  onFallback: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceId = useId();
  const stateRef = useRef<VoiceOrbState>(state);
  const levelRef = useRef<number>(level);
  const darkRef = useRef<boolean>(darkMode);

  stateRef.current = state;
  levelRef.current = level;
  darkRef.current = darkMode;

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let geometry: import("three").BufferGeometry | null = null;
    let material: import("three").ShaderMaterial | null = null;
    let canvasEl: HTMLCanvasElement | null = null;

    const cleanup = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (canvasEl && canvasEl.parentNode) {
        canvasEl.parentNode.removeChild(canvasEl);
      }
      canvasEl = null;
      if (geometry) {
        geometry.dispose();
        geometry = null;
      }
      if (material) {
        material.dispose();
        material = null;
      }
      if (renderer) {
        try {
          renderer.forceContextLoss();
        } catch {
          // ignore if context already lost
        }
        renderer.dispose();
        renderer = null;
      }
      webGLManager.release(`voice-orb-${instanceId}`);
    };

    import("three")
      .then((THREE) => {
        if (cancelled || !containerRef.current) return;
        const container = containerRef.current;

        webGLManager.acquire(`voice-orb-${instanceId}`, cleanup);

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        });

        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        renderer.setSize(size, size, false);
        canvasEl = renderer.domElement;
        canvasEl.style.width = `${size}px`;
        canvasEl.style.height = `${size}px`;
        canvasEl.style.display = "block";
        canvasEl.setAttribute("aria-hidden", "true");
        container.replaceChildren(canvasEl);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 10);
        camera.position.z = 2.9;

        geometry = new THREE.IcosahedronGeometry(0.92, 5);
        material = new THREE.ShaderMaterial({
          transparent: true,
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uLevel: { value: 0 },
            uState: { value: STATE_CODE[stateRef.current] },
            uDarkMode: { value: darkRef.current ? 1 : 0 },
          },
        });

        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        const start = performance.now();
        let smoothedLevel = 0;

        const renderFrame = (now: number) => {
          if (cancelled || !renderer || !material) return;
          if (!document.hidden) {
            const elapsed = (now - start) / 1000;
            smoothedLevel += (levelRef.current - smoothedLevel) * 0.25;

            material.uniforms.uTime!.value = elapsed;
            material.uniforms.uLevel!.value = smoothedLevel;
            material.uniforms.uState!.value = STATE_CODE[stateRef.current];
            material.uniforms.uDarkMode!.value = darkRef.current ? 1 : 0;

            mesh.rotation.y = elapsed * 0.22;
            renderer.render(scene, camera);
          }
          rafId = requestAnimationFrame(renderFrame);
        };

        rafId = requestAnimationFrame(renderFrame);
      })
      .catch(() => {
        if (!cancelled) {
          cleanup();
          onFallback();
        }
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [instanceId, onFallback, size]);

  return <div ref={containerRef} className="h-full w-full pointer-events-none" />;
}
