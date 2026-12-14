import { clamp01 } from "../utils/lerp";
export function debugPanel(jump: (value: number, immediate?: boolean) => void) {
  if (new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("debug") !== "1")
    return null;
  const panel = document.createElement("aside");
  panel.className = "debug";
  panel.setAttribute("aria-label", "Scene diagnostics");
  panel.innerHTML =
    '<output></output><label>Progress <input aria-label="Jump to story progress" type="range" min="0" max="1" step=".001"></label>';
  document.body.append(panel);
  const slider = panel.querySelector("input") as HTMLInputElement,
    output = panel.querySelector("output") as HTMLOutputElement;
  let p = 0,
    chapter = 0,
    fps = 0,
    previous = performance.now(),
    frames = 0,
    raf: number;
  const paint = () => {
    output.textContent = p.toFixed(3) + " · Chapter " + (chapter + 1) + " · " + fps + " fps";
  };
  function tick(now: number) {
    frames++;
    if (now - previous >= 500) {
      fps = Math.round((frames * 1000) / (now - previous));
      frames = 0;
      previous = now;
      paint();
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  slider.addEventListener("input", () => jump(clamp01(Number(slider.value))));
  return {
    update(value: number, index: number) {
      p = value;
      chapter = index;
      slider.value = String(p);
      paint();
    },
    destroy() {
      cancelAnimationFrame(raf);
      panel.remove();
    },
  };
}
