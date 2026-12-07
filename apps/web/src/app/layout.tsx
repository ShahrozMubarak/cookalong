import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { AppShell } from "@/components/AppShell";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MockProvider } from "@/components/MockProvider";
import { PwaRuntime } from "@/components/PwaRuntime";
import { getClientEnv } from "@/lib/env";
import { QueryProvider } from "@/lib/query";
import "./globals.css";

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: "Cook along step by step with creator voice guidance.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#111827",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const env = getClientEnv();
  return (
    <html lang="en">
      <body>
        <ErrorBoundary>
          <QueryProvider>
            <ToastProvider>
              <MockProvider enabled={env.NEXT_PUBLIC_API_MODE === "mock"}>
                <PwaRuntime apiMode={env.NEXT_PUBLIC_API_MODE} />
                <AppShell>{children}</AppShell>
              </MockProvider>
            </ToastProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
