import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

export interface ClockTextureSet {
  dialFaceMap: CanvasTexture;
  wallShadowMap: CanvasTexture;
  matteBumpMap: CanvasTexture;
  dispose: () => void;
}

function createMatteBumpTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 1337;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = 122 + ((seed >>> 24) & 15);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.needsUpdate = true;
  return texture;
}

function createDialFaceTexture(maxAnisotropy: number): CanvasTexture {
  const size = 1024;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const baseGrad = ctx.createLinearGradient(size * 0.14, size * 0.12, size * 0.88, size * 0.9);
    baseGrad.addColorStop(0.0, "#272a30");
    baseGrad.addColorStop(0.28, "#2d3138");
    baseGrad.addColorStop(0.58, "#1b1d22");
    baseGrad.addColorStop(0.84, "#111317");
    baseGrad.addColorStop(1.0, "#0b0c0f");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    const lightPool = ctx.createRadialGradient(
      size * 0.36,
      size * 0.34,
      size * 0.03,
      size * 0.4,
      size * 0.4,
      size * 0.46,
    );
    lightPool.addColorStop(0.0, "rgba(255, 255, 255, 0.11)");
    lightPool.addColorStop(0.5, "rgba(255, 255, 255, 0.035)");
    lightPool.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = lightPool;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.clip();

    const castGrad = ctx.createRadialGradient(
      half + size * 0.072,
      half + size * 0.072,
      size * 0.34,
      half + size * 0.058,
      half + size * 0.058,
      size * 0.562,
    );
    castGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.0)");
    castGrad.addColorStop(0.64, "rgba(0, 0, 0, 0.0)");
    castGrad.addColorStop(0.82, "rgba(0, 0, 0, 0.28)");
    castGrad.addColorStop(0.93, "rgba(0, 0, 0, 0.55)");
    castGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.78)");
    ctx.fillStyle = castGrad;
    ctx.fillRect(0, 0, size, size);

    const aoGrad = ctx.createRadialGradient(half, half, size * 0.44, half, half, size * 0.502);
    aoGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.0)");
    aoGrad.addColorStop(0.76, "rgba(0, 0, 0, 0.08)");
    aoGrad.addColorStop(0.94, "rgba(0, 0, 0, 0.34)");
    aoGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.62)");
    ctx.fillStyle = aoGrad;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createWallShadowTexture(): CanvasTexture {
  const size = 1024;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const cxWide = half + size * 0.042;
    const cyWide = half + size * 0.046;
    const wideGrad = ctx.createRadialGradient(cxWide, cyWide, size * 0.14, cxWide, cyWide, size * 0.36);
    wideGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.34)");
    wideGrad.addColorStop(0.42, "rgba(0, 0, 0, 0.2)");
    wideGrad.addColorStop(0.7, "rgba(0, 0, 0, 0.07)");
    wideGrad.addColorStop(0.88, "rgba(0, 0, 0, 0.015)");
    wideGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = wideGrad;
    ctx.fillRect(0, 0, size, size);

    const cxMid = half + size * 0.026;
    const cyMid = half + size * 0.028;
    const midGrad = ctx.createRadialGradient(cxMid, cyMid, size * 0.2, cxMid, cyMid, size * 0.32);
    midGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.44)");
    midGrad.addColorStop(0.6, "rgba(0, 0, 0, 0.28)");
    midGrad.addColorStop(0.82, "rgba(0, 0, 0, 0.1)");
    midGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = midGrad;
    ctx.fillRect(0, 0, size, size);

    const cxTight = half + size * 0.012;
    const cyTight = half + size * 0.014;
    const tightGrad = ctx.createRadialGradient(cxTight, cyTight, size * 0.24, cxTight, cyTight, size * 0.29);
    tightGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.62)");
    tightGrad.addColorStop(0.76, "rgba(0, 0, 0, 0.38)");
    tightGrad.addColorStop(0.92, "rgba(0, 0, 0, 0.1)");
    tightGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = tightGrad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createClockTextures(maxAnisotropy: number): ClockTextureSet {
  const dialFaceMap = createDialFaceTexture(maxAnisotropy);
  const wallShadowMap = createWallShadowTexture();
  const matteBumpMap = createMatteBumpTexture();

  return {
    dialFaceMap,
    wallShadowMap,
    matteBumpMap,
    dispose() {
      dialFaceMap.dispose();
      wallShadowMap.dispose();
      matteBumpMap.dispose();
    },
  };
}
