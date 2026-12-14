import {
  ACESFilmicToneMapping,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Shape,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  CLOCK_INNER_RADIUS,
  CLOCK_OUTER_RADIUS,
  DEFAULT_TIMER_SECONDS,
  DIAL_FACE_Z,
  adjustTimerByMinutes,
  buildBezelLatheProfile,
  clampTimerSeconds,
  computeClockCappedDpr,
  computeRemainingFromEndTimestamp,
  computeTiltRadians,
  computeTimerHandAngles,
} from "./clockMath";
import { createClockTextures } from "./clockTextures";

export type TimerStatus = "idle" | "running" | "paused" | "finished";

export interface MinimalClockOptions {
  initialSeconds?: number;
  onStateChange?: (state: { remainingSeconds: number; status: TimerStatus }) => void;
}

export interface MinimalClockHandle {
  toggleStartPause: () => void;
  adjustMinutes: (deltaMinutes: number) => void;
  setSeconds: (seconds: number) => void;
  setScrollTilt: (radiansX: number, radiansY: number) => void;
  getState: () => {
    remainingSeconds: number;
    status: TimerStatus;
  };
  resize: () => void;
  dispose: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

function createRoundedBarShape(width: number, yStart: number, yEnd: number): Shape {
  const r = width / 2;
  const shape = new Shape();
  shape.absarc(0, yStart + r, r, Math.PI, Math.PI * 2, false);
  shape.lineTo(r, yEnd - r);
  shape.absarc(0, yEnd - r, r, 0, Math.PI, false);
  shape.lineTo(-r, yStart + r);
  return shape;
}

function createExtrudedBatonGeometry(
  width: number,
  yStart: number,
  yEnd: number,
  depth: number,
  bevelSize = 0.0018,
): ExtrudeGeometry {
  const shape = createRoundedBarShape(width, yStart, yEnd);
  return new ExtrudeGeometry(shape, {
    depth,
    curveSegments: 24,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
}

function createFlatBatonShadowGeometry(width: number, yStart: number, yEnd: number): ExtrudeGeometry {
  const shape = createRoundedBarShape(width * 1.1, yStart, yEnd);
  return new ExtrudeGeometry(shape, {
    depth: 0.001,
    curveSegments: 16,
    bevelEnabled: false,
  });
}

export function createMinimalWallClock(
  container: HTMLElement,
  options: MinimalClockOptions = {},
): MinimalClockHandle {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setPixelRatio(computeClockCappedDpr(window.devicePixelRatio || 1, isSoftwareGl));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.style.touchAction = "pan-y";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 30);
  camera.position.set(0, 0, 5.8);
  camera.lookAt(0, 0, 0.08);

  const pmremGenerator = new PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.42;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const hemiLight = new HemisphereLight(0xdbe2ee, 0x181a1f, 0.65);
  hemiLight.position.set(0, 6, 4);
  scene.add(hemiLight);

  const keyLight = new DirectionalLight(0xf6f8fc, 2.35);
  keyLight.position.set(-5.2, 5.2, 4.4);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 1.6;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    keyLight.shadow.radius = 4;
  }
  scene.add(keyLight);

  const rimLight = new DirectionalLight(0xcbd3df, 0.45);
  rimLight.position.set(3.6, -3.4, 4.2);
  scene.add(rimLight);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = createClockTextures(maxAnisotropy);

  const clockAssembly = new Group();
  scene.add(clockAssembly);

  const wallShadowGeo = new PlaneGeometry(3.4, 3.4);
  const wallShadowMat = new MeshBasicMaterial({
    map: textures.wallShadowMap,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const wallShadowMesh = new Mesh(wallShadowGeo, wallShadowMat);
  wallShadowMesh.position.set(0.03, -0.03, -0.012);
  clockAssembly.add(wallShadowMesh);

  const profilePoints = buildBezelLatheProfile().map((pt) => new Vector2(pt.radius, pt.z));
  const bezelGeo = new LatheGeometry(profilePoints, 128);
  bezelGeo.rotateX(Math.PI / 2);
  bezelGeo.computeVertexNormals();

  const bezelMat = new MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.62,
    metalness: 0.08,
    bumpMap: textures.matteBumpMap,
    bumpScale: 0.0014,
    envMapIntensity: 0.55,
  });
  const bezelMesh = new Mesh(bezelGeo, bezelMat);
  bezelMesh.castShadow = !isSoftwareGl;
  bezelMesh.receiveShadow = !isSoftwareGl;
  clockAssembly.add(bezelMesh);

  const backplateGeo = new CylinderGeometry(
    CLOCK_OUTER_RADIUS - 0.04,
    CLOCK_OUTER_RADIUS - 0.04,
    0.018,
    96,
  );
  backplateGeo.rotateX(Math.PI / 2);
  const backplateMat = new MeshStandardMaterial({
    color: 0x121316,
    roughness: 0.78,
    metalness: 0.05,
  });
  const backplateMesh = new Mesh(backplateGeo, backplateMat);
  backplateMesh.position.set(0, 0, 0.012);
  clockAssembly.add(backplateMesh);

  const dialFaceGeo = new CircleGeometry(CLOCK_INNER_RADIUS + 0.008, 128);
  const dialFaceMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dialFaceMap,
    roughness: 0.82,
    metalness: 0.02,
    bumpMap: textures.matteBumpMap,
    bumpScale: 0.001,
    envMapIntensity: 0.25,
  });
  const dialFaceMesh = new Mesh(dialFaceGeo, dialFaceMat);
  dialFaceMesh.position.set(0, 0, DIAL_FACE_Z);
  dialFaceMesh.receiveShadow = !isSoftwareGl;
  clockAssembly.add(dialFaceMesh);

  const markerWidth = 0.023;
  const markerOuterR = 0.706;
  const markerInnerR = 0.596;
  const markerGeo = createExtrudedBatonGeometry(
    markerWidth,
    markerInnerR,
    markerOuterR,
    0.011,
    0.0014,
  );
  const markerMat = new MeshStandardMaterial({
    color: 0xd6d9de,
    roughness: 0.58,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });

  const markersGroup = new Group();
  markersGroup.position.set(0, 0, DIAL_FACE_Z + 0.002);
  for (let i = 0; i < 4; i++) {
    const marker = new Mesh(markerGeo, markerMat);
    marker.rotation.z = -(i * Math.PI) / 2;
    marker.castShadow = !isSoftwareGl;
    markersGroup.add(marker);
  }
  clockAssembly.add(markersGroup);

  const handMat = new MeshStandardMaterial({
    color: 0xe6e8ec,
    roughness: 0.52,
    metalness: 0.02,
    envMapIntensity: 0.22,
  });
  const handShadowMat = new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const handWidth = 0.052;
  const shortHandLength = 0.405;
  const longHandLength = 0.538;

  const shortHandGeo = createExtrudedBatonGeometry(
    handWidth,
    -0.018,
    shortHandLength,
    0.011,
    0.0016,
  );
  const shortShadowGeo = createFlatBatonShadowGeometry(handWidth, -0.018, shortHandLength);

  const shortPivot = new Group();
  shortPivot.position.set(0, 0, DIAL_FACE_Z + 0.022);
  const shortHandMesh = new Mesh(shortHandGeo, handMat);
  shortHandMesh.castShadow = !isSoftwareGl;
  shortPivot.add(shortHandMesh);
  clockAssembly.add(shortPivot);

  const shortShadowPivot = new Group();
  shortShadowPivot.position.set(0.012, -0.014, DIAL_FACE_Z + 0.003);
  shortShadowPivot.add(new Mesh(shortShadowGeo, handShadowMat));
  clockAssembly.add(shortShadowPivot);

  const longHandGeo = createExtrudedBatonGeometry(
    handWidth,
    -0.018,
    longHandLength,
    0.011,
    0.0016,
  );
  const longShadowGeo = createFlatBatonShadowGeometry(handWidth, -0.018, longHandLength);

  const longPivot = new Group();
  longPivot.position.set(0, 0, DIAL_FACE_Z + 0.038);
  const longHandMesh = new Mesh(longHandGeo, handMat);
  longHandMesh.castShadow = !isSoftwareGl;
  longPivot.add(longHandMesh);
  clockAssembly.add(longPivot);

  const longShadowPivot = new Group();
  longShadowPivot.position.set(0.015, -0.018, DIAL_FACE_Z + 0.004);
  longShadowPivot.add(new Mesh(longShadowGeo, handShadowMat));
  clockAssembly.add(longShadowPivot);

  const hubRadius = 0.05;
  const hubProfile = [
    new Vector2(0.0, 0.0),
    new Vector2(hubRadius, 0.0),
    new Vector2(hubRadius, 0.032),
    new Vector2(hubRadius * 0.92, 0.036),
    new Vector2(0.0, 0.036),
  ];
  const hubGeo = new LatheGeometry(hubProfile, 48);
  hubGeo.rotateX(Math.PI / 2);
  hubGeo.computeVertexNormals();
  const hubMesh = new Mesh(hubGeo, handMat);
  hubMesh.position.set(0, 0, DIAL_FACE_Z + 0.02);
  hubMesh.castShadow = !isSoftwareGl;
  clockAssembly.add(hubMesh);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let status: TimerStatus = "idle";
  let remainingSeconds = clampTimerSeconds(options.initialSeconds ?? DEFAULT_TIMER_SECONDS);
  let displaySeconds = remainingSeconds;
  let endTimestampMs = 0;
  let lastNotifiedKey = "";

  let scrollRotX = 0;
  let scrollRotY = 0;
  let currentRotX = 0;
  let currentRotY = 0;
  let hoverRotX = 0;
  let hoverRotY = 0;

  let prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reducedMotionMq =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    prefersReducedMotion = e.matches;
    requestRender();
  };
  reducedMotionMq?.addEventListener("change", onReducedMotionChange);

  function syncHandMeshes(secs: number) {
    const angles = computeTimerHandAngles(secs);
    shortPivot.rotation.z = angles.hourZ;
    shortShadowPivot.rotation.z = angles.hourZ;
    longPivot.rotation.z = angles.minuteZ;
    longShadowPivot.rotation.z = angles.minuteZ;
  }

  function notifyState(force = false) {
    const roundedDisplay = Math.ceil(Math.max(0, remainingSeconds) - 1e-6);
    const key = `${status}:${roundedDisplay}`;
    if (force || key !== lastNotifiedKey) {
      lastNotifiedKey = key;
      options.onStateChange?.({ remainingSeconds, status });
    }
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const aspect = width / height;
    camera.aspect = aspect;

    const halfFovRad = MathUtils.degToRad(camera.fov * 0.5);
    const tanHalfFov = Math.tan(halfFovRad);
    const targetRadius = 1.46;
    const zForHeight = targetRadius / tanHalfFov;
    const zForWidth = targetRadius / (tanHalfFov * Math.max(0.25, aspect));
    camera.position.z = Math.max(zForHeight, zForWidth);
    clockAssembly.position.y = 0;
    camera.lookAt(0, 0, 0.08);
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(computeClockCappedDpr(window.devicePixelRatio || 1, isSoftwareGl));
    renderer.setSize(width, height, false);
    requestRender();
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === "mouse" && !prefersReducedMotion) {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2);
      const ny = -(e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2);
      const tilt = computeTiltRadians(nx, ny, 3.2);
      hoverRotX = tilt.rotX;
      hoverRotY = tilt.rotY;
      requestRender();
    }
  }

  function onPointerLeave() {
    hoverRotX = 0;
    hoverRotY = 0;
    requestRender();
  }

  const onVisibilityChange = () => {
    if (!document.hidden && status === "running") {
      remainingSeconds = computeRemainingFromEndTimestamp(endTimestampMs, Date.now());
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        status = "finished";
      }
      displaySeconds = remainingSeconds;
      syncHandMeshes(displaySeconds);
      notifyState(true);
      requestRender();
    }
  };

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", onVisibilityChange);

  let disposed = false;
  let rafId = 0;
  let timeoutId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let lastFrameTime = performance.now();

  function cancelScheduledFrame() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timeoutId) {
      window.clearTimeout(timeoutId);
      timeoutId = 0;
    }
  }

  function afterSoftwareDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== "function") {
      timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const syncStatus = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (syncStatus === gl.UNSIGNALED) {
        timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timeoutId = window.setTimeout(cb, 80);
      }
    };
    timeoutId = window.setTimeout(poll, 5);
  }

  function stepScene(now: number): boolean {
    const realDt = Math.max(0.001, (now - lastFrameTime) / 1000);
    const dt = Math.min(isSoftwareGl ? 0.22 : 0.05, realDt);
    lastFrameTime = now;

    if (status === "running") {
      remainingSeconds = computeRemainingFromEndTimestamp(endTimestampMs, Date.now());
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        status = "finished";
      }
    }

    let handsSettling = false;
    if (status === "running" || prefersReducedMotion) {
      displaySeconds = remainingSeconds;
    } else {
      const diff = remainingSeconds - displaySeconds;
      if (Math.abs(diff) < 0.4) {
        displaySeconds = remainingSeconds;
      } else {
        displaySeconds += diff * (1 - Math.exp(-15 * dt));
        handsSettling = true;
      }
    }

    syncHandMeshes(displaySeconds);
    notifyState();

    const goalX = scrollRotX + hoverRotX;
    const goalY = scrollRotY + hoverRotY;
    let tiltSettling = false;
    if (prefersReducedMotion) {
      currentRotX = goalX;
      currentRotY = goalY;
    } else {
      currentRotX = MathUtils.damp(currentRotX, goalX, 11, dt);
      currentRotY = MathUtils.damp(currentRotY, goalY, 11, dt);
      if (Math.abs(currentRotX - goalX) > 0.001 || Math.abs(currentRotY - goalY) > 0.001) {
        tiltSettling = true;
      }
    }

    clockAssembly.rotation.x = currentRotX;
    clockAssembly.rotation.y = currentRotY;
    wallShadowMesh.position.x = 0.03 - currentRotY * 0.08;
    wallShadowMesh.position.y = -0.03 + currentRotX * 0.08;

    return status === "running" || handsSettling || tiltSettling;
  }

  function requestRender() {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    rafId = requestAnimationFrame((now) => {
      rafId = 0;
      if (disposed) return;
      renderDirty = false;
      const needsNextFrame = stepScene(now);
      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (disposed) return;
        if (needsNextFrame || renderDirty) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterSoftwareDraw(finish);
      } else {
        finish();
      }
    });
  }

  syncHandMeshes(displaySeconds);
  notifyState(true);
  resize();

  return {
    toggleStartPause() {
      if (status === "running") {
        remainingSeconds = computeRemainingFromEndTimestamp(endTimestampMs, Date.now());
        status = remainingSeconds > 0 ? "paused" : "finished";
      } else {
        if (remainingSeconds <= 0) {
          remainingSeconds = DEFAULT_TIMER_SECONDS;
        }
        endTimestampMs = Date.now() + remainingSeconds * 1000;
        status = "running";
      }
      notifyState(true);
      requestRender();
    },
    adjustMinutes(deltaMinutes: number) {
      const next = adjustTimerByMinutes(remainingSeconds, deltaMinutes);
      remainingSeconds = next;
      if (status === "running") {
        if (remainingSeconds <= 0) {
          status = "idle";
        } else {
          endTimestampMs = Date.now() + remainingSeconds * 1000;
        }
      } else if (status === "finished" && remainingSeconds > 0) {
        status = "idle";
      }
      notifyState(true);
      requestRender();
    },
    setSeconds(seconds: number) {
      remainingSeconds = clampTimerSeconds(seconds);
      if (status === "running") {
        if (remainingSeconds <= 0) {
          status = "idle";
        } else {
          endTimestampMs = Date.now() + remainingSeconds * 1000;
        }
      } else {
        status = "idle";
      }
      notifyState(true);
      requestRender();
    },
    setScrollTilt(radiansX: number, radiansY: number) {
      scrollRotX = MathUtils.clamp(radiansX, -0.35, 0.35);
      scrollRotY = MathUtils.clamp(radiansY, -0.45, 0.45);
      requestRender();
    },
    getState() {
      return {
        remainingSeconds,
        status,
      };
    },
    resize,
    dispose() {
      disposed = true;
      cancelScheduledFrame();
      resizeObserver.disconnect();
      reducedMotionMq?.removeEventListener("change", onReducedMotionChange);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      wallShadowGeo.dispose();
      wallShadowMat.dispose();
      bezelGeo.dispose();
      bezelMat.dispose();
      backplateGeo.dispose();
      backplateMat.dispose();
      dialFaceGeo.dispose();
      dialFaceMat.dispose();
      markerGeo.dispose();
      markerMat.dispose();
      shortHandGeo.dispose();
      shortShadowGeo.dispose();
      longHandGeo.dispose();
      longShadowGeo.dispose();
      hubGeo.dispose();
      handMat.dispose();
      handShadowMat.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}
