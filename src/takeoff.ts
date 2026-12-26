import { MathUtils } from "three";
import { cruise } from "./free.ts";

export const approach = { x: 0, y: 32, z: 59 };
export const launchDuration = 3.52;
const endZ = 16;
export function logoPose(t: number) {
  const progress = MathUtils.smoothstep(t, 1.06, 1.89);
  return { progress, z: -6 + progress * 19 };
}
// Integrate a smooth acceleration to cruise. Finish accelerating before the
// handoff, and preserve any fraction of a frame beyond the launch duration.
export function launchPose(t: number, xr: boolean) {
  const midpoint = launchDuration - (approach.z - endZ) / cruise;
  const ramp = 2.4;
  const u = MathUtils.clamp((t - midpoint) / ramp + 0.5, 0, 1);
  const travel =
    cruise *
    (ramp * u ** 3 * (1 - u * 0.5) + Math.max(0, t - midpoint - ramp * 0.5));
  const rise = MathUtils.smoothstep(t, 0, 1.6);
  const settle = MathUtils.smoothstep(t, 1.56, launchDuration);
  const glide = MathUtils.smoothstep(t, 0.86, launchDuration);
  const lift = rise - settle;
  const zOffset = 12 * (1 - MathUtils.smoothstep(t, 0, 2.1));
  const pitch = 0.41 * (1 - rise) - 0.11 * lift;
  const scale = 0.75 + 0.25 * rise;
  // Release the title mix only once the exhaust nozzle clears the moving logo.
  const tailZ = zOffset + 3.36 * scale * Math.cos(pitch);
  const clearance = logoPose(t).z - tailZ;
  return {
    clearedLogo: clearance >= 0,
    backgroundBlur: 1 - MathUtils.smoothstep(clearance, 0, 9),
    z: approach.z - travel,
    y: approach.y - 14 * glide,
    xOffset: -5 * (1 - rise),
    yOffset: -17 * (1 - rise) + lift * (xr ? 8 : 12),
    zOffset,
    pitch,
    roll: 0.67 * lift,
    scale,
    glow: Math.sin(Math.PI * rise) * 0.42 + 0.28 * lift,
    thrust: lift,
    engine: cruise * rise + (82 - cruise) * lift,
  };
}
