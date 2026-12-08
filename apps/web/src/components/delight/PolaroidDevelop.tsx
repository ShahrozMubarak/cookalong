"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { copy } from "@cookalong/config";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";

export interface PolaroidDevelopProps {
  src: string;
  alt: string;
  caption?: string;
  tiltDeg?: number;
  draggable?: boolean;
  developKey?: number | string;
  className?: string;
}

export function PolaroidDevelop({
  src,
  alt,
  caption,
  tiltDeg = -1.5,
  draggable = false,
  developKey = 0,
  className = "",
}: PolaroidDevelopProps) {
  const reducedMotion = useReducedMotionPolicy();
  const [developed, setDeveloped] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setDeveloped(true);
      return;
    }
    setDeveloped(false);
    const frameId = requestAnimationFrame(() => {
      setDeveloped(true);
    });
    return () => cancelAnimationFrame(frameId);
  }, [developKey, reducedMotion, src]);

  return (
    <motion.figure
      key={String(developKey)}
      data-testid="polaroid-develop"
      data-delight-state={reducedMotion ? "final" : developed ? "developing" : "initial"}
      drag={draggable && !reducedMotion}
      dragConstraints={{ left: -48, right: 48, top: -32, bottom: 32 }}
      dragElastic={0.2}
      whileDrag={draggable && !reducedMotion ? { scale: 1.03, zIndex: 10 } : undefined}
      style={{ rotate: `${tiltDeg}deg` }}
      transition={SPRING.soft}
      className={`inline-block w-[210px] rounded-[6px] border border-[var(--border)] bg-[#FFFFFF] p-2.5 pb-4 text-[#000000] shadow-[var(--shadow-float)] ${
        draggable && !reducedMotion ? "cursor-grab active:cursor-grabbing" : ""
      } ${className}`}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[2px] bg-[#E8E4DC]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          style={
            reducedMotion
              ? { opacity: 1, filter: "contrast(1) saturate(1) sepia(0)" }
              : {
                  opacity: developed ? 1 : 0.32,
                  filter: developed
                    ? "contrast(1) saturate(1) sepia(0)"
                    : "contrast(0.7) saturate(0.2) sepia(0.35)",
                  transition: "opacity 2.8s ease-out, filter 3s cubic-bezier(0.22, 1, 0.36, 1)",
                }
          }
          className="h-full w-full object-cover select-none"
          draggable={false}
        />
      </div>
      <figcaption className="mt-2.5 truncate text-center text-xs font-bold tracking-tight text-[#000000]">
        {caption?.trim() ? caption : copy.delight.polaroidReady}
      </figcaption>
    </motion.figure>
  );
}
