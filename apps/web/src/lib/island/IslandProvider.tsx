"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@cookalong/ui";
import { Island } from "./Island";
import { IslandActivitySync } from "./IslandActivitySync";
import { island } from "./store";

export function IslandProvider({ children }: { children: ReactNode }) {
  return (
    <ToastProvider suppressDefaultRenderer onNotify={(toast) => island.showToast(toast)}>
      {children}
      <IslandActivitySync />
      <Island />
    </ToastProvider>
  );
}
