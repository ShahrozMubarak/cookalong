"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", className = "", type = "button", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-variant={variant}
      className={`ui-touch-target inline-flex items-center justify-center gap-2 border border-[var(--ui-border)] px-3 py-2 text-sm disabled:opacity-50 ${className}`}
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
      className={`ui-touch-target inline-flex items-center justify-center border border-[var(--ui-border)] p-2 disabled:opacity-50 ${className}`}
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
      className="inline-flex items-center gap-1 border border-[var(--ui-border)] px-2 py-1 text-xs"
    >
      {onClick ? (
        <button type="button" onClick={onClick} aria-pressed={selected} className="min-h-[28px]">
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
          className="px-1 text-xs"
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
  tone?: "neutral" | "info" | "warn";
}) {
  return (
    <span
      data-tone={tone}
      className="inline-flex items-center border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-0.5 text-xs"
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
        width={36}
        height={36}
        className="h-9 w-9 rounded-full object-cover border border-[var(--ui-border)]"
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface)] text-xs font-medium"
    >
      {initials || "?"}
    </span>
  );
}
