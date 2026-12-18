"use client";

import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "basil" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--ink)] text-[color:var(--ink-inverse)] border border-transparent hover:opacity-92",
  accent:
    "bg-[var(--accent)] text-[#0B0B0C] border border-transparent shadow-[var(--shadow-accent)] hover:bg-[var(--accent-press)]",
  secondary:
    "bg-[var(--cream)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--cream-deep)] hover:border-[var(--border-hover)]",
  basil:
    "bg-[var(--basil)] text-[var(--basil-text)] border border-[color-mix(in_srgb,var(--basil-text)_18%,transparent)] hover:bg-[var(--basil-deep)]",
  ghost:
    "bg-transparent text-[var(--ink)] border border-transparent hover:bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]",
  danger:
    "bg-[var(--danger)] text-[#FFFFFF] border border-transparent hover:bg-[var(--danger-press)]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] px-3.5 py-1.5 text-sm",
  md: "ui-touch-target px-5 py-2.5 text-base",
  lg: "min-h-[50px] px-6 py-3 text-base",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    icon,
    leftIcon,
    rightIcon,
    className = "",
    type = "button",
    children,
    ...rest
  },
  ref,
) {
  const leading = leftIcon ?? icon;
  return (
    <button
      ref={ref}
      type={type}
      data-variant={variant}
      data-size={size}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold tracking-[-0.015em] transition-[transform,background-color,border-color,box-shadow,opacity] duration-[170ms] ease-[var(--ease-out)] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0 ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {leading ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {leading}
        </span>
      ) : null}
      {children}
      {rightIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
});

export type IconButtonVariant = "surface" | "cream" | "accent" | "basil" | "ghost";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  pressed?: boolean;
  icon: ReactNode;
  variant?: IconButtonVariant;
}

const ICON_BUTTON_VARIANTS: Record<IconButtonVariant, string> = {
  surface:
    "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--cream)]",
  cream:
    "border border-[var(--border)] bg-[var(--cream)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--cream-deep)]",
  accent:
    "border border-transparent bg-[var(--accent)] text-[#0B0B0C] shadow-[var(--shadow-accent)] hover:bg-[var(--accent-press)]",
  basil:
    "border border-[color-mix(in_srgb,var(--basil-text)_18%,transparent)] bg-[var(--basil)] text-[var(--basil-text)] hover:bg-[var(--basil-deep)]",
  ghost:
    "border border-transparent bg-transparent text-[var(--ink)] hover:bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]",
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, pressed, icon, variant = "surface", className = "", type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      data-variant={variant}
      className={`ui-touch-target inline-flex items-center justify-center rounded-full p-2.5 transition-[transform,background-color,border-color,box-shadow] duration-[170ms] ease-[var(--ease-out)] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.95] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0 ${ICON_BUTTON_VARIANTS[variant]} ${className}`}
      {...rest}
    >
      <span aria-hidden="true" className="inline-flex items-center justify-center">
        {icon}
      </span>
    </button>
  );
});

export type CulinaryTone =
  | "default"
  | "active"
  | "tomato"
  | "basil"
  | "butter"
  | "blush"
  | "cream";

const CHIP_TONES: Record<CulinaryTone, string> = {
  default:
    "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--cream)]",
  active:
    "border-transparent bg-[var(--ink)] text-[color:var(--ink-inverse)] shadow-[var(--shadow-sm)]",
  tomato:
    "border-transparent bg-[var(--accent)] text-[#0B0B0C] hover:bg-[var(--accent-press)]",
  basil:
    "border-[color-mix(in_srgb,var(--basil-text)_18%,transparent)] bg-[var(--basil)] text-[var(--basil-text)] hover:bg-[var(--basil-deep)]",
  butter:
    "border-[color-mix(in_srgb,var(--butter-text)_18%,transparent)] bg-[var(--butter)] text-[var(--butter-text)] hover:bg-[var(--butter-deep)]",
  blush:
    "border-[color-mix(in_srgb,var(--blush-text)_18%,transparent)] bg-[var(--blush)] text-[var(--blush-text)] hover:bg-[var(--blush-deep)]",
  cream:
    "border-[var(--border)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--cream-deep)]",
};

export function Chip({
  children,
  selected = false,
  tone = "default",
  icon,
  className = "",
  onRemove,
  onClick,
}: {
  children: ReactNode;
  selected?: boolean;
  tone?: CulinaryTone;
  icon?: ReactNode;
  className?: string;
  onRemove?: () => void;
  onClick?: () => void;
}) {
  const effectiveTone: CulinaryTone = selected ? "active" : tone;
  return (
    <span
      data-selected={selected}
      data-tone={effectiveTone}
      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1 text-sm font-semibold tracking-[-0.01em] transition-[transform,background-color,border-color] duration-[170ms] ease-[var(--ease-out)] active:scale-[0.97] [&_svg]:shrink-0 ${CHIP_TONES[effectiveTone]} ${className}`}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-pressed={selected}
          className="inline-flex min-h-[32px] items-center gap-1.5"
        >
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
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-sm leading-none transition-colors hover:bg-black/10"
        >
          ×
        </button>
      ) : null}
    </span>
  );
}

export type BadgeTone =
  | "neutral"
  | "info"
  | "warn"
  | "accent"
  | "default"
  | "active"
  | "tomato"
  | "basil"
  | "butter"
  | "blush"
  | "cream";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-[var(--cream)] text-[var(--ink)] border-[var(--border)]",
  default: "bg-[var(--cream)] text-[var(--ink)] border-[var(--border)]",
  cream: "bg-[var(--cream)] text-[var(--ink)] border-[var(--border)]",
  active: "bg-[var(--ink)] text-[color:var(--ink-inverse)] border-transparent",
  info: "bg-[var(--basil)] text-[var(--basil-text)] border-[color-mix(in_srgb,var(--basil-text)_18%,transparent)]",
  basil:
    "bg-[var(--basil)] text-[var(--basil-text)] border-[color-mix(in_srgb,var(--basil-text)_18%,transparent)]",
  warn: "bg-[var(--butter)] text-[var(--butter-text)] border-[color-mix(in_srgb,var(--butter-text)_18%,transparent)]",
  butter:
    "bg-[var(--butter)] text-[var(--butter-text)] border-[color-mix(in_srgb,var(--butter-text)_18%,transparent)]",
  blush:
    "bg-[var(--blush)] text-[var(--blush-text)] border-[color-mix(in_srgb,var(--blush-text)_18%,transparent)]",
  accent: "bg-[var(--accent)] text-[#0B0B0C] border-transparent",
  tomato: "bg-[var(--accent)] text-[#0B0B0C] border-transparent",
};

export function Badge({
  children,
  tone = "neutral",
  icon,
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <span
      data-tone={tone}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-[-0.01em] [&_svg]:shrink-0 ${BADGE_TONES[tone]} ${className}`}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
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
        className="h-10 w-10 rounded-full border border-[var(--border-hover)] object-cover"
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--cream)] text-sm font-extrabold text-[var(--ink)]"
    >
      {initials || "?"}
    </span>
  );
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "surface" | "butter" | "basil" | "sage" | "blush" | "cream";
}

const CARD_BACKGROUNDS: Record<NonNullable<CardProps["variant"]>, string | undefined> = {
  surface: undefined,
  butter: "linear-gradient(155deg, var(--butter) 0%, var(--butter-deep) 100%)",
  basil: "linear-gradient(155deg, var(--basil) 0%, var(--basil-deep) 100%)",
  sage: "linear-gradient(155deg, var(--basil) 0%, var(--basil-deep) 100%)",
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
      className={`rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[var(--shadow-sm)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
