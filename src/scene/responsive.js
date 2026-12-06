import { motion } from "../config.js";

export const desktopQuery = matchMedia(
  "(min-width: " + motion.breakpoint + "px)",
);

export function waypointsFor(isMobile) {
  return motion.waypoints.map((wp) =>
    isMobile && wp.mobile ? { ...wp, ...wp.mobile } : wp,
  );
}
