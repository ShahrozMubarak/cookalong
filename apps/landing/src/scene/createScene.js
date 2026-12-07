import {
  ACESFilmicToneMapping,
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { motion, lighting } from "../config.js";
import { createPot } from "./models/pot.js";
import { waypointsFor } from "./responsive.js";

export function createScene(canvas, onContextLost) {
  const options = {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  };
  const context = canvas.getContext("webgl2", options);
  if (!context) throw new Error("WebGL2 unavailable");
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(),
    camera = new PerspectiveCamera(35, 1, 0.1, 100),
    target = new Vector3();
  const sky = new HemisphereLight(
    lighting.sky,
    lighting.ground,
    lighting.hemisphere,
  );
  const key = new DirectionalLight(0xffffff, lighting.key);
  key.position.fromArray(lighting.keyPosition);
  const rim = new DirectionalLight(0xfff1d6, 0.7);
  rim.position.set(4, 3.5, -4);
  const room = new RoomEnvironment(),
    pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();
  const pot = createPot(),
    lid = pot.getObjectByName("lid"),
    lidBase = lid.position.y;
  const image = document.createElement("canvas");
  image.width = image.height = 128;
  const ctx = image.getContext("2d"),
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
  scene.add(sky, key, rim, shadow, pot);
  const stage = canvas.parentElement;
  const framing = { x: 0, y: 0 };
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
      shadow.position.set(pot.position.x, pot.position.y - 0.008, pot.position.z);
      shadow.scale.setScalar(pot.scale.x);
      renderer.render(scene, camera);
      dirty = false;
    }
  }

  function invalidate() {
    dirty = true;
    if (visible && !document.hidden && !raf)
      raf = requestAnimationFrame(render);
  }

  function applyViewOffset(width, height) {
    camera.setViewOffset(
      width,
      height,
      stacked ? 0 : -width * framing.x,
      stacked ? 0 : height * framing.y,
      width,
      height,
    );
    camera.updateProjectionMatrix();
  }

  function setFraming(px, py) {
    framing.x = px;
    framing.y = py;
    const width = stage.clientWidth,
      height = stage.clientHeight;
    if (width && height) applyViewOffset(width, height);
    invalidate();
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
    camera.zoom = 1;
    applyViewOffset(width, height);
    invalidate();
  }

  function pose(isMobile, isStacked) {
    mobile = isMobile;
    stacked = isStacked;
    const w = waypointsFor(mobile)[0];
    camera.position.fromArray(w.camera);
    target.fromArray(w.target);
    pot.position.fromArray(w.pot);
    pot.scale.setScalar(w.scale);
    pot.rotation.set(w.tilt[0], w.yaw, w.tilt[2]);
    lid.position.set(0, lidBase + w.lid[0], w.lid[1]);
    lid.rotation.x = (w.lid[2] * Math.PI) / 180;
    framing.x = stacked ? 0 : w.px;
    framing.y = stacked ? 0 : w.py;
    if (stacked) {
      target.copy(pot.position);
      target.y += 0.75;
    }
    resize();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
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
  function lost(event) {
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
    framing,
    setFraming,
    pose,
    invalidate,
    resize,
    dispose() {
      ro.disconnect();
      io.disconnect();
      cancel();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      const materials = new Set();
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material) materials.add(obj.material);
      });
      materials.forEach((mat) => mat.dispose());
      texture.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
