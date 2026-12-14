import "@fontsource-variable/inter";
import { DynaPuff, Instrument_Serif } from "next/font/google";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { AppShell } from "@/components/AppShell";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MockProvider } from "@/components/MockProvider";
import { PwaRuntime } from "@/components/PwaRuntime";
import { getClientEnv } from "@/lib/env";
import { IslandProvider } from "@/lib/island";
import { MotionProvider } from "@/lib/motion";
import { QueryProvider } from "@/lib/query";
import "./globals.css";

const dynaPuff = DynaPuff({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-hero-display",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-editorial-serif",
  display: "swap",
});

const THEME_PREPAINT_SCRIPT = `(()=>{try{var t=localStorage.getItem("cookalong.theme.v1");if(t!=="light"&&t!=="dark"){var s=localStorage.getItem("cookalong.ui.v1");if(s){var p=JSON.parse(s);t=p&&p.state&&p.state.themePreference||t}}var d=t==="dark"||((!t||t==="system")&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=d?"dark":"light";document.documentElement.dataset.theme=r;document.documentElement.style.colorScheme=r;}catch(e){document.documentElement.dataset.theme="light";document.documentElement.style.colorScheme="light";}})();`;

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: "Cook along step by step with creator voice guidance.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0C" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const env = getClientEnv();
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${dynaPuff.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script id="cookalong-theme-init">{THEME_PREPAINT_SCRIPT}</script>
      </head>
      <body>
        <ErrorBoundary>
          <QueryProvider>
            <MotionProvider>
              <IslandProvider>
                <MockProvider enabled={env.NEXT_PUBLIC_API_MODE === "mock"}>
                  <PwaRuntime apiMode={env.NEXT_PUBLIC_API_MODE} />
                  <AppShell>{children}</AppShell>
                </MockProvider>
              </IslandProvider>
            </MotionProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
