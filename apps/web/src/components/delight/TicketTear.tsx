"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";

export interface TicketTearProps {
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  torn?: boolean;
  onTear?: () => void;
  className?: string;
}

export function TicketTear({
  title,
  subtitle,
  ctaLabel = copy.delight.ticketTearButton,
  torn: controlledTorn,
  onTear,
  className = "",
}: TicketTearProps) {
  const reducedMotion = useReducedMotionPolicy();
  const [internalTorn, setInternalTorn] = useState(false);
  const isTorn = controlledTorn ?? internalTorn;
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const triggerTear = () => {
    if (!isTorn && controlledTorn === undefined) {
      setInternalTorn(true);
    }
    onTear?.();
  };

  return (
    <div
      data-testid="ticket-tear"
      data-delight-state={reducedMotion ? "final" : isTorn ? "torn" : "intact"}
      className={`mx-auto w-full max-w-md select-none ${className}`}
    >
      {/* Top stub */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : isTorn
              ? { y: -8, rotate: -1.5 }
              : { y: 0, rotate: 0 }
        }
        transition={SPRING.soft}
        className="rounded-t-[var(--radius-control)] border border-b-0 border-[var(--border)] bg-[var(--surface)] px-5 py-4"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--text)]">
            {copy.delight.ticketLabel}
          </span>
          <span className="text-xs font-bold tabular-nums text-[color:var(--text)]">
            {isTorn ? copy.delight.ticketTornLabel : copy.delight.ticketTearHint}
          </span>
        </div>
        <div className="mt-1.5 text-lg font-extrabold tracking-tight text-[color:var(--text)]">
          {title}
        </div>
        {subtitle ? (
          <p className="mt-1 text-sm font-medium text-[color:var(--text)]">{subtitle}</p>
        ) : null}
      </motion.div>

      {/* Perforated dotted tear line (swipe across) */}
      <div
        role="separator"
        aria-label={copy.delight.ticketTearHint}
        onPointerDown={(e) => {
          swipeStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!swipeStartRef.current || isTorn) return;
          const dx = Math.abs(e.clientX - swipeStartRef.current.x);
          if (dx >= 36) {
            swipeStartRef.current = null;
            triggerTear();
          }
        }}
        onPointerUp={() => {
          swipeStartRef.current = null;
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
        className="relative flex cursor-grab items-center justify-between border-x border-[var(--border)] bg-[var(--surface)] px-4 py-2 active:cursor-grabbing"
      >
        <span
          aria-hidden="true"
          className="block w-full border-t-2 border-dashed border-[var(--ink)]"
        />
      </div>

      {/* Bottom stub with accessible Start fallback button */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : isTorn
              ? { y: 10, rotate: 1.5 }
              : { y: 0, rotate: 0 }
        }
        transition={SPRING.soft}
        className="flex flex-wrap items-center justify-between gap-3 rounded-b-[var(--radius-control)] border border-t-0 border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5"
      >
        <span className="text-xs font-bold text-[color:var(--text)]">
          {isTorn ? copy.delight.ticketTornLabel : copy.delight.ticketTearHint}
        </span>
        <button
          type="button"
          data-testid="ticket-tear-start"
          onClick={triggerTear}
          className="ui-touch-target inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-5 py-2 text-sm font-bold text-[color:var(--text-inverse)] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
        >
          {ctaLabel}
        </button>
      </motion.div>
    </div>
  );
}
