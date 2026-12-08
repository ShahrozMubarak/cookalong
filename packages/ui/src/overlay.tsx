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
      <RadixTabs.List className="inline-flex flex-wrap gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface-2)] p-1">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="ui-touch-target rounded-[var(--radius-pill)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition-colors duration-150 data-[state=active]:bg-[var(--ink)] data-[state=active]:text-[color:var(--text-inverse)]"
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
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
        <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-[var(--shadow-float)]">
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-xl font-bold tracking-tight">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target inline-flex items-center justify-center rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-base font-bold"
            >
              ×
            </RadixDialog.Close>
          </div>
          {description ? (
            <RadixDialog.Description className="mt-1.5 text-sm font-medium text-[var(--text)]">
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
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
        <RadixDialog.Content
          data-sheet-mode={isDesktop ? "side" : "bottom"}
          className={
            isDesktop
              ? "fixed bottom-0 right-0 top-0 z-50 w-[min(90vw,420px)] overflow-y-auto rounded-l-[var(--radius-card)] border-l border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-[var(--shadow-float)]"
              : "fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-[var(--radius-sheet)] border-t border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-[var(--shadow-float)]"
          }
        >
          <div className="flex items-center justify-between gap-4">
            <RadixDialog.Title className="text-lg font-bold tracking-tight">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target inline-flex items-center justify-center rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-base font-bold"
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
          className="z-50 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text)] shadow-[var(--shadow-float)]"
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
          className="z-50 min-w-[200px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-sm font-semibold text-[var(--text)] shadow-[var(--shadow-float)]"
        >
          {items.map((item) => (
            <RadixDropdown.Item
              key={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className="ui-touch-target flex cursor-pointer items-center rounded-[10px] px-3 py-2 hover:bg-[var(--surface-2)]"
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
            className="z-50 rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[color:var(--text-inverse)]"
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
              <RadixToast.Title className="font-semibold">{item.title}</RadixToast.Title>
              {item.onUndo ? (
                <RadixToast.Action
                  altText={item.undoLabel ?? "Undo"}
                  onClick={item.onUndo}
                  className="underline text-xs font-semibold text-[#FFFFFF]"
                >
                  {item.undoLabel ?? "Undo"}
                </RadixToast.Action>
              ) : null}
            </div>
            {item.description ? (
              <RadixToast.Description className="mt-1 text-xs text-[#FFFFFF]">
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
