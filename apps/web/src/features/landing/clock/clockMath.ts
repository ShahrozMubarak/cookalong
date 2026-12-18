export interface ClockHandAngles {
  hourZ: number;
  minuteZ: number;
  secondZ: number;
}

export interface ProfilePoint {
  radius: number;
  z: number;
}

export const MAX_TIMER_SECONDS = 60 * 60;
export const DEFAULT_TIMER_SECONDS = 20 * 60;
export const CLOCK_OUTER_RADIUS = 1.0;
export const CLOCK_INNER_RADIUS = 0.765;
export const CLOCK_DEPTH = 0.28;
export const DIAL_FACE_Z = 0.045;

export function clampTimerSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  if (seconds <= 0) return 0;
  if (seconds >= MAX_TIMER_SECONDS) return MAX_TIMER_SECONDS;
  return seconds;
}

export function adjustTimerByMinutes(currentSeconds: number, deltaMinutes: number): number {
  const safe = clampTimerSeconds(currentSeconds);
  const baseMinutes = deltaMinutes > 0 ? Math.floor(safe / 60) : Math.ceil(safe / 60);
  const nextSeconds = (baseMinutes + deltaMinutes) * 60;
  return clampTimerSeconds(nextSeconds);
}

export function computeRemainingFromEndTimestamp(endTimestampMs: number, nowMs: number): number {
  if (!Number.isFinite(endTimestampMs) || !Number.isFinite(nowMs)) return 0;
  return clampTimerSeconds((endTimestampMs - nowMs) / 1000);
}

export function computeTimerHandAngles(remainingSeconds: number): ClockHandAngles {
  const clamped = clampTimerSeconds(remainingSeconds);
  const minuteFraction = clamped / MAX_TIMER_SECONDS;
  const subMinuteSeconds = clamped % 60;
  const secondFraction = subMinuteSeconds / 60;

  const toClockZ = (fraction: number): number => {
    const angle = -fraction * Math.PI * 2;
    return Object.is(angle, -0) ? 0 : angle;
  };

  return {
    hourZ: toClockZ(minuteFraction),
    minuteZ: toClockZ(secondFraction),
    secondZ: toClockZ(secondFraction),
  };
}

export function formatTimerMMSS(seconds: number): string {
  const clamped = clampTimerSeconds(seconds);
  const totalWhole = Math.ceil(clamped - 1e-6);
  const mins = Math.floor(totalWhole / 60);
  const secs = totalWhole % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function buildBezelLatheProfile(): ProfilePoint[] {
  const points: ProfilePoint[] = [];
  const R = CLOCK_OUTER_RADIUS;
  const rInner = CLOCK_INNER_RADIUS;
  const H = CLOCK_DEPTH;
  const zFace = DIAL_FACE_Z;

  points.push({ radius: rInner - 0.02, z: 0.004 });
  points.push({ radius: R - 0.032, z: 0.004 });

  const rearArcSteps = 8;
  for (let i = 0; i <= rearArcSteps; i++) {
    const t = i / rearArcSteps;
    const angle = -Math.PI / 2 + t * (Math.PI / 2);
    points.push({
      radius: R - 0.032 + Math.cos(angle) * 0.032,
      z: 0.036 + Math.sin(angle) * 0.032,
    });
  }

  points.push({ radius: R, z: H * 0.52 });
  points.push({ radius: R - 0.006, z: H - 0.034 });

  const outerLipSteps = 10;
  for (let i = 0; i <= outerLipSteps; i++) {
    const t = i / outerLipSteps;
    const angle = t * (Math.PI * 0.56);
    points.push({
      radius: R - 0.04 + Math.cos(angle) * 0.034,
      z: H - 0.034 + Math.sin(angle) * 0.034,
    });
  }

  points.push({ radius: R - 0.062, z: H });

  const funnelSteps = 18;
  const rStart = R - 0.066;
  const rEnd = rInner;
  const zStart = H - 0.003;
  const zEnd = zFace + 0.004;

  for (let i = 1; i <= funnelSteps; i++) {
    const t = i / funnelSteps;
    const r = rStart + (rEnd - rStart) * t;
    const concaveCurve = Math.pow(t, 1.12);
    const z = zStart + (zEnd - zStart) * concaveCurve;
    points.push({ radius: r, z });
  }

  points.push({ radius: rInner - 0.012, z: zFace - 0.004 });
  points.push({ radius: rInner - 0.02, z: 0.004 });

  return points;
}

export function computeClockCappedDpr(
  devicePixelRatio: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) return 1;
  return Math.min(devicePixelRatio, 2);
}

export function computeTiltRadians(
  nx: number,
  ny: number,
  maxDegrees: number,
): { rotX: number; rotY: number } {
  const clamp = (v: number) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const maxRad = (maxDegrees * Math.PI) / 180;
  const cx = clamp(nx);
  const cy = clamp(ny);
  return {
    rotX: Object.is(-cy * maxRad, -0) ? 0 : -cy * maxRad,
    rotY: Object.is(cx * maxRad, -0) ? 0 : cx * maxRad,
  };
}
