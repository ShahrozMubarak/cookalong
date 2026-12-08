type ReleaseCallback = () => void;

class SingleWebGLContextRegistry {
  private activeId: string | null = null;
  private onRelease: ReleaseCallback | null = null;

  acquire(id: string, onRelease: ReleaseCallback): void {
    if (this.activeId && this.activeId !== id) {
      try {
        this.onRelease?.();
      } catch {
        // Ignore teardown failures on evicted WebGL contexts
      }
    }
    this.activeId = id;
    this.onRelease = onRelease;
  }

  release(id: string): void {
    if (this.activeId === id) {
      this.activeId = null;
      this.onRelease = null;
    }
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  reset(): void {
    this.onRelease?.();
    this.activeId = null;
    this.onRelease = null;
  }
}

export const webGLManager = new SingleWebGLContextRegistry();
