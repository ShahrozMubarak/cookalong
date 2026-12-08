"use client";

import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import {
  Checkbox as RadixCheckbox,
  Select as RadixSelect,
  Slider as RadixSlider,
  Switch as RadixSwitch,
} from "radix-ui";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, id, className = "", ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errId = error ? `${fieldId}-err` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-semibold text-[color:var(--text)]">
        {label}
      </label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        className={`ui-touch-target rounded-[var(--radius-control)] border bg-[var(--surface)] px-4 py-2.5 text-base font-medium text-[color:var(--text)] transition-[border-color] duration-150 focus:border-2 focus:border-[var(--border-strong)] ${
          error ? "border-2 border-[var(--border-strong)]" : "border-[var(--border)]"
        } ${className}`}
        {...rest}
      />
      {error ? (
        <span id={errId} role="alert" className="text-sm font-bold text-[color:var(--text)]">
          ! {error}
        </span>
      ) : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, className = "", ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errId = error ? `${fieldId}-err` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-semibold text-[var(--text)]">
        {label}
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        className={`min-h-[88px] rounded-[var(--radius-control)] border bg-[var(--surface)] px-4 py-2.5 text-base font-medium text-[var(--text)] transition-colors duration-150 focus:border-2 focus:border-[var(--border-strong)] ${
          error ? "border-2 border-[var(--border-strong)]" : "border-[var(--border)]"
        } ${className}`}
        {...rest}
      />
      {error ? (
        <span id={errId} role="alert" className="text-sm font-bold text-[var(--text)]">
          ! {error}
        </span>
      ) : null}
    </div>
  );
});

export function Select({
  label,
  value,
  onValueChange,
  options,
  placeholder = "Select",
}: {
  label: string;
  value?: string;
  onValueChange: (val: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label id={`${id}-lbl`} htmlFor={id} className="text-sm font-semibold text-[var(--text)]">
        {label}
      </label>
      <RadixSelect.Root value={value} onValueChange={onValueChange}>
        <RadixSelect.Trigger
          id={id}
          aria-labelledby={`${id}-lbl`}
          className="ui-touch-target inline-flex items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-base font-medium text-[var(--text)]"
        >
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon aria-hidden="true">▾</RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            className="z-50 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--text)] shadow-[var(--shadow-float)]"
          >
            <RadixSelect.Viewport>
              {options.map((opt) => (
                <RadixSelect.Item
                  key={opt.value}
                  value={opt.value}
                  className="ui-touch-target flex cursor-pointer items-center rounded-[10px] px-3 py-2 text-base font-medium hover:bg-[var(--surface-2)]"
                >
                  <RadixSelect.ItemText>{opt.label}</RadixSelect.ItemText>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="inline-flex min-h-[44px] items-center gap-3 text-base font-medium text-[var(--text)] cursor-pointer">
      <RadixCheckbox.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="flex h-6 w-6 items-center justify-center rounded-[7px] border-2 border-[var(--border-strong)] bg-[var(--surface)] text-sm font-bold text-[color:var(--text-inverse)] data-[state=checked]:bg-[var(--ink)]"
      >
        <RadixCheckbox.Indicator>✓</RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <span>{label}</span>
    </label>
  );
}

export function Switch({
  label,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <label htmlFor={id} className="text-base font-medium text-[var(--text)] cursor-pointer">
        {label}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="relative inline-flex h-7 w-12 items-center rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--surface-2)] transition-colors duration-200 ease-[var(--ease-out)] data-[state=checked]:bg-[var(--ink)]"
      >
        <RadixSwitch.Thumb className="block h-5 w-5 translate-x-1 rounded-full bg-[var(--ink)] transition-transform duration-200 ease-[var(--ease-out)] data-[state=checked]:translate-x-6 data-[state=checked]:bg-[var(--text-inverse)]" />
      </RadixSwitch.Root>
    </div>
  );
}

export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onValueChange,
}: {
  label: string;
  value: number[];
  min?: number;
  max?: number;
  step?: number;
  onValueChange: (val: number[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[var(--text)]">{label}</span>
      <RadixSlider.Root
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={onValueChange}
        className="relative flex min-h-[44px] w-full touch-none select-none items-center"
      >
        <RadixSlider.Track className="relative h-1.5 w-full rounded-full bg-[var(--border)]">
          <RadixSlider.Range className="absolute h-full rounded-full bg-[var(--accent)]" />
        </RadixSlider.Track>
        <RadixSlider.Thumb
          aria-label={label}
          className="block h-6 w-6 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface)] transition-transform duration-150 active:scale-110"
        />
      </RadixSlider.Root>
    </div>
  );
}
