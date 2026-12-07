import "@fontsource-variable/inter";
import "lenis/dist/lenis.css";
import "./styles/scoped.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { BRAND, chapters, motion } from "./config.js";
import { markup, theme } from "./page.js";
import { desktopQuery } from "./scene/responsive.js";
import { scrollTimeline } from "./scene/scrollTimeline.js";
import { clamp01 } from "./utils/lerp.js";
import { reducedMotion } from "./utils/reducedMotion.js";

gsap.registerPlugin(ScrollTrigger);

/**
 * Mounts the original RecipeVoice/Cookalong 3D scroll landing inside an SPA container
 * without modifying original landing source assets, visuals, animations, or copy.
 */
export function mountLanding(container, options = {}) {
  const {
    brandName = BRAND,
    onNavigate = (href) => {
      window.location.assign(href);
    },
    isAuthed = false,
    saveData = false,
  } = options;

  let destroyed = false;
  let timeline = null;
  let scene = null;
  let lenis = null;
  let active = -1;

  container.className = "cookalong-landing-root";
  container.setAttribute("style", theme);
  container.innerHTML = brandName === BRAND ? markup : markup.replaceAll(BRAND, brandName);

  const header = container.querySelector("header");
  const menu = container.querySelector("#mobile-menu");
  const toggle = container.querySelector(".menu-toggle");
  const canvas = container.querySelector("#pot-canvas");
  const overlay = container.querySelector(".pot-overlay");
  const fallback = container.querySelector(".fallback-art");
  const panels = [...container.querySelectorAll(".chapter")];
  const links = [...container.querySelectorAll(".chapter-nav a")];
  const next = container.querySelector(".next");
  const count = container.querySelector(".count");

  // Wire external route buttons per Frontend Plan Section 8.1
  const exploreDest = isAuthed ? "/feed" : "/explore";
  for (const anchor of container.querySelectorAll("a")) {
    const text = anchor.textContent?.trim() ?? "";
    const href = anchor.getAttribute("href") ?? "";
    if (anchor.classList.contains("brand")) {
      anchor.setAttribute("data-route", "/");
    } else if (href === "#listen" && (text.includes("Start listening") || anchor.classList.contains("button"))) {
      anchor.setAttribute("data-route", exploreDest);
    } else if (href === "#listen" || href === "#top") {
      if (text === "How it works" || text === "See how it works") {
        anchor.setAttribute("data-route", "/how-it-works");
      } else if (href === "#top" && text === "Back to top") {
        anchor.removeAttribute("data-route");
      }
    } else if (text === "Share a recipe") {
      anchor.setAttribute("data-route", "/studio/recipes/new");
    } else if (text === "Explore") {
      anchor.setAttribute("data-route", "/explore");
    } else if (text === "About") {
      anchor.setAttribute("data-route", "/about");
    }
  }

  const scrollTick = (t) => {
    if (!destroyed) lenis?.raf(t * 1000);
  };

  function mark(p, i) {
    if (active === i) return;
    active = i;
    if (count) {
      count.textContent =
        String(i + 1).padStart(2, "0") +
        " / " +
        String(chapters.length).padStart(2, "0");
    }
    links.forEach((a, n) => {
      if (i === n) a.setAttribute("aria-current", "step");
      else a.removeAttribute("aria-current");
    });
    if (next) {
      next.setAttribute("href", i < chapters.length - 1 ? "#chapter-" + (i + 2) : "#listen");
    }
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
    } else if (panels.length > 0 && header) {
      const i = Math.max(0, chapters.findLastIndex((ch) => p >= ch.start));
      const panel = panels[i];
      if (panel) {
        scrollToY(
          panel.getBoundingClientRect().top + window.scrollY - header.offsetHeight,
          true,
        );
      }
    }
  }

  function closeMenu() {
    if (!menu || !toggle || !header) return;
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    header.classList.remove("open");
  }

  function onToggleClick() {
    if (!menu || !toggle || !header) return;
    if (!menu.hidden) {
      closeMenu();
      return;
    }
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    header.classList.add("open");
  }

  function onKeydown(e) {
    if (e.key === "Escape" && menu && !menu.hidden) {
      closeMenu();
      toggle?.focus();
    }
  }

  function syncNav() {
    if (destroyed || !header) return;
    header.classList.toggle("solid", window.scrollY > motion.solidNavAt);
    if (reducedMotion.matches || container.classList.contains("no-webgl")) {
      const i = Math.max(
        0,
        panels.findLastIndex((el) => el.getBoundingClientRect().top <= window.innerHeight * 0.6),
      );
      if (chapters[i]) mark(chapters[i].start, i);
    }
  }

  function syncHash(hash, immediate = false) {
    if (!hash || hash === "#") {
      scrollToY(0, immediate);
      return;
    }
    const target = container.querySelector(`#${CSS.escape(hash.slice(1))}`);
    if (!target) return;
    const i = panels.indexOf(target);
    if (i >= 0 && chapters[i]) {
      jump(chapters[i].start + (i && timeline ? motion.fade / 2 + 0.001 : 0), immediate);
    } else if (header) {
      scrollToY(
        target.id === "top"
          ? 0
          : target.getBoundingClientRect().top + window.scrollY - header.offsetHeight,
        true,
      );
      ScrollTrigger.update();
    }
    timeline?.sync(immediate);
    if (!immediate && ["main", "listen", "share", "features"].includes(target.id)) {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  }

  function onContainerClick(e) {
    const a = e.target.closest("a");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const route = a.getAttribute("data-route");
    closeMenu();
    if (route) {
      e.preventDefault();
      onNavigate(route);
      return;
    }
    const href = a.getAttribute("href");
    if (href && href.startsWith("#")) {
      e.preventDefault();
      if (href === "#") return;
      if (window.location.hash !== href) history.pushState(null, "", href);
      syncHash(href);
    }
  }

  function onPopState() {
    syncHash(window.location.hash, true);
  }

  function teardownTimeline() {
    timeline?.destroy();
    timeline = null;
    gsap.ticker.remove(scrollTick);
    lenis?.destroy();
    lenis = null;
  }

  function rebuild() {
    if (destroyed) return;
    const old = timeline?.trigger;
    const restore =
      old && window.scrollY >= old.start && window.scrollY <= old.end ? old.progress : null;
    teardownTimeline();
    closeMenu();
    const mobile = !desktopQuery.matches;
    const stacked = reducedMotion.matches || saveData || container.classList.contains("no-webgl");
    container.classList.toggle("stacked", stacked);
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
    if (destroyed) return;
    scene?.dispose();
    scene = null;
    if (canvas) canvas.hidden = true;
    if (overlay) overlay.hidden = true;
    if (fallback) fallback.hidden = false;
    container.classList.add("no-webgl");
    rebuild();
  }

  toggle?.addEventListener("click", onToggleClick);
  document.addEventListener("keydown", onKeydown);
  window.addEventListener("scroll", syncNav, { passive: true });
  container.addEventListener("click", onContainerClick);
  window.addEventListener("popstate", onPopState);
  desktopQuery.addEventListener("change", rebuild);
  reducedMotion.addEventListener("change", rebuild);
  gsap.ticker.lagSmoothing(0);

  const connection =
    typeof navigator !== "undefined" && "connection" in navigator
      ? navigator.connection
      : null;
  const shouldSkipWebgl = Boolean(saveData || connection?.saveData || reducedMotion.matches);
  container.classList.toggle("stacked", shouldSkipWebgl);

  if (shouldSkipWebgl || !canvas) {
    unavailable();
  } else {
    Promise.resolve(document.fonts?.ready)
      .then(() => import("./scene/createScene.js"))
      .then(({ createScene }) => {
        if (destroyed) return;
        const created = createScene(canvas, unavailable);
        if (destroyed) {
          created.dispose();
          return;
        }
        scene = created;
        rebuild();
        if (window.location.hash) syncHash(window.location.hash, true);
      })
      .catch(() => {
        unavailable();
      });
  }

  return function destroyLanding() {
    if (destroyed) return;
    destroyed = true;
    toggle?.removeEventListener("click", onToggleClick);
    document.removeEventListener("keydown", onKeydown);
    window.removeEventListener("scroll", syncNav);
    container.removeEventListener("click", onContainerClick);
    window.removeEventListener("popstate", onPopState);
    desktopQuery.removeEventListener("change", rebuild);
    reducedMotion.removeEventListener("change", rebuild);
    teardownTimeline();
    for (const st of ScrollTrigger.getAll()) {
      st.kill();
    }
    scene?.dispose();
    scene = null;
    container.className = "";
    container.removeAttribute("style");
    container.innerHTML = "";
  };
}
