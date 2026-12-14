"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  Dialog as RadixDialog,
  DropdownMenu as RadixDropdown,
  Popover as RadixPopover,
  Tabs as RadixTabs,
  Toast as RadixToast,
  Tooltip as RadixTooltip,
} from "radix-ui";
import { useMediaQuery } from "./a11y";

export function Tabs({
  defaultValue,
  value,
  onValueChange,
  items,
}: {
  defaultValue?: string;
  value?: string;
  onValueChange?: (val: string) => void;
  items: Array<{ value: string; label: string; content: ReactNode }>;
}) {
  return (
    <RadixTabs.Root defaultValue={defaultValue} value={value} onValueChange={onValueChange}>
      <RadixTabs.List className="flex w-fit max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1 rv-scrollbar-hide">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="ui-touch-target shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-[var(--ink-muted)] transition-[color,background-color,box-shadow] duration-150 ease-[var(--ease-out)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] data-[state=active]:bg-[var(--ink)] data-[state=active]:text-[color:var(--ink-inverse)] data-[state=active]:shadow-[var(--shadow-sm)]"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="pt-5">
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  trigger,
  children,
}: {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  title: string;
  description?: string;
  trigger?: ReactNode;
  children: ReactNode;
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger> : null}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[var(--shadow-float)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-base font-bold text-[var(--ink)] transition-colors duration-150 hover:border-[var(--border-hover)] hover:bg-[var(--cream)]"
            >
              ×
            </RadixDialog.Close>
          </div>
          {description ? (
            <RadixDialog.Description className="mt-1.5 text-sm font-medium text-[var(--ink-muted)]">
              {description}
            </RadixDialog.Description>
          ) : null}
          <div className="mt-5">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function Sheet({
  open,
  onOpenChange,
  title,
  trigger,
  children,
}: {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  title: string;
  trigger?: ReactNode;
  children: ReactNode;
}) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger> : null}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <RadixDialog.Content
          data-sheet-mode={isDesktop ? "side" : "bottom"}
          className={
            isDesktop
              ? "fixed bottom-0 right-0 top-0 z-50 w-[min(90vw,420px)] overflow-y-auto rounded-l-[var(--radius-card)] border-l border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[var(--shadow-float)] focus:outline-none"
              : "fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-[var(--radius-sheet)] border-t border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--ink)] shadow-[var(--shadow-float)] focus:outline-none"
          }
        >
          <div className="flex items-center justify-between gap-4">
            <RadixDialog.Title className="text-lg font-bold tracking-tight text-[var(--ink)]">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-base font-bold text-[var(--ink)] transition-colors duration-150 hover:border-[var(--border-hover)] hover:bg-[var(--cream)]"
            >
              ×
            </RadixDialog.Close>
          </div>
          <div className="mt-4">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function Popover({
  trigger,
  children,
}: {
  trigger: ReactNode;
  children: ReactNode;
}) {
  return (
    <RadixPopover.Root>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          sideOffset={8}
          className="z-50 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--ink)] shadow-[var(--shadow-float)] focus:outline-none"
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

export function Menu({
  trigger,
  items,
}: {
  trigger: ReactNode;
  items: Array<{ label: string; onSelect: () => void; disabled?: boolean }>;
}) {
  return (
    <RadixDropdown.Root>
      <RadixDropdown.Trigger asChild>{trigger}</RadixDropdown.Trigger>
      <RadixDropdown.Portal>
        <RadixDropdown.Content
          sideOffset={8}
          className="z-50 min-w-[200px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-sm font-semibold text-[var(--ink)] shadow-[var(--shadow-float)] focus:outline-none"
        >
          {items.map((item) => (
            <RadixDropdown.Item
              key={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className="ui-touch-target flex cursor-pointer items-center rounded-[10px] px-3 py-2 text-[var(--ink)] outline-none transition-colors hover:bg-[var(--cream)] focus:bg-[var(--cream)] data-[highlighted]:bg-[var(--cream)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
            >
              {item.label}
            </RadixDropdown.Item>
          ))}
        </RadixDropdown.Content>
      </RadixDropdown.Portal>
    </RadixDropdown.Root>
  );
}

export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  return (
    <RadixTooltip.Provider>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            sideOffset={6}
            className="z-50 rounded-full border border-[var(--border)] bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[color:var(--ink-inverse)] shadow-[var(--shadow-sm)]"
          >
            {content}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: "info" | "success" | "error";
  undoLabel?: string;
  onUndo?: () => void;
}

const ToastContext = createContext<{ notify: (toast: Omit<ToastItem, "id">) => void } | null>(null);

export interface ToastProviderProps {
  children: ReactNode;
  onNotify?: (toast: ToastItem) => void;
  suppressDefaultRenderer?: boolean;
}

const TOAST_DOT: Record<NonNullable<ToastItem["tone"]>, string> = {
  info: "bg-[var(--butter)]",
  success: "bg-[var(--basil)]",
  error: "bg-[var(--accent)]",
};

export function ToastProvider({
  children,
  onNotify,
  suppressDefaultRenderer = false,
}: ToastProviderProps) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const nextItem: ToastItem = { ...toast, id };
      onNotify?.(nextItem);
      if (!suppressDefaultRenderer) {
        setItems((prev) => [...prev.slice(-3), nextItem]);
      }
    },
    [onNotify, suppressDefaultRenderer],
  );

  if (suppressDefaultRenderer) {
    return <ToastContext.Provider value={{ notify }}>{children}</ToastContext.Provider>;
  }

  return (
    <ToastContext.Provider value={{ notify }}>
      <RadixToast.Provider swipeDirection="right">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            onOpenChange={(open) => {
              if (!open) setItems((prev) => prev.filter((t) => t.id !== item.id));
            }}
            className="rounded-[20px] border border-[var(--island-border)] bg-[var(--island)] px-4 py-3 text-sm text-[#FFFFFF] shadow-[var(--shadow-float)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${TOAST_DOT[item.tone ?? "info"]}`}
                />
                <RadixToast.Title className="font-semibold text-[#FFFFFF]">
                  {item.title}
                </RadixToast.Title>
              </div>
              {item.onUndo ? (
                <RadixToast.Action
                  altText={item.undoLabel ?? "Undo"}
                  onClick={item.onUndo}
                  className="text-xs font-semibold text-[var(--accent-text)] underline"
                >
                  {item.undoLabel ?? "Undo"}
                </RadixToast.Action>
              ) : null}
            </div>
            {item.description ? (
              <RadixToast.Description className="mt-1 pl-5 text-xs text-white/80">
                {item.description}
              </RadixToast.Description>
            ) : null}
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { notify: () => {} };
  }
  return ctx;
}
