import { existsSync, mkdirSync, readFileSync, copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";

interface ImageSpec {
  id: string;
  role: "ingredient" | "dish-stage" | "hero" | "heirloom" | "studio";
  width: number;
  height: number;
  label: string;
  barIndex?: number;
  svgBody: string;
}

interface AudioSpec {
  id: string;
  durationSec: number;
  label: string;
  kind: "voice" | "sfx";
}

const ROOT_DIR = path.resolve(process.cwd());
const PUBLIC_LANDING_DIR = path.join(ROOT_DIR, "apps/web/public/landing");
const RAW_DIR = path.join(PUBLIC_LANDING_DIR, "raw");
const OUT_IMAGES_DIR = path.join(PUBLIC_LANDING_DIR, "images");
const OUT_AUDIO_DIR = path.join(PUBLIC_LANDING_DIR, "audio");
const OUT_MANIFEST_PATH = path.join(
  ROOT_DIR,
  "apps/web/src/features/landing/assetManifest.generated.ts",
);

const IMAGE_SPECS: ImageSpec[] = [
  {
    id: "ingredient-tomato",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 14,
    label: "Tomato",
    svgBody: `
      <ellipse cx="400" cy="435" rx="225" ry="205" fill="#E34B36" />
      <path d="M290 365 C305 305 360 285 385 305" stroke="#F68B79" stroke-width="26" stroke-linecap="round" fill="none" opacity="0.65" />
      <path d="M400 225 C418 190 452 195 444 235 C488 228 505 262 465 280 C495 308 468 334 428 310 C408 345 372 342 365 305 C325 320 302 292 332 268 C298 242 325 212 370 232 Z" fill="#467A3C" />
    `,
  },
  {
    id: "ingredient-green-chili",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 28,
    label: "Chili",
    svgBody: `
      <path d="M510 215 C590 255 605 395 505 515 C425 605 290 655 210 620 C180 605 215 570 280 535 C375 480 435 370 430 245 C430 210 470 198 510 215 Z" fill="#3E8242" />
      <path d="M475 235 C525 285 520 390 445 480" stroke="#74B572" stroke-width="18" stroke-linecap="round" fill="none" opacity="0.55" />
      <path d="M480 210 C492 162 528 145 552 160" stroke="#5A8C42" stroke-width="22" stroke-linecap="round" fill="none" />
    `,
  },
  {
    id: "ingredient-onion-half",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 42,
    label: "Onion",
    svgBody: `
      <path d="M180 455 C180 285 305 185 400 165 C495 185 620 285 620 455 C620 570 520 630 400 630 C280 630 180 570 180 455 Z" fill="#8C366C" />
      <ellipse cx="400" cy="440" rx="185" ry="155" fill="#F9ECF4" />
      <ellipse cx="400" cy="442" rx="145" ry="120" fill="none" stroke="#B65B94" stroke-width="14" />
      <ellipse cx="400" cy="444" rx="100" ry="82" fill="none" stroke="#CA76AB" stroke-width="12" />
      <ellipse cx="400" cy="446" rx="55" ry="45" fill="none" stroke="#8C366C" stroke-width="10" />
    `,
  },
  {
    id: "ingredient-garlic",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 56,
    label: "Garlic",
    svgBody: `
      <path d="M400 185 C430 235 555 290 555 435 C555 545 485 605 400 605 C315 605 245 545 245 435 C245 290 370 235 400 185 Z" fill="#F3E7D3" stroke="#D7C4A4" stroke-width="10" />
      <path d="M400 215 C375 315 355 445 365 595" stroke="#DECBB0" stroke-width="10" fill="none" />
      <path d="M400 215 C425 315 445 445 435 595" stroke="#DECBB0" stroke-width="10" fill="none" />
      <path d="M510 515 C565 495 625 535 615 595 C605 630 530 635 495 590 Z" fill="#EFE0C6" stroke="#D5C09D" stroke-width="8" />
    `,
  },
  {
    id: "ingredient-coriander",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 70,
    label: "Coriander",
    svgBody: `
      <path d="M390 640 C395 510 410 415 435 285" stroke="#538D44" stroke-width="18" stroke-linecap="round" fill="none" />
      <path d="M395 490 C315 440 245 450 225 400 C210 360 250 325 295 345 C310 310 365 315 385 365 Z" fill="#468A47" />
      <path d="M415 390 C360 325 320 265 360 225 C400 185 455 215 455 265 C500 255 525 305 480 350 Z" fill="#37773A" />
      <path d="M415 455 C485 400 565 405 585 455 C600 495 555 535 510 510 C495 545 445 530 420 485 Z" fill="#4C944D" />
    `,
  },
  {
    id: "ingredient-lemon",
    role: "ingredient",
    width: 800,
    height: 800,
    barIndex: 82,
    label: "Lemon",
    svgBody: `
      <path d="M180 420 C215 580 410 640 570 545 C615 520 630 470 610 420 Z" fill="#E8B824" />
      <path d="M210 420 C245 545 405 595 545 515 C575 498 590 460 580 420 Z" fill="#FAF0C8" />
      <path d="M235 426 L395 426 L335 528 C285 515 248 475 235 426 Z" fill="#F6D554" />
      <path d="M405 426 L560 426 C550 475 515 512 465 526 Z" fill="#F6D554" />
    `,
  },
  {
    id: "dish-stage-1-laid-out",
    role: "dish-stage",
    width: 1200,
    height: 900,
    label: "Stage 1: Whole ingredients laid out",
    svgBody: `
      <ellipse cx="600" cy="510" rx="410" ry="255" fill="#1C1D20" />
      <ellipse cx="600" cy="495" rx="372" ry="222" fill="#2A2C30" />
      <path d="M165 470 C130 470 130 535 170 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <path d="M1035 470 C1070 470 1070 535 1030 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <circle cx="435" cy="465" r="68" fill="#DE4E38" />
      <circle cx="520" cy="555" r="56" fill="#C93F2B" />
      <ellipse cx="675" cy="445" rx="84" ry="52" fill="#F2DCE8" stroke="#964272" stroke-width="14" />
      <path d="M620 565 C700 545 775 565 820 535" stroke="#458547" stroke-width="24" stroke-linecap="round" fill="none" />
      <circle cx="485" cy="395" r="24" fill="#F2E4CC" />
      <circle cx="775" cy="500" r="22" fill="#D5B263" />
    `,
  },
  {
    id: "dish-stage-2-chopped",
    role: "dish-stage",
    width: 1200,
    height: 900,
    label: "Stage 2: Chopped onions and cracked spices",
    svgBody: `
      <ellipse cx="600" cy="510" rx="410" ry="255" fill="#1C1D20" />
      <ellipse cx="600" cy="495" rx="372" ry="222" fill="#2B2D31" />
      <ellipse cx="600" cy="500" rx="320" ry="182" fill="#F2D993" opacity="0.88" />
      <path d="M165 470 C130 470 130 535 170 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <path d="M1035 470 C1070 470 1070 535 1030 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <g fill="#C97C36">
        <rect x="405" y="435" width="38" height="22" rx="10" transform="rotate(-18 424 446)" />
        <rect x="530" y="510" width="44" height="20" rx="9" transform="rotate(14 552 520)" />
        <rect x="665" y="425" width="42" height="24" rx="10" transform="rotate(-9 686 437)" />
        <rect x="745" y="520" width="36" height="20" rx="8" transform="rotate(24 763 530)" />
      </g>
      <g fill="#6E4423">
        <circle cx="485" cy="485" r="8" /><circle cx="600" cy="465" r="7" /><circle cx="645" cy="545" r="9" />
        <circle cx="510" cy="575" r="7" /><circle cx="715" cy="480" r="8" />
      </g>
    `,
  },
  {
    id: "dish-stage-3-sizzling",
    role: "dish-stage",
    width: 1200,
    height: 900,
    label: "Stage 3: High-heat tomato sizzle",
    svgBody: `
      <ellipse cx="600" cy="510" rx="410" ry="255" fill="#1C1D20" />
      <ellipse cx="600" cy="495" rx="372" ry="222" fill="#2B2D31" />
      <ellipse cx="600" cy="500" rx="330" ry="188" fill="#E36243" />
      <path d="M165 470 C130 470 130 535 170 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <path d="M1035 470 C1070 470 1070 535 1030 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <circle cx="465" cy="475" r="46" fill="#C93A25" />
      <circle cx="620" cy="525" r="52" fill="#CF412B" />
      <circle cx="735" cy="465" r="42" fill="#BA321F" />
      <circle cx="545" cy="425" r="14" fill="#F9CE63" />
      <circle cx="675" cy="560" r="12" fill="#F9CE63" />
      <circle cx="430" cy="545" r="11" fill="#F9CE63" />
    `,
  },
  {
    id: "dish-stage-4-simmering",
    role: "dish-stage",
    width: 1200,
    height: 900,
    label: "Stage 4: Thick thickened karahi simmer",
    svgBody: `
      <ellipse cx="600" cy="510" rx="410" ry="255" fill="#1C1D20" />
      <ellipse cx="600" cy="495" rx="372" ry="222" fill="#2B2D31" />
      <ellipse cx="600" cy="500" rx="335" ry="190" fill="#B53D26" />
      <path d="M165 470 C130 470 130 535 170 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <path d="M1035 470 C1070 470 1070 535 1030 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <ellipse cx="495" cy="475" rx="58" ry="40" fill="#8C2816" />
      <ellipse cx="660" cy="505" rx="64" ry="44" fill="#942C1A" />
      <ellipse cx="565" cy="560" rx="50" ry="34" fill="#7D2212" />
      <circle cx="585" cy="445" r="16" fill="#F2705C" />
      <circle cx="715" cy="455" r="12" fill="#F2705C" />
      <circle cx="445" cy="535" r="14" fill="#F6A25E" />
    `,
  },
  {
    id: "dish-stage-5-plated",
    role: "dish-stage",
    width: 1200,
    height: 900,
    label: "Stage 5: Garnished finished karahi",
    svgBody: `
      <ellipse cx="600" cy="510" rx="410" ry="255" fill="#1C1D20" />
      <ellipse cx="600" cy="495" rx="372" ry="222" fill="#2B2D31" />
      <ellipse cx="600" cy="500" rx="335" ry="190" fill="#C4442A" />
      <path d="M165 470 C130 470 130 535 170 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <path d="M1035 470 C1070 470 1070 535 1030 535" stroke="#1C1D20" stroke-width="26" stroke-linecap="round" fill="none" />
      <ellipse cx="485" cy="480" rx="58" ry="42" fill="#9E2F1B" />
      <ellipse cx="655" cy="500" rx="66" ry="46" fill="#A6341F" />
      <path d="M510 435 L645 485 M545 495 L685 450" stroke="#F6E3A1" stroke-width="11" stroke-linecap="round" />
      <circle cx="580" cy="470" r="22" fill="#468A47" />
      <circle cx="620" cy="520" r="18" fill="#3A7C3D" />
      <path d="M475 545 C525 545 555 570 595 555" stroke="#3E8242" stroke-width="14" stroke-linecap="round" fill="none" />
    `,
  },
  {
    id: "hero-dish",
    role: "hero",
    width: 1200,
    height: 900,
    label: "Signature plated hero dish",
    svgBody: `
      <ellipse cx="600" cy="510" rx="370" ry="230" fill="#F3E7D3" stroke="#D8C7AD" stroke-width="12" />
      <ellipse cx="600" cy="495" rx="305" ry="185" fill="#C8462C" />
      <ellipse cx="520" cy="475" rx="55" ry="38" fill="#9C2E1B" />
      <ellipse cx="655" cy="500" rx="62" ry="42" fill="#A53520" />
      <path d="M525 435 L640 480 M560 495 L665 445" stroke="#F6E3A1" stroke-width="10" stroke-linecap="round" />
      <circle cx="595" cy="465" r="22" fill="#468A47" />
    `,
  },
  {
    id: "family-recipe-card",
    role: "heirloom",
    width: 960,
    height: 720,
    label: "Handwritten family recipe note",
    svgBody: `
      <rect x="130" y="100" width="700" height="520" rx="22" fill="#FBF9F4" stroke="#DCCEB7" stroke-width="8" />
      <line x1="185" y1="215" x2="775" y2="215" stroke="#F2705C" stroke-width="4" opacity="0.6" />
      <line x1="185" y1="295" x2="775" y2="295" stroke="#D7C8B2" stroke-width="3" />
      <line x1="185" y1="375" x2="775" y2="375" stroke="#D7C8B2" stroke-width="3" />
      <line x1="185" y1="455" x2="775" y2="455" stroke="#D7C8B2" stroke-width="3" />
      <path d="M210 185 C270 165 335 190 420 175" stroke="#18181A" stroke-width="10" stroke-linecap="round" fill="none" />
      <path d="M210 270 C310 258 465 280 615 266" stroke="#18181A" stroke-width="7" stroke-linecap="round" fill="none" />
      <path d="M210 350 C340 338 495 360 660 348" stroke="#18181A" stroke-width="7" stroke-linecap="round" fill="none" />
      <path d="M210 430 C295 418 425 442 545 430" stroke="#18181A" stroke-width="7" stroke-linecap="round" fill="none" />
    `,
  },
  {
    id: "studio-step-1",
    role: "studio",
    width: 900,
    height: 675,
    label: "Step photo 1: Crushed coriander",
    svgBody: `
      <ellipse cx="450" cy="365" rx="220" ry="155" fill="#D5B263" />
      <ellipse cx="450" cy="340" rx="185" ry="125" fill="#F3E7D3" />
      <circle cx="400" cy="330" r="14" fill="#8C6232" /><circle cx="465" cy="355" r="16" fill="#6F4A23" />
      <circle cx="505" cy="315" r="12" fill="#8C6232" /><circle cx="435" cy="380" r="11" fill="#A0723A" />
    `,
  },
  {
    id: "studio-step-2",
    role: "studio",
    width: 900,
    height: 675,
    label: "Step photo 2: Copper tadka pan",
    svgBody: `
      <path d="M580 355 L745 275" stroke="#18181A" stroke-width="24" stroke-linecap="round" />
      <circle cx="415" cy="370" r="165" fill="#D87D4A" />
      <circle cx="415" cy="370" r="135" fill="#F6E3A1" />
      <circle cx="385" cy="350" r="10" fill="#5A3318" /><circle cx="445" cy="395" r="12" fill="#5A3318" />
    `,
  },
  {
    id: "studio-step-3",
    role: "studio",
    width: 900,
    height: 675,
    label: "Step photo 3: Ginger & herb garnish",
    svgBody: `
      <ellipse cx="450" cy="370" rx="205" ry="145" fill="#FBF9F4" stroke="#DED2BF" stroke-width="8" />
      <path d="M355 340 L515 390 M380 400 L535 345" stroke="#F6E3A1" stroke-width="14" stroke-linecap="round" />
      <circle cx="445" cy="365" r="32" fill="#468A47" />
      <circle cx="490" cy="395" r="24" fill="#3A7C3D" />
    `,
  },
];

const AUDIO_SPECS: AudioSpec[] = [
  { id: "sample-voice", durationSec: 8.0, label: "Cookalong sample voice", kind: "voice" },
  { id: "sizzle", durationSec: 2.4, label: "Pan sizzle", kind: "sfx" },
  { id: "boil", durationSec: 2.4, label: "Gentle simmer", kind: "sfx" },
  { id: "chop", durationSec: 2.4, label: "Knife chop", kind: "sfx" },
  { id: "whistle", durationSec: 2.4, label: "Cooker whistle", kind: "sfx" },
];

function createSvgContent(spec: ImageSpec): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${spec.width} ${spec.height}" width="${spec.width}" height="${spec.height}" role="img" aria-label="${spec.label}">
${spec.svgBody.trim()}
</svg>
`;
}

function makeBlurDataUrl(svg: string): string {
  const encoded = Buffer.from(svg, "utf8").toString("base64");
  return `data:image/svg+xml;base64,${encoded}`;
}

function synthesizeWavBuffer(spec: AudioSpec): Buffer {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * spec.durationSec);
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // Mono
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  let seed = spec.id.split("").reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) >>> 0;
  const nextNoise = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    if (spec.id === "sample-voice") {
      // Rhythmic multi-syllable vowel-like cadences with pauses for lively FFT response
      const syllablePhase = (t * 3.2) % 1;
      const pauseMask = (t * 0.45) % 1 < 0.78 ? 1 : 0.08;
      const env = Math.sin(Math.PI * Math.min(1, syllablePhase)) ** 1.3 * pauseMask;
      const f0 = 148 + Math.sin(t * 2.4) * 18;
      sample =
        env *
        (0.45 * Math.sin(2 * Math.PI * f0 * t) +
          0.28 * Math.sin(2 * Math.PI * f0 * 2.1 * t) +
          0.16 * Math.sin(2 * Math.PI * f0 * 3.4 * t) +
          0.08 * nextNoise());
    } else if (spec.id === "sizzle") {
      const burst = 0.45 + 0.55 * Math.abs(Math.sin(t * 11.5));
      sample = burst * (0.45 * nextNoise() + 0.15 * Math.sin(2 * Math.PI * 1800 * t));
    } else if (spec.id === "boil") {
      const bubble = Math.max(0, Math.sin(t * 14)) ** 2;
      sample =
        0.35 * Math.sin(2 * Math.PI * (120 + bubble * 90) * t) +
        0.15 * nextNoise() * (0.3 + bubble * 0.7);
    } else if (spec.id === "chop") {
      const beat = (t * 4) % 1;
      const env = beat < 0.16 ? Math.exp(-beat * 36) : 0;
      sample = env * (0.55 * Math.sin(2 * Math.PI * 240 * t) + 0.35 * nextNoise());
    } else {
      // Whistle
      const env = Math.sin(Math.PI * Math.min(1, t / spec.durationSec));
      sample =
        env *
        (0.5 * Math.sin(2 * Math.PI * 1320 * t) +
          0.2 * Math.sin(2 * Math.PI * 2640 * t) +
          0.1 * nextNoise());
    }

    const fade = Math.min(1, t / 0.03, (spec.durationSec - t) / 0.03);
    const clamped = Math.max(-0.92, Math.min(0.92, sample * fade * 0.75));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buf;
}

async function tryLoadSharp() {
  try {
    const importer = new Function("m", "return import(m)") as (m: string) => Promise<unknown>;
    const mod = (await importer("sharp")) as { default?: unknown };
    return mod.default ?? mod;
  } catch {
    return null;
  }
}

function findRawFile(id: string, extensions: string[]): string | null {
  for (const ext of extensions) {
    const candidate = path.join(RAW_DIR, `${id}.${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

async function main() {
  mkdirSync(RAW_DIR, { recursive: true });
  mkdirSync(OUT_IMAGES_DIR, { recursive: true });
  mkdirSync(OUT_AUDIO_DIR, { recursive: true });

  const sharpLib = await tryLoadSharp();
  const imageManifestEntries: Array<{
    id: string;
    role: string;
    label: string;
    src: string;
    webpSrc: string | null;
    avifSrc: string | null;
    width: number;
    height: number;
    barIndex: number | null;
    isPlaceholder: boolean;
    blurDataUrl: string;
  }> = [];

  for (const spec of IMAGE_SPECS) {
    const rawFile = findRawFile(spec.id, ["png", "webp", "avif", "jpg", "jpeg", "svg"]);
    if (rawFile) {
      const ext = path.extname(rawFile).toLowerCase();
      const targetName = `${spec.id}${ext}`;
      const outPath = path.join(OUT_IMAGES_DIR, targetName);
      copyFileSync(rawFile, outPath);

      let webpSrc: string | null = ext === ".webp" ? `/landing/images/${targetName}` : null;
      let avifSrc: string | null = ext === ".avif" ? `/landing/images/${targetName}` : null;
      let blurDataUrl = "";

      if (sharpLib && ext !== ".svg") {
        // Optional sharp WebP/AVIF + blur LQIP export when sharp is present
        type SharpInstance = {
          resize: (w: number, h: number, opts?: object) => SharpInstance;
          webp: (opts?: object) => { toFile: (p: string) => Promise<void> };
          avif: (opts?: object) => { toFile: (p: string) => Promise<void> };
          png: () => { toBuffer: () => Promise<Buffer> };
        };
        const sharpFn = sharpLib as (input: string) => SharpInstance;
        const webpName = `${spec.id}@1x.webp`;
        const avifName = `${spec.id}@1x.avif`;
        await sharpFn(rawFile)
          .resize(spec.width, spec.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .webp({ quality: 88, alphaQuality: 92 })
          .toFile(path.join(OUT_IMAGES_DIR, webpName));
        await sharpFn(rawFile)
          .resize(spec.width, spec.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .avif({ quality: 62 })
          .toFile(path.join(OUT_IMAGES_DIR, avifName));
        const tinyBuf = await sharpFn(rawFile).resize(16, 12).png().toBuffer();
        blurDataUrl = `data:image/png;base64,${tinyBuf.toString("base64")}`;
        webpSrc = `/landing/images/${webpName}`;
        avifSrc = `/landing/images/${avifName}`;
      } else {
        const bytes = readFileSync(outPath);
        const mime = ext === ".svg" ? "image/svg+xml" : `image/${ext.replace(".", "")}`;
        blurDataUrl =
          bytes.length < 4096
            ? `data:${mime};base64,${bytes.toString("base64")}`
            : makeBlurDataUrl(createSvgContent(spec));
      }

      imageManifestEntries.push({
        id: spec.id,
        role: spec.role,
        label: spec.label,
        src: `/landing/images/${targetName}`,
        webpSrc,
        avifSrc,
        width: spec.width,
        height: spec.height,
        barIndex: spec.barIndex ?? null,
        isPlaceholder: false,
        blurDataUrl,
      });
    } else {
      const svg = createSvgContent(spec);
      const outPath = path.join(OUT_IMAGES_DIR, `${spec.id}.svg`);
      writeFileSync(outPath, svg, "utf8");
      imageManifestEntries.push({
        id: spec.id,
        role: spec.role,
        label: spec.label,
        src: `/landing/images/${spec.id}.svg`,
        webpSrc: null,
        avifSrc: null,
        width: spec.width,
        height: spec.height,
        barIndex: spec.barIndex ?? null,
        isPlaceholder: true,
        blurDataUrl: makeBlurDataUrl(svg),
      });
    }
  }

  const audioManifestEntries: Array<{
    id: string;
    kind: string;
    label: string;
    src: string;
    durationSec: number;
    isPlaceholder: boolean;
  }> = [];

  for (const spec of AUDIO_SPECS) {
    const rawAudio = findRawFile(spec.id, ["wav", "mp3", "ogg", "m4a", "webm"]);
    if (rawAudio) {
      const ext = path.extname(rawAudio).toLowerCase();
      const targetName = `${spec.id}${ext}`;
      copyFileSync(rawAudio, path.join(OUT_AUDIO_DIR, targetName));
      audioManifestEntries.push({
        id: spec.id,
        kind: spec.kind,
        label: spec.label,
        src: `/landing/audio/${targetName}`,
        durationSec: spec.durationSec,
        isPlaceholder: false,
      });
    } else {
      const wavBuf = synthesizeWavBuffer(spec);
      const outPath = path.join(OUT_AUDIO_DIR, `${spec.id}.wav`);
      writeFileSync(outPath, wavBuf);
      audioManifestEntries.push({
        id: spec.id,
        kind: spec.kind,
        label: spec.label,
        src: `/landing/audio/${spec.id}.wav`,
        durationSec: spec.durationSec,
        isPlaceholder: true,
      });
    }
  }

  const imageUnion = IMAGE_SPECS.map((s) => `"${s.id}"`).join(" | ");
  const audioUnion = AUDIO_SPECS.map((s) => `"${s.id}"`).join(" | ");

  const tsContent = `// AUTO-GENERATED by scripts/process-assets.ts — do not edit manually.
export type LandingImageId = ${imageUnion};
export type LandingAudioId = ${audioUnion};

export interface LandingImageAsset {
  id: LandingImageId;
  role: "ingredient" | "dish-stage" | "hero" | "heirloom" | "studio";
  label: string;
  src: string;
  webpSrc: string | null;
  avifSrc: string | null;
  width: number;
  height: number;
  barIndex: number | null;
  isPlaceholder: boolean;
  blurDataUrl: string;
}

export interface LandingAudioAsset {
  id: LandingAudioId;
  kind: "voice" | "sfx";
  label: string;
  src: string;
  durationSec: number;
  isPlaceholder: boolean;
}

export const LANDING_IMAGE_MANIFEST: Record<LandingImageId, LandingImageAsset> = ${JSON.stringify(
    Object.fromEntries(imageManifestEntries.map((entry) => [entry.id, entry])),
    null,
    2,
  )} as Record<LandingImageId, LandingImageAsset>;

export const LANDING_AUDIO_MANIFEST: Record<LandingAudioId, LandingAudioAsset> = ${JSON.stringify(
    Object.fromEntries(audioManifestEntries.map((entry) => [entry.id, entry])),
    null,
    2,
  )} as Record<LandingAudioId, LandingAudioAsset>;
`;

  mkdirSync(path.dirname(OUT_MANIFEST_PATH), { recursive: true });
  writeFileSync(OUT_MANIFEST_PATH, tsContent, "utf8");
  console.log(
    `Generated ${imageManifestEntries.length} image assets and ${audioManifestEntries.length} audio assets.`,
  );
}

void main();
