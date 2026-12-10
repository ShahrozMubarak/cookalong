"use client";

import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "accent";
}

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[var(--ink)] text-[color:var(--text-inverse)] border-2 border-[var(--ink)] hover:scale-[1.02]",
  secondary:
    "bg-[var(--surface)] text-[var(--text)] border-2 border-[var(--border-strong)] hover:scale-[1.02] hover:bg-[var(--surface-2)]",
  ghost:
    "bg-transparent text-[var(--text)] border-2 border-transparent hover:bg-[var(--surface-2)]",
  danger:
    "bg-[var(--blush)] text-[var(--text)] border-2 border-[var(--border-strong)] font-bold hover:scale-[1.02]",
  accent:
    "bg-[var(--accent)] text-[#000000] border-2 border-[var(--border-strong)] font-bold hover:bg-[var(--accent-press)] hover:scale-[1.02]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", className = "", type = "button", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-variant={variant}
      className={`ui-touch-target inline-flex items-center justify-center gap-2 rounded-[var(--radius-pill)] px-5 py-2.5 text-base font-bold tracking-[-0.015em] transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none ${BUTTON_VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  pressed?: boolean;
  icon: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, pressed, icon, className = "", type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`ui-touch-target inline-flex items-center justify-center rounded-[var(--radius-pill)] border-2 border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--text)] transition-transform duration-150 ease-[var(--ease-out)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)] active:scale-[0.97] disabled:opacity-45 ${className}`}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  );
});

export function Chip({
  children,
  selected = false,
  onRemove,
  onClick,
}: {
  children: ReactNode;
  selected?: boolean;
  onRemove?: () => void;
  onClick?: () => void;
}) {
  return (
    <span
      data-selected={selected}
      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-pill)] border-2 px-4 py-1 text-sm font-bold tracking-[-0.01em] transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
        selected
          ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]"
      }`}
    >
      {onClick ? (
        <button type="button" onClick={onClick} aria-pressed={selected} className="min-h-[32px]">
          {children}
        </button>
      ) : (
        <span>{children}</span>
      )}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-sm leading-none"
        >
          ×
        </button>
      ) : null}
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "info" | "warn" | "accent";
}) {
  const toneClass =
    tone === "accent"
      ? "bg-[var(--accent)] text-[#000000] border-[var(--border-strong)]"
      : tone === "info"
        ? "bg-[var(--basil,var(--sage))] text-[var(--text)] border-[var(--border)]"
        : tone === "warn"
          ? "bg-[var(--butter)] text-[var(--text)] border-[var(--border)]"
          : "bg-[var(--cream)] text-[var(--text)] border-[var(--border)]";

  return (
    <span
      data-tone={tone}
      className={`inline-flex items-center rounded-[var(--radius-pill)] border px-3 py-1 text-xs font-bold tracking-[-0.01em] ${toneClass}`}
    >
      {children}
    </span>
  );
}

export function Avatar({
  name,
  src,
}: {
  name: string;
  src?: string | null;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        width={40}
        height={40}
        className="h-10 w-10 rounded-full object-cover border-2 border-[var(--border-strong)]"
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--cream)] text-sm font-extrabold text-[var(--text)]"
    >
      {initials || "?"}
    </span>
  );
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "surface" | "butter" | "sage" | "blush" | "cream";
}

const CARD_BACKGROUNDS: Record<NonNullable<CardProps["variant"]>, string | undefined> = {
  surface: undefined,
  butter: "linear-gradient(155deg, var(--butter) 0%, var(--butter-deep) 100%)",
  sage: "linear-gradient(155deg, var(--basil, var(--sage)) 0%, var(--sage-deep) 100%)",
  blush: "linear-gradient(155deg, var(--blush) 0%, var(--blush-deep) 100%)",
  cream: "linear-gradient(155deg, var(--cream) 0%, var(--cream-deep) 100%)",
};

export function Card({
  variant = "surface",
  className = "",
  style,
  children,
  ...rest
}: CardProps) {
  const bgGradient = CARD_BACKGROUNDS[variant];
  return (
    <div
      data-card-variant={variant}
      style={{
        ...(bgGradient ? { backgroundImage: bgGradient } : {}),
        ...style,
      }}
      className={`rounded-[var(--radius-card)] border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
