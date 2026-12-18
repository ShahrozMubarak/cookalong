"use client";

import React, { useId } from "react";

interface GlowBowlLoaderProps {
  size?: 24 | 48 | 96 | number;
  state?: "loading" | "ready";
  className?: string;
}

export function GlowBowlLoader({
  size = 64,
  state = "loading",
  className = "",
}: GlowBowlLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const isLoading = state === "loading";

  return (
    <span
      role="status"
      aria-live="polite"
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 400 400"
        width={size}
        height={size}
        aria-hidden="true"
        style={{ display: "block", width: "100%", height: "100%" }}
      >
        <defs>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF5E1A" stopOpacity="0.55" />
            <stop offset="60%" stopColor="#FF4500" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#FF4500" stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`${uid}-bowl`} cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#3E3836" />
            <stop offset="45%" stopColor="#1D1614" />
            <stop offset="85%" stopColor="#110B09" />
            <stop offset="100%" stopColor="#0A0605" />
          </radialGradient>

          <linearGradient id={`${uid}-swoosh`} x1="20%" y1="90%" x2="95%" y2="15%">
            <stop offset="0%" stopColor="#3B0B00" stopOpacity="0" />
            <stop offset="35%" stopColor="#9A1F00" stopOpacity="0.7" />
            <stop offset="72%" stopColor="#FF5100" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FF9E1B" stopOpacity="1" />
          </linearGradient>

          <radialGradient id={`${uid}-rim`} cx="50%" cy="65%" r="55%">
            <stop offset="0%" stopColor="#FFC247" />
            <stop offset="45%" stopColor="#FF6219" />
            <stop offset="82%" stopColor="#7A2108" />
            <stop offset="100%" stopColor="#3B140C" />
          </radialGradient>

          <linearGradient
            id={`${uid}-bar`}
            gradientUnits="userSpaceOnUse"
            x1="200"
            y1="84"
            x2="200"
            y2="184"
          >
            <stop offset="0%" stopColor="#FFAC12" />
            <stop offset="50%" stopColor="#FF6214" />
            <stop offset="100%" stopColor="#F23812" />
          </linearGradient>

          <clipPath id={`${uid}-clip`}>
            <path d="M 96 202 C 96 270, 142 312, 200 312 C 258 312, 304 270, 304 202 Z" />
          </clipPath>
        </defs>

        <style>{`
          @media (prefers-reduced-motion: reduce) {
            #${uid}-bars animate { display: none; }
          }
        `}</style>

        <ellipse cx="200" cy="316" rx="82" ry="18" fill={`url(#${uid}-glow)`} />

        <g>
          <path
            d="M 96 202 C 96 270, 142 312, 200 312 C 258 312, 304 270, 304 202 Z"
            fill={`url(#${uid}-bowl)`}
          />
          <g clipPath={`url(#${uid}-clip)`}>
            <path
              d="M 118 296 C 190 302, 260 264, 310 202 L 310 245 C 266 296, 204 316, 152 314 Z"
              fill={`url(#${uid}-swoosh)`}
            />
            <path
              d="M 104 204 C 110 250, 134 282, 168 294 C 138 274, 122 244, 120 204 Z"
              fill="#FFFFFF"
              opacity="0.06"
            />
          </g>
          <ellipse cx="200" cy="202" rx="104" ry="11" fill="#4A4442" />
          <ellipse cx="200" cy="202" rx="96" ry="8" fill={`url(#${uid}-rim)`} />
        </g>

        <g
          id={`${uid}-bars`}
          stroke={`url(#${uid}-bar)`}
          strokeWidth="28"
          strokeLinecap="round"
        >
          {/* Left bar */}
          <line x1="158" y1="126" x2="158" y2="164">
            {isLoading && (
              <animate
                attributeName="y1"
                values="126;144;126"
                keyTimes="0;0.5;1"
                calcMode="spline"
                keySplines="0.37 0 0.63 1; 0.37 0 0.63 1"
                dur="1.2s"
                begin="-0.15s"
                repeatCount="indefinite"
              />
            )}
          </line>

          {/* Center bar */}
          <line x1="200" y1="96" x2="200" y2="168">
            {isLoading && (
              <animate
                attributeName="y1"
                values="96;126;96"
                keyTimes="0;0.5;1"
                calcMode="spline"
                keySplines="0.37 0 0.63 1; 0.37 0 0.63 1"
                dur="1.2s"
                begin="0s"
                repeatCount="indefinite"
              />
            )}
          </line>

          {/* Right bar */}
          <line x1="242" y1="126" x2="242" y2="164">
            {isLoading && (
              <animate
                attributeName="y1"
                values="126;144;126"
                keyTimes="0;0.5;1"
                calcMode="spline"
                keySplines="0.37 0 0.63 1; 0.37 0 0.63 1"
                dur="1.2s"
                begin="-0.3s"
                repeatCount="indefinite"
              />
            )}
          </line>
        </g>
      </svg>

      <span
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {isLoading ? "Loading" : "Ready"}
      </span>
    </span>
  );
}
