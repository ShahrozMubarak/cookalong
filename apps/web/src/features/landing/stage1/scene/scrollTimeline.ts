import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { chapters, colors, motion } from "../config";
import { shotsFor } from "./responsive";
import { luminance } from "../utils/easing";
gsap.registerPlugin(ScrollTrigger);
const xyz = (v: number[]) => ({ x: v[0]!, y: v[1]!, z: v[2]! });

type Vec3 = { x: number; y: number; z: number };

interface SceneAPI {
  camera: { position: Vec3 };
  target: Vec3;
  pot: { position: Vec3; rotation: { y: number } };
  lid: {
    position: { y: number; set: (x: number, y: number, z: number) => void };
    rotation: { x: number };
  };
  lidBase: number;
  invalidate: () => void;
}

export function scrollTimeline(
  scene: SceneAPI | null,
  mobile: boolean,
  report: (p: number, i: number) => void,
) {
  const stage = document.querySelector(".stage") as HTMLElement,
    panels = gsap.utils.toArray<HTMLElement>(".chapter");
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
  if (scene) {
    const shots = shotsFor(mobile);
    shots.slice(1).forEach((s, i) => {
      const prior = shots[i]!.at,
        duration = s.at - prior;
    for (const [vector, values] of [
      [scene.camera.position, s.camera],
      [scene.target, s.target],
      [scene.pot.position, s.pot],
    ])
      tl.to(vector as object, { ...xyz(values as number[]), duration }, prior);
      tl.to(scene.pot.rotation, { y: s.yaw as number, duration }, prior);
    });
    motion.lid.slice(1).forEach((lid, i) => {
      const prior = motion.lid[i]![0]!,
        duration = lid[0]! - prior;
      tl.to(scene.lid.position, { y: scene.lidBase + lid[1]!, z: lid[2]!, duration }, prior);
      tl.to(
        scene.lid.rotation,
        { x: (lid[3]! * Math.PI) / 180, duration },
        prior,
      );
    });
  }
  for (const range of [motion.darken, motion.lighten]) {
    const to = range === motion.darken ? colors.dark : colors.paper;
    tl.to(
      bg,
      { value: to, duration: range[1]! - range[0]!, ease: "none" },
      range[0]!,
    );
  }
  panels.forEach((el, i) => {
    const at = chapters[i]!.start,
      span = motion.fade / 2;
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
        chapters[i + 1]!.start - span,
      );
  });
  let last = -1,
    lastColor = "";
  function update() {
    const p = tl.progress(),
      i = chapters.findLastIndex((ch) => p >= ch.start);
    if (i !== last) {
      panels.forEach((el, n) => {
        el.inert = n !== i;
        el.style.pointerEvents = n === i ? "auto" : "none";
      });
      last = i;
    }
    if (bg.value !== lastColor) {
      stage.style.backgroundColor = bg.value;
      stage.classList.toggle(
        "dark-ink",
        luminance(getComputedStyle(stage).backgroundColor) < 0.179,
      );
      lastColor = bg.value;
    }
    scene?.invalidate();
    report(p, i);
  }
  tl.eventCallback("onUpdate", update);
  update();
  return {
    trigger: tl.scrollTrigger!,
    destroy() {
      tl.scrollTrigger!.kill();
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
