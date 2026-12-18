"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type VoiceState = "idle" | "starting" | "speaking" | "failed";

/** Speak only after a tap. An obsolete utterance must never change a newer one. */
export function useStepVoice() {
  const [state, setState] = useState<VoiceState>("idle");
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const timeout = useRef<number | undefined>(undefined);

  const release = useCallback(() => {
    window.clearTimeout(timeout.current);
    if (!active.current) return;
    active.current = null;
    window.speechSynthesis?.cancel();
  }, []);

  const stop = useCallback(() => {
    release();
    setState("idle");
  }, [release]);

  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      release();
    };
  }, [release, stop]);

  function toggle(text: string) {
    if (active.current) {
      stop();
      return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setState("failed");
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      active.current = utterance;
      utterance.lang = "en-US";
      utterance.rate = 0.94;
      const finish = (next: VoiceState) => {
        if (active.current !== utterance) return;
        active.current = null;
        window.clearTimeout(timeout.current);
        setState(next);
      };
      utterance.onstart = () => {
        if (active.current !== utterance) return;
        window.clearTimeout(timeout.current);
        setState("speaking");
      };
      utterance.onend = () => finish("idle");
      utterance.onerror = () => finish("failed");
      setState("starting");
      timeout.current = window.setTimeout(() => {
        if (active.current !== utterance) return;
        release();
        setState("failed");
      }, 6500);
      window.speechSynthesis.speak(utterance);
    } catch {
      release();
      setState("failed");
    }
  }

  return { state, toggle, stop, busy: state === "starting" || state === "speaking" };
}
