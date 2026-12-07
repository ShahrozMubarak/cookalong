import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MockProvider } from "@/components/MockProvider";
import { getClientEnv } from "@/lib/env";
import { QueryProvider } from "@/lib/query";
import "./globals.css";

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: "Cook along step by step with creator voice guidance.",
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
                {children}
              </MockProvider>
            </ToastProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
