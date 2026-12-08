import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getTargetBarCount } from "@/features/landing/VoiceLineCanvas";
import { webGLManager } from "./webglManager";

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("UI Stage 22 — Performance Pass & WebGL Single-Context Budget", () => {
  afterEach(() => {
    webGLManager.reset();
  });

  it("enforces at most one active WebGL context and tears down evicted contexts", () => {
    const relA = vi.fn();
    const relB = vi.fn();

    webGLManager.acquire("scene-a", relA);
    expect(webGLManager.getActiveId()).toBe("scene-a");
    expect(relA).not.toHaveBeenCalled();

    webGLManager.acquire("scene-b", relB);
    expect(relA).toHaveBeenCalledTimes(1);
    expect(webGLManager.getActiveId()).toBe("scene-b");

    webGLManager.release("scene-b");
    expect(webGLManager.getActiveId()).toBeNull();
  });

  it("halves VoiceLine bar count cleanly under adaptive throttle mode", () => {
    expect(getTargetBarCount(1280, false)).toBe(96);
    expect(getTargetBarCount(1280, true)).toBe(48);
    expect(getTargetBarCount(390, false)).toBe(48);
    expect(getTargetBarCount(390, true)).toBe(24);
  });

  it("never statically imports 'three' in initial bundle paths", () => {
    const srcRoot = path.resolve(__dirname, "../..");
    const files = collectSourceFiles(srcRoot);
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(
        /^\s*import\s+.+\s+from\s+["']three["']/m.test(content),
        `Found static import from 'three' in ${path.relative(srcRoot, file)}`,
      ).toBe(false);
    }
  });
});
