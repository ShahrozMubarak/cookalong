"use client";

export interface SseEventMessage {
  id: string;
  event: string;
  data: string;
}

export interface SseConnectionOptions {
  url: string;
  initialLastEventId?: string;
  onEvent: (msg: SseEventMessage) => void;
  onStatusChange?: (status: "connecting" | "open" | "reconnecting" | "closed") => void;
  fetchImpl?: typeof fetch;
  reconnectDelayMs?: number;
  maxReconnects?: number;
}

export function parseSseFrames(chunk: string): {
  frames: SseEventMessage[];
  remainder: string;
} {
  const normalized = chunk.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const frames: SseEventMessage[] = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    let id = "";
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("id:")) {
        id = line.slice(3).trim();
      } else if (line.startsWith("event:")) {
        event = line.slice(6).trim() || "message";
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length > 0 || id) {
      frames.push({ id, event, data: dataLines.join("\n") });
    }
  }
  return { frames, remainder };
}

export class ReconnectableSseClient {
  private lastEventId: string | undefined;
  private seenIds = new Set<string>();
  private closed = false;
  private abortController: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;

  constructor(private readonly opts: SseConnectionOptions) {
    this.lastEventId = opts.initialLastEventId;
  }

  getLastEventId(): string | undefined {
    return this.lastEventId;
  }

  start(): void {
    if (this.closed) return;
    void this.connect();
  }

  close(): void {
    this.closed = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.abortController?.abort();
    this.abortController = null;
    this.opts.onStatusChange?.("closed");
  }

  private scheduleReconnect(): void {
    if (this.closed) return;
    const max = this.opts.maxReconnects ?? 5;
    if (this.reconnectAttempts >= max) {
      this.opts.onStatusChange?.("closed");
      return;
    }
    this.reconnectAttempts += 1;
    this.opts.onStatusChange?.("reconnecting");
    const delay = this.opts.reconnectDelayMs ?? Math.min(8000, 500 * 2 ** (this.reconnectAttempts - 1));
    this.timer = setTimeout(() => {
      if (!this.closed) void this.connect();
    }, delay);
  }

  private async connect(): Promise<void> {
    if (this.closed) return;
    this.opts.onStatusChange?.(this.reconnectAttempts > 0 ? "reconnecting" : "connecting");
    const fetchFn = this.opts.fetchImpl ?? fetch;
    const controller = new AbortController();
    this.abortController = controller;

    try {
      const headers: Record<string, string> = { Accept: "text/event-stream" };
      if (this.lastEventId) {
        headers["Last-Event-ID"] = this.lastEventId;
      }
      const res = await fetchFn(this.opts.url, {
        headers,
        credentials: "include",
        signal: controller.signal,
      });
      if (!res.ok) {
        this.scheduleReconnect();
        return;
      }
      this.reconnectAttempts = 0;
      this.opts.onStatusChange?.("open");

      if (!res.body) {
        const text = await res.text();
        this.emitFromBuffer(text);
        this.scheduleReconnect();
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!this.closed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseFrames(buffer);
        buffer = parsed.remainder;
        for (const frame of parsed.frames) {
          this.dispatchFrame(frame);
        }
      }
      if (!this.closed) {
        this.scheduleReconnect();
      }
    } catch {
      if (!this.closed) {
        this.scheduleReconnect();
      }
    }
  }

  private emitFromBuffer(text: string): void {
    const parsed = parseSseFrames(text.endsWith("\n\n") ? text : `${text}\n\n`);
    for (const frame of parsed.frames) {
      this.dispatchFrame(frame);
    }
  }

  private dispatchFrame(frame: SseEventMessage): void {
    if (frame.id) {
      if (this.seenIds.has(frame.id)) return;
      this.seenIds.add(frame.id);
      this.lastEventId = frame.id;
    }
    this.opts.onEvent(frame);
  }
}
