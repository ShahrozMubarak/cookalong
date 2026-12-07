import "lenis/dist/lenis.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/scene.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { chapters, motion } from "./config.js";
import { desktopQuery } from "./scene/responsive.js";
import { reducedMotion } from "./utils/reducedMotion.js";
import { clamp01 } from "./utils/lerp.js";
import { scrollTimeline } from "./scene/scrollTimeline.js";
import { debugPanel } from "./scene/debug.js";

const root = document.documentElement,
  header = document.querySelector("header"),
  menu = document.querySelector("#mobile-menu");
const toggle = document.querySelector(".menu-toggle"),
  canvas = document.querySelector("#pot-canvas"),
  overlay = document.querySelector(".pot-overlay"),
  fallback = document.querySelector(".fallback-art");
const panels = [...document.querySelectorAll(".chapter")],
  links = [...document.querySelectorAll(".chapter-nav a")];
const next = document.querySelector(".next"),
  count = document.querySelector(".count");
let timeline,
  scene,
  lenis,
  active = -1;
const scrollTick = (t) => lenis?.raf(t * 1000);
const debug = debugPanel(jump);
function mark(p, i) {
  debug?.update(p, i);
  if (active === i) return;
  active = i;
  count.textContent =
    String(i + 1).padStart(2, "0") +
    " / " +
    String(chapters.length).padStart(2, "0");
  links.forEach((a, n) => {
    if (i === n) a.setAttribute("aria-current", "step");
    else a.removeAttribute("aria-current");
  });
  next.href = i < chapters.length - 1 ? "#chapter-" + (i + 2) : "#listen";
}
function scrollToY(y, immediate = false) {
  if (lenis) lenis.scrollTo(y, { immediate, force: true });
  else window.scrollTo({ top: y, behavior: "instant" });
}
function jump(value, immediate = true) {
  const p = clamp01(value);
  if (timeline) {
    const tr = timeline.trigger;
    scrollToY(tr.start + p * (tr.end - tr.start), immediate);
    if (immediate) {
      ScrollTrigger.update();
      tr.getTween()?.progress(1);
      tr.animation.progress(p);
    }
  } else {
    const i = chapters.findLastIndex((ch) => p >= ch.start);
    scrollToY(
      panels[i].getBoundingClientRect().top + scrollY - header.offsetHeight,
      true,
    );
  }
}
function closeMenu() {
  menu.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open menu");
  header.classList.remove("open");
}
toggle.addEventListener("click", () => {
  if (!menu.hidden) {
    closeMenu();
    return;
  }
  menu.hidden = false;
  toggle.setAttribute("aria-expanded", "true");
  toggle.setAttribute("aria-label", "Close menu");
  header.classList.add("open");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) {
    closeMenu();
    toggle.focus();
  }
});
function syncNav() {
  header.classList.toggle("solid", scrollY > motion.solidNavAt);
  if (reducedMotion.matches) {
    const i = Math.max(
      0,
      panels.findLastIndex(
        (el) => el.getBoundingClientRect().top <= innerHeight * 0.6,
      ),
    );
    mark(chapters[i].start, i);
  }
}
window.addEventListener("scroll", syncNav, { passive: true });
function syncHash(hash, immediate = false) {
  if (!hash || hash === "#") {
    scrollToY(0, immediate);
    return;
  }
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  const i = panels.indexOf(target);
  if (i >= 0)
    jump(
      chapters[i].start + (i && timeline ? motion.fade / 2 + 0.001 : 0),
      immediate,
    );
  else {
    scrollToY(
      target.id === "top"
        ? 0
        : target.getBoundingClientRect().top + scrollY - header.offsetHeight,
      true,
    );
    ScrollTrigger.update();
  }
  timeline?.sync(immediate);
  if (
    !immediate &&
    ["main", "listen", "share", "features"].includes(target.id)
  ) {
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const hash = a.getAttribute("href");
  closeMenu();
  if (hash === "#") {
    e.preventDefault();
    return;
  }
  e.preventDefault();
  if (location.hash !== hash) history.pushState(null, "", hash);
  syncHash(hash);
});
window.addEventListener("popstate", () => syncHash(location.hash, true));
function rebuild() {
  const old = timeline?.trigger;
  const restore =
    old && scrollY >= old.start && scrollY <= old.end ? old.progress : null;
  timeline?.destroy();
  timeline = null;
  gsap.ticker.remove(scrollTick);
  lenis?.destroy();
  lenis = null;
  closeMenu();
  const mobile = !desktopQuery.matches,
    stacked = reducedMotion.matches;
  root.classList.toggle("stacked", stacked);
  scene?.pose(mobile, stacked);
  if (!stacked) {
    lenis = new Lenis();
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(scrollTick);
    timeline = scrollTimeline(scene, mobile, mark);
    ScrollTrigger.refresh();
    if (restore !== null) jump(restore);
  }
  syncNav();
}
function unavailable() {
  scene?.dispose();
  scene = null;
  canvas.hidden = true;
  overlay.hidden = true;
  fallback.hidden = false;
  root.classList.add("no-webgl");
  rebuild();
}
desktopQuery.addEventListener("change", rebuild);
reducedMotion.addEventListener("change", rebuild);
gsap.ticker.lagSmoothing(0);
async function init() {
  await document.fonts.ready;
  try {
    const { createScene } = await import("./scene/createScene.js");
    scene = createScene(canvas, unavailable);
    rebuild();
  } catch {
    unavailable();
  }
  if (location.hash) syncHash(location.hash, true);
}
root.classList.toggle("stacked", reducedMotion.matches);
init();
if (import.meta.hot) import.meta.hot.dispose(() => location.reload());
