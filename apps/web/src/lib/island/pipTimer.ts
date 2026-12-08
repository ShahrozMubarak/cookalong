"use client";

export interface PiPTimerSnapshot {
  label: string;
  remainingText: string;
  done: boolean;
}

interface DocumentPiPApi {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
}

let activePipWindow: Window | null = null;
let activePipInterval: ReturnType<typeof setInterval> | null = null;

export function isDocumentPiPSupported(): boolean {
  if (typeof window === "undefined") return false;
  const pip = (window as Window & { documentPictureInPicture?: DocumentPiPApi }).documentPictureInPicture;
  return Boolean(pip && typeof pip.requestWindow === "function");
}

export function isTimerPiPOpen(): boolean {
  return Boolean(activePipWindow && !activePipWindow.closed);
}

export function closeTimerPiP(): void {
  if (activePipInterval !== null) {
    clearInterval(activePipInterval);
    activePipInterval = null;
  }
  if (activePipWindow && !activePipWindow.closed) {
    try {
      activePipWindow.close();
    } catch {
      // ignore window close errors
    }
  }
  activePipWindow = null;
}

export async function openTimerPiP(
  getSnapshot: () => PiPTimerSnapshot | null,
  onClose?: () => void,
): Promise<boolean> {
  if (!isDocumentPiPSupported()) return false;
  const pip = (window as Window & { documentPictureInPicture?: DocumentPiPApi }).documentPictureInPicture;
  if (!pip) return false;

  closeTimerPiP();

  try {
    const pipWin = await pip.requestWindow({ width: 300, height: 120 });
    activePipWindow = pipWin;

    const doc = pipWin.document;
    doc.title = "Cookalong Timer";
    doc.body.style.margin = "0";
    doc.body.style.background = "#000000";
    doc.body.style.color = "#FFFFFF";
    doc.body.style.fontFamily = "'Inter Variable', Inter, system-ui, sans-serif";
    doc.body.style.display = "flex";
    doc.body.style.flexDirection = "column";
    doc.body.style.alignItems = "center";
    doc.body.style.justifyContent = "center";
    doc.body.style.height = "100vh";
    doc.body.style.gap = "6px";

    const labelEl = doc.createElement("div");
    labelEl.style.fontSize = "13px";
    labelEl.style.fontWeight = "600";
    labelEl.style.opacity = "0.85";

    const timeEl = doc.createElement("div");
    timeEl.style.fontSize = "34px";
    timeEl.style.fontWeight = "800";
    timeEl.style.fontVariantNumeric = "tabular-nums";
    timeEl.style.letterSpacing = "-0.02em";

    doc.body.append(labelEl, timeEl);

    const render = () => {
      const snap = getSnapshot();
      if (!snap) {
        closeTimerPiP();
        return;
      }
      labelEl.textContent = snap.label;
      timeEl.textContent = snap.remainingText;
      timeEl.style.color = snap.done ? "#F2705C" : "#FFFFFF";
    };

    render();
    activePipInterval = setInterval(render, 1000);
    pipWin.addEventListener("pagehide", () => {
      closeTimerPiP();
      onClose?.();
    });

    return true;
  } catch {
    closeTimerPiP();
    return false;
  }
}
