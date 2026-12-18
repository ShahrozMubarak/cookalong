"use client";

import type { ReactNode } from "react";
import { computeInkMaskGeometry, type InkOrigin } from "./inkTransition";

export interface InkTransitionLayerProps {
  active: boolean;
  progress: number;
  origin: InkOrigin;
  seed: number;
  viewportWidth: number;
  viewportHeight: number;
  reducedMotion: boolean;
  /** When true, the ink blot punches a hole OUT of the snapshot layer to reveal live DOM underneath. */
  inverted?: boolean;
  children: ReactNode;
}

/**
 * Renders the transitioning theme layer masked by a real-time procedural SVG fractal ink-bleed
 * filter (<feTurbulence> + <feDisplacementMap> + sharp alpha threshold) so dark/light
 * transitions erupt organically in sumi-e ink tendrils and splatter droplets from the switch.
 */
export function InkTransitionLayer({
  active,
  progress,
  origin,
  seed,
  viewportWidth,
  viewportHeight,
  reducedMotion,
  inverted = false,
  children,
}: InkTransitionLayerProps) {
  if (!active || reducedMotion) return null;

  const maskBgFill = inverted ? "white" : "black";
  const maskInkFill = inverted ? "black" : "white";

  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);
  const pad = 140;
  const geom = computeInkMaskGeometry(progress, origin, w, h);

  return (
    <>
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        <defs>
          <filter
            id="liquid-ink-bleed-filter"
            filterUnits="userSpaceOnUse"
            x={-pad}
            y={-pad}
            width={w + pad * 2}
            height={h + pad * 2}
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.0085 0.011"
              numOctaves="3"
              seed={seed}
              result="inkNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="inkNoise"
              scale={geom.displacementScale}
              xChannelSelector="R"
              yChannelSelector="G"
              result="displaced"
            />
            <feGaussianBlur in="displaced" stdDeviation="1.2" result="smoothed" />
            <feComponentTransfer in="smoothed">
              <feFuncA type="linear" slope="16" intercept="-6.2" />
            </feComponentTransfer>
          </filter>

          <mask
            id="liquid-ink-transition-mask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={w}
            height={h}
          >
            <rect x="0" y="0" width={w} height={h} fill={maskBgFill} />
            <g filter="url(#liquid-ink-bleed-filter)">
              <circle cx={origin.x} cy={origin.y} r={geom.coreRadius} fill={maskInkFill} />
              {geom.lobes.map((lobe, i) => (
                <ellipse
                  key={`lobe-${i}`}
                  cx={lobe.cx}
                  cy={lobe.cy}
                  rx={lobe.rx}
                  ry={lobe.ry}
                  transform={`rotate(${lobe.rotationDeg} ${lobe.cx} ${lobe.cy})`}
                  fill={maskInkFill}
                />
              ))}
              {geom.droplets.map((drop, i) => (
                <ellipse
                  key={`drop-${i}`}
                  cx={drop.cx}
                  cy={drop.cy}
                  rx={drop.rx}
                  ry={drop.ry}
                  transform={`rotate(${drop.rotationDeg} ${drop.cx} ${drop.cy})`}
                  fill={maskInkFill}
                />
              ))}
            </g>
          </mask>
        </defs>
      </svg>

      <div
        data-testid="ink-transition-overlay"
        data-progress={progress.toFixed(2)}
        aria-hidden="true"
        className="fixed inset-0 z-[95] pointer-events-none overflow-hidden"
        style={{
          maskImage: "url(#liquid-ink-transition-mask)",
          WebkitMaskImage: "url(#liquid-ink-transition-mask)",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskSize: "100% 100%",
          WebkitMaskSize: "100% 100%",
        }}
      >
        {children}
      </div>
    </>
  );
}
