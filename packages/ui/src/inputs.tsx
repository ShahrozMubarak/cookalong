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
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
      </label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        className={`ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 py-2 text-sm ${className}`}
        {...rest}
      />
      {error ? (
        <span id={errId} role="alert" className="text-xs">
          {error}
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
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={errId}
        className={`border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 py-2 text-sm ${className}`}
        {...rest}
      />
      {error ? (
        <span id={errId} role="alert" className="text-xs">
          {error}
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
    <div className="flex flex-col gap-1">
      <label id={`${id}-lbl`} htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <RadixSelect.Root value={value} onValueChange={onValueChange}>
        <RadixSelect.Trigger
          id={id}
          aria-labelledby={`${id}-lbl`}
          className="ui-touch-target inline-flex items-center justify-between border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 py-2 text-sm"
        >
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon aria-hidden="true">▾</RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            className="z-50 border border-[var(--ui-border)] bg-[var(--ui-bg)] p-1"
          >
            <RadixSelect.Viewport>
              {options.map((opt) => (
                <RadixSelect.Item
                  key={opt.value}
                  value={opt.value}
                  className="cursor-pointer px-3 py-2 text-sm"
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
    <label htmlFor={id} className="inline-flex min-h-[44px] items-center gap-2 text-sm">
      <RadixCheckbox.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="flex h-5 w-5 items-center justify-center border border-[var(--ui-border)] bg-[var(--ui-bg)]"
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
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="relative inline-flex h-6 w-11 items-center border border-[var(--ui-border)] bg-[var(--ui-surface)]"
      >
        <RadixSwitch.Thumb className="block h-4 w-4 translate-x-1 bg-[var(--ui-fg)] transition-transform data-[state=checked]:translate-x-6" />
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
      <span className="text-sm font-medium">{label}</span>
      <RadixSlider.Root
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={onValueChange}
        className="relative flex h-6 w-full touch-none select-none items-center"
      >
        <RadixSlider.Track className="relative h-1 w-full bg-[var(--ui-border)]">
          <RadixSlider.Range className="absolute h-full bg-[var(--ui-fg)]" />
        </RadixSlider.Track>
        <RadixSlider.Thumb className="block h-5 w-5 border border-[var(--ui-fg)] bg-[var(--ui-bg)]" />
      </RadixSlider.Root>
    </div>
  );
}
