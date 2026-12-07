"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";

const LandingMount = dynamic(
  () => import("@/features/landing/LandingMount").then((m) => m.LandingMount),
  {
    ssr: false,
    loading: () => (
      <div className="p-6" role="status" aria-live="polite">
        {copy.common.loading}
      </div>
    ),
  },
);

function hasSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim().startsWith("rv_session="));
}

export default function HomePage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const authed = hasSessionCookie();
    const params = new URLSearchParams(window.location.search);
    const forceLanding = params.get("landing") === "1";
    setIsAuthed(authed);

    if (authed && !forceLanding) {
      setRedirecting(true);
      router.replace(ROUTES.feed);
      return;
    }
    setChecked(true);
  }, [router]);

  if (!checked || redirecting) {
    return (
      <div className="p-6" role="status" aria-live="polite">
        {copy.common.loading}
      </div>
    );
  }

  return <LandingMount isAuthed={isAuthed} />;
}
