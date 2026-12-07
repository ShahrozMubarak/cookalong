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
      <RadixTabs.List className="flex flex-wrap gap-1 border-b border-[var(--ui-border)]">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="ui-touch-target border-b-2 border-transparent px-3 py-2 text-sm data-[state=active]:border-[var(--ui-fg)]"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="pt-4">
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
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 border border-[var(--ui-border)] bg-[var(--ui-bg)] p-6">
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-lg font-semibold">{title}</RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target border border-[var(--ui-border)] px-2"
            >
              ×
            </RadixDialog.Close>
          </div>
          {description ? (
            <RadixDialog.Description className="mt-1 text-sm text-[var(--ui-muted)]">
              {description}
            </RadixDialog.Description>
          ) : null}
          <div className="mt-4">{children}</div>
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
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <RadixDialog.Content
          data-sheet-mode={isDesktop ? "side" : "bottom"}
          className={
            isDesktop
              ? "fixed bottom-0 right-0 top-0 z-50 w-[min(90vw,400px)] border-l border-[var(--ui-border)] bg-[var(--ui-bg)] p-6 overflow-y-auto"
              : "fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] border-t border-[var(--ui-border)] bg-[var(--ui-bg)] p-4 overflow-y-auto"
          }
        >
          <div className="flex items-center justify-between gap-4">
            <RadixDialog.Title className="text-base font-semibold">{title}</RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="ui-touch-target border border-[var(--ui-border)] px-2"
            >
              ×
            </RadixDialog.Close>
          </div>
          <div className="mt-3">{children}</div>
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
          sideOffset={6}
          className="z-50 border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 text-sm"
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
          sideOffset={6}
          className="z-50 min-w-[180px] border border-[var(--ui-border)] bg-[var(--ui-bg)] p-1 text-sm"
        >
          {items.map((item) => (
            <RadixDropdown.Item
              key={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className="ui-touch-target flex cursor-pointer items-center px-3 py-2"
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
            sideOffset={4}
            className="z-50 border border-[var(--ui-border)] bg-[var(--ui-fg)] px-2 py-1 text-xs text-[var(--ui-bg)]"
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

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev.slice(-3), { ...toast, id }]);
  }, []);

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
            className="border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 text-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <RadixToast.Title className="font-medium">{item.title}</RadixToast.Title>
              {item.onUndo ? (
                <RadixToast.Action
                  altText={item.undoLabel ?? "Undo"}
                  onClick={item.onUndo}
                  className="underline text-xs"
                >
                  {item.undoLabel ?? "Undo"}
                </RadixToast.Action>
              ) : null}
            </div>
            {item.description ? (
              <RadixToast.Description className="mt-1 text-xs text-[var(--ui-muted)]">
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
