import {
  ACESFilmicToneMapping,
  CanvasTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { motion, lighting } from "../config";
import { createPot } from "./models/pot";
import { shotsFor } from "./responsive";

export interface SceneAPI {
  camera: PerspectiveCamera;
  target: Vector3;
  pot: Group;
  lid: Group;
  lidBase: number;
  pose: (mobile: boolean, stacked: boolean) => void;
  invalidate: () => void;
  resize: () => void;
  dispose: () => void;
}

export function createScene(canvas: HTMLCanvasElement, onContextLost: () => void): SceneAPI {
  const options = {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance" as const,
  } as const;
  const context = canvas.getContext("webgl2");
  if (!context) throw new Error("WebGL2 unavailable");
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(),
    camera = new PerspectiveCamera(35, 1, 0.1, 100),
    target = new Vector3();
  const sky = new HemisphereLight(lighting.sky, lighting.ground, lighting.hemisphere);
  const key = new DirectionalLight(0xffffff, lighting.key);
  key.position.fromArray(lighting.keyPosition);
  const room = new RoomEnvironment(),
    pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();
  const pot = createPot(),
    lid = pot.getObjectByName("lid") as Group,
    lidBase = lid.position.y;
  const image = document.createElement("canvas");
  image.width = image.height = 128;
  const ctx = image.getContext("2d") as CanvasRenderingContext2D,
    radial = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, "rgba(0,0,0,1)");
  radial.addColorStop(0.45, "rgba(0,0,0,.68)");
  radial.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(image);
  const shadow = new Mesh(
    new PlaneGeometry(3.2, 3.2),
    new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: lighting.shadowOpacity,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(sky, key, shadow, pot);
  const stage = canvas.parentElement as HTMLElement;
  let mobile = false,
    stacked = false,
    visible = false,
    dirty = true,
    raf = 0;
  function render() {
    raf = 0;
    if (!visible || document.hidden) return;
    if (dirty) {
      camera.lookAt(target);
      shadow.position.copy(pot.position);
      shadow.position.y -= 0.008;
      renderer.render(scene, camera);
      dirty = false;
    }
  }
  function invalidate() {
    dirty = true;
    if (visible && !document.hidden && !raf)
      raf = requestAnimationFrame(render);
  }
  function resize() {
    const width = stage.clientWidth,
      height = stage.clientHeight;
    if (!width || !height) return;
    const profile = mobile ? motion.mobile : motion.desktop;
    renderer.setPixelRatio(Math.min(devicePixelRatio, profile.pixelCap));
    renderer.setSize(width, height, false);
    camera.fov = profile.fov;
    camera.aspect = width / height;
    const landscape = mobile && height <= 540 && width / height >= 1.2;
    let px = profile.frameX,
      py = profile.frameY;
    if (landscape) {
      px = motion.desktop.frameX;
      py = 0;
    } else if (mobile && !stacked) {
      const headingTop = Math.min(
        ...[...document.querySelectorAll(".chapter")].map((el) => (el as HTMLElement).offsetTop),
      );
      const navHeight = document.querySelector("header")!.offsetHeight;
      const midpoint = (navHeight + headingTop) / 2;
      py = Math.max(0, 0.5 - midpoint / height - 0.055);
      camera.zoom = Math.min(
        1,
        Math.max(0.6, ((headingTop - navHeight) / height) * 2.7),
      );
    }
    if (!mobile || stacked || landscape) camera.zoom = 1;
    camera.setViewOffset(
      width,
      height,
      stacked ? 0 : -width * px,
      stacked ? 0 : height * py,
      width,
      height,
    );
    camera.updateProjectionMatrix();
    invalidate();
  }
  function pose(isMobile: boolean, isStacked: boolean) {
    mobile = isMobile;
    stacked = isStacked;
    const s = shotsFor(mobile)[0]!;
    camera.position.fromArray(s.camera as number[]);
    target.fromArray(s.target as number[]);
    pot.position.fromArray(s.pot as number[]);
    pot.rotation.y = s.yaw;
    lid.position.set(0, lidBase, 0);
    lid.rotation.x = 0;
    if (stacked) {
      target.copy(pot.position);
      target.y += 0.75;
    }
    resize();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const io = new IntersectionObserver(([entry]) => {
    const e = entry!;
    visible = e.isIntersecting;
    if (visible) invalidate();
    else cancel();
  });
  io.observe(stage);
  function cancel() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function visibility() {
    if (document.hidden) cancel();
    else invalidate();
  }
  document.addEventListener("visibilitychange", visibility);
  function lost(event: Event) {
    event.preventDefault();
    onContextLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  return {
    camera,
    target,
    pot,
    lid,
    lidBase,
    pose,
    invalidate,
    resize,
    dispose() {
      ro.disconnect();
      io.disconnect();
      cancel();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      const materials = new Set<unknown>();
      scene.traverse((obj) => {
        const o = obj as Object3D & { geometry?: { dispose: () => void }; material?: unknown };
        o.geometry?.dispose();
        if (o.material) materials.add(o.material);
      });
      materials.forEach((mat) => (mat as { dispose: () => void }).dispose());
      texture.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
