import { motion } from "../config";
type Vec3 = [number, number, number];
type Shot = [number, Vec3, Vec3, Vec3, number];
const mobileExit: Record<number, number> = { 0.78: -0.6, 0.9: -6, 1: -8 };
export const desktopQuery: MediaQueryList | null =
  typeof window !== "undefined"
    ? matchMedia("(min-width: " + motion.breakpoint + "px)")
    : null;
export function shotsFor(isMobile: boolean) {
  return (motion.shots as unknown as Shot[]).map(([at, camera, target, pot, yaw]) => {
    if (!isMobile) return { at, camera, target, pot, yaw };
    const exit = mobileExit[at];
    return {
      at,
      camera: [camera[0], camera[1], camera[2] + motion.mobile.zOffset],
      target: [0, target[1], target[2]],
      pot: [0, exit ?? pot[1] + motion.mobile.potY, pot[2]],
      yaw,
    };
  });
}
