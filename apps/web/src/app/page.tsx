"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@cookalong/config";
import LandingStage1 from "@/features/landing/stage1/LandingStage1";

function hasSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim().startsWith("rv_session="));
}

export default function HomePage() {
  const router = useRouter();
  const [isAuthed, setIsAuthed] = useState(false);

  useEffect(() => {
    const authed = hasSessionCookie();
    const params = new URLSearchParams(window.location.search);
    const forceLanding = params.get("landing") === "1";
    setIsAuthed(authed);

    if (authed && !forceLanding) {
      router.replace(ROUTES.feed);
    }
  }, [router]);

  if (isAuthed) return null;
  return <LandingStage1 />;
}
