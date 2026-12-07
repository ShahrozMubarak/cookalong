import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { chapters, colors, motion } from "../config.js";
import { waypointsFor } from "./responsive.js";
import { luminance } from "../utils/easing.js";

gsap.registerPlugin(ScrollTrigger);
const xyz = ([x, y, z]) => ({ x, y, z });

export function scrollTimeline(scene, mobile, report) {
  const stage = document.querySelector(".stage"),
    panels = gsap.utils.toArray(".chapter");
  const bg = { value: colors.paper },
    marker = { value: 0 };
  const tl = gsap.timeline({
    defaults: { ease: motion.ease },
    scrollTrigger: {
      trigger: "#scene",
      start: "top top",
      end: "bottom bottom",
      scrub: motion.scrub,
    },
  });
  tl.to(marker, { value: 1, duration: 1, ease: "none" }, 0);

  for (const [range, to] of [
    [motion.darken, colors.dark],
    [motion.lighten, colors.paper],
  ])
    tl.to(
      bg,
      { value: to, duration: range[1] - range[0], ease: "none" },
      range[0],
    );

  panels.forEach((el, i) => {
    const at = chapters[i].start,
      span = motion.fade / 2;
    // Keep each panel readable during the handover by fading through an empty frame.
    if (i)
      tl.fromTo(
        el,
        { autoAlpha: 0, "--shift": "8px" },
        {
          autoAlpha: 1,
          "--shift": "0px",
          duration: span,
          immediateRender: false,
        },
        at,
      );
    if (i + 1 < panels.length)
      tl.to(
        el,
        { autoAlpha: 0, "--shift": "-8px", duration: span },
        chapters[i + 1].start - span,
      );
  });

  const waypoints = waypointsFor(mobile);
  const slotEls = waypoints.map((_, i) =>
    i >= chapters.length
      ? document.querySelector(`.pot-slot[data-stop="${i}"]`)
      : null,
  );
  const fovRad =
    (mobile ? motion.mobile.fov : motion.desktop.fov) * (Math.PI / 180);

  function slotPose(index) {
    const w = waypoints[index];
    const el = slotEls[index];
    if (!el) return { px: w.px, py: w.py, scale: w.scale };
    const r = el.getBoundingClientRect();
    const px = (r.left + r.width * 0.5) / innerWidth - 0.5;
    const py = 0.5 - (r.top + r.height * 0.5) / innerHeight;
    const dist = Math.hypot(
      w.camera[0] - w.target[0],
      w.camera[1] - w.target[1],
      w.camera[2] - w.target[2],
    );
    const pxPerUnit = innerHeight / (2 * dist * Math.tan(fovRad / 2));
    const maxByWidth = (r.width * 0.86) / (2.52 * pxPerUnit);
    const maxByHeight = (r.height * 0.86) / (1.65 * pxPerUnit);
    const scale = Math.max(0.28, Math.min(w.scale, maxByWidth, maxByHeight));
    return { px, py, scale };
  }

  let lastChapter = -1,
    lastColor = "",
    activeStop = -1,
    isSettled = true,
    potTween = null;

  function goToStop(index, immediate = false) {
    if (!scene || (index === activeStop && !immediate)) return;
    activeStop = index;
    const w = waypoints[index];
    potTween?.kill();
    if (immediate) {
      isSettled = true;
      const pose = slotPose(index);
      scene.camera.position.fromArray(w.camera);
      scene.target.fromArray(w.target);
      scene.pot.position.fromArray(w.pot);
      scene.pot.scale.setScalar(pose.scale);
      scene.pot.rotation.set(w.tilt[0], w.yaw, w.tilt[2]);
      scene.lid.position.set(0, scene.lidBase + w.lid[0], w.lid[1]);
      scene.lid.rotation.x = (w.lid[2] * Math.PI) / 180;
      scene.setFraming(pose.px, pose.py);
      return;
    }
    isSettled = false;
    const startPx = scene.framing.x;
    const startPy = scene.framing.y;
    const startScale = scene.pot.scale.x;
    const blend = { t: 0 };

    potTween = gsap
      .timeline({
        defaults: { duration: 0.95, ease: "power3.inOut" },
        onUpdate: () => {
          const pose = slotPose(index);
          const px = startPx + (pose.px - startPx) * blend.t;
          const py = startPy + (pose.py - startPy) * blend.t;
          const s = startScale + (pose.scale - startScale) * blend.t;
          scene.pot.scale.setScalar(s);
          scene.setFraming(px, py);
        },
        onComplete: () => {
          isSettled = true;
        },
      })
      .to(blend, { t: 1 }, 0)
      .to(scene.camera.position, xyz(w.camera), 0)
      .to(scene.target, xyz(w.target), 0)
      .to(scene.pot.position, xyz(w.pot), 0)
      .to(scene.pot.rotation, { x: w.tilt[0], y: w.yaw, z: w.tilt[2] }, 0)
      .to(scene.lid.position, { y: scene.lidBase + w.lid[0], z: w.lid[1] }, 0)
      .to(scene.lid.rotation, { x: (w.lid[2] * Math.PI) / 180 }, 0);
  }

  function resolveStop(chapterIndex, immediate = false) {
    let targetStop = chapterIndex;
    const firstSlot = slotEls[chapters.length];
    if (
      firstSlot &&
      firstSlot.getBoundingClientRect().top <= innerHeight * 0.78
    ) {
      const anchorY = innerHeight * 0.52;
      let bestDist = Infinity;
      for (let idx = chapters.length; idx < slotEls.length; idx++) {
        const el = slotEls[idx];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const center = r.top + r.height * 0.5;
        const dist = Math.abs(center - anchorY);
        if (dist < bestDist) {
          bestDist = dist;
          targetStop = idx;
        }
      }
    }
    goToStop(targetStop, immediate);
    if (scene && isSettled && activeStop >= chapters.length && !immediate) {
      const pose = slotPose(activeStop);
      scene.pot.scale.setScalar(pose.scale);
      scene.setFraming(pose.px, pose.py);
    }
  }

  function update() {
    const p = tl.progress(),
      i = chapters.findLastIndex((ch) => p >= ch.start);
    if (i !== lastChapter) {
      panels.forEach((el, n) => {
        el.inert = n !== i;
        el.style.pointerEvents = n === i ? "auto" : "none";
      });
      lastChapter = i;
    }
    if (bg.value !== lastColor) {
      stage.style.backgroundColor = bg.value;
      stage.classList.toggle(
        "dark-ink",
        luminance(getComputedStyle(stage).backgroundColor) < 0.179,
      );
      lastColor = bg.value;
    }
    resolveStop(i);
    report(p, i);
  }

  const pageTrigger = ScrollTrigger.create({
    trigger: "#main",
    start: "top top",
    end: "bottom bottom",
    onUpdate: () => resolveStop(Math.max(0, lastChapter)),
  });

  tl.eventCallback("onUpdate", update);
  update();
  resolveStop(Math.max(0, lastChapter), true);

  return {
    trigger: tl.scrollTrigger,
    sync(immediate = false) {
      resolveStop(Math.max(0, lastChapter), immediate);
    },
    destroy() {
      potTween?.kill();
      pageTrigger.kill();
      tl.scrollTrigger.kill();
      tl.kill();
      gsap.set(panels, {
        clearProps: "opacity,visibility,--shift,pointerEvents",
      });
      panels.forEach((el) => (el.inert = false));
      stage.style.backgroundColor = "";
      stage.classList.remove("dark-ink");
    },
  };
}
