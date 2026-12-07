interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
}

export class WakeLockController {
  private sentinel: WakeLockSentinelLike | null = null;
  private enabled = true;
  private wanted = false;
  private removeVisListener: (() => void) | null = null;

  constructor(
    private readonly nav: NavigatorWithWakeLock | undefined = typeof navigator !== "undefined"
      ? (navigator as unknown as NavigatorWithWakeLock)
      : undefined,
  ) {}

  isSupported(): boolean {
    return Boolean(this.nav?.wakeLock?.request);
  }

  isActive(): boolean {
    return Boolean(this.sentinel && !this.sentinel.released);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      void this.release();
    }
  }

  async request(): Promise<boolean> {
    this.wanted = true;
    if (!this.enabled || !this.nav?.wakeLock?.request) return false;
    try {
      this.sentinel = await this.nav.wakeLock.request("screen");
      return true;
    } catch {
      this.sentinel = null;
      return false;
    }
  }

  async release(): Promise<void> {
    this.wanted = false;
    const current = this.sentinel;
    this.sentinel = null;
    if (current && !current.released) {
      await Promise.resolve(current.release?.()).catch(() => undefined);
    }
  }

  attachVisibilityRestore(): () => void {
    if (typeof document === "undefined") return () => undefined;
    const onVisibility = () => {
      if (document.visibilityState === "visible" && this.wanted && this.enabled && !this.isActive()) {
        void this.request();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    this.removeVisListener = () => document.removeEventListener("visibilitychange", onVisibility);
    return this.removeVisListener;
  }

  destroy(): void {
    this.removeVisListener?.();
    this.removeVisListener = null;
    void this.release();
  }
}
