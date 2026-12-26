import { MathUtils, Vector3 } from "three";
import { spanX, spanY, type Flight } from "./free.ts";
const up = new Vector3(0, 1, 0);
// Keep native depth so each eye projects the lock through the same point as
// the enemy, even when the pilot leans away from the initial head position.
export function flightFrame(position: Vector3, f: Flight) {
  const p = position
    .clone()
    .sub(new Vector3(f.x, f.y, f.z))
    .applyAxisAngle(up, f.yaw);
  p.x += spanX * f.offsetX + f.arcX;
  p.y += spanY * f.offsetY;
  return p;
}

// Intersect the gun axis with the rival's depth plane in the flight frame.
// The reticle still follows the pilot, even when aim assistance is active.
export function cannonSight(target: Vector3, f: Flight, active: boolean) {
  const depth = active && target.z < 0 ? -target.z : 100;
  return new Vector3(
    spanX * f.offsetX + f.arcX,
    spanY * f.offsetY + 0.45 * f.lift * depth,
    -depth,
  );
}

export function cannonAssist(cosine: number, range: number) {
  // Feather out the lead correction at the edge of the arcade aim cone.
  const angle = (Math.acos(MathUtils.clamp(cosine, -1, 1)) * 180) / Math.PI;
  return (
    0.84 *
    (1 - MathUtils.smoothstep(angle, 3.5, 9)) *
    (1 - MathUtils.smoothstep(range, 110, 155))
  );
}
export function missileLock(
  lock: number,
  cosine: number,
  range: number,
  dt: number,
) {
  return range < 155 && cosine > Math.cos((16 * Math.PI) / 180)
    ? Math.min(1, lock + dt / 0.35)
    : 0;
}

// Aim at the hot exhaust, then steer independently of the pilot's reticle.
export function seekExhaust(
  direction: Vector3,
  missile: Vector3,
  exhaust: Vector3,
  velocity: Vector3,
  speed: number,
  dt: number,
) {
  const aim = exhaust.clone().sub(missile);
  const lead = Math.min(0.7, aim.length() / speed);
  aim.addScaledVector(velocity, lead).normalize();
  return direction.lerp(aim, -Math.expm1(-dt * 17)).normalize();
}
// B is edge-triggered by the input layer. Guidance is decided at release
// from the wing, so later target changes never steer a direct shot.
export function missileMode(pressed: boolean, ready: boolean, lock: number) {
  if (!pressed || !ready) return null;
  return lock === 1 ? "guided" : "direct";
}

// Integrate the eased launch analytically so a frame spanning ignition still
// sweeps the same distance at 30 Hz and 90 Hz.
export function missileTravel(age: number, inherited: number) {
  const ramp = 0.285;
  const t = MathUtils.clamp(age / ramp, 0, 1);
  return (
    (78 + inherited) * age +
    157 * (ramp * t * t * t * (1 - 0.5 * t) + Math.max(0, age - ramp))
  );
}
