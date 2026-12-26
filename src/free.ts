import { advanceTrick, type Trick } from "./tricks.ts";
import type { FlightInput } from "./flight.ts";

export type Solid = {
  x: number;
  z: number;
  w: number;
  d: number;
  top: number;
  bottom: number;
  round?: boolean;
};
export const boostMax = 3,
  maxThrottle = 46,
  cruise = 22,
  spanX = 13.5 * 0.6,
  spanY = 7 * 0.6;
export function freeFlight() {
  return {
    x: 0,
    y: 18,
    z: -5,
    yaw: 0,
    trick: undefined as
      { kind: Trick; elapsed: number; radius: number } | undefined,
    pitch: 0,
    roll: 0,
    bankPhase: 0,
    arcX: 0,
    arcY: 0,
    arcZ: 0,
    trail: 0,
    speed: cruise,
    baseSpeed: cruise,
    boosting: false,
    boostPhase: 0,
    glow: 0,
    offsetX: 0,
    offsetY: 0,
    bank: 0,
    lift: 0,
    hit: "",
    obstacle: undefined as Solid | undefined,
    ready: false,
  };
}
export type Flight = ReturnType<typeof freeFlight>;
const clamp = (n: number) => Math.min(1, Math.max(-1, n));
// Heading is clockwise from north (-Z). The camera follows the new heading
// without rolling. Both hand displacement and hard banks can move the jet sideways.
export function fly(
  f: Flight,
  input: FlightInput,
  throttle: number,
  seconds: number,
  solids: Solid[],
  tilt: { x: number; y: number },
  boost = false,
  bankAxis = 0,
) {
  if (f.hit || seconds <= 0) return;
  if (
    !f.ready &&
    !input.x &&
    !input.y &&
    !tilt.x &&
    !tilt.y &&
    !throttle &&
    !boost
  )
    return;
  f.ready = true;
  f.boosting = boost;
  const steps = Math.ceil(seconds * 120),
    dt = seconds / steps;
  for (let i = 0; i < steps; i++) {
    const oldX = f.x,
      oldY = f.y,
      oldZ = f.z,
      previousX = f.offsetX,
      previousY = f.offsetY;
    const control = (value: number, target: number) =>
      input.absolute
        ? value + (clamp(target) - value) * -Math.expm1(-dt / 0.04)
        : value +
          Math.sign(target - value) *
            Math.min(Math.abs(target - value), dt * 3.8);
    f.offsetX = control(previousX, input.x);
    f.offsetY = control(previousY, input.y);
    f.bank = control(f.bank, f.trick ? 0 : tilt.x);
    const banking = f.trick?.kind === "left" || f.trick?.kind === "right";
    f.lift = control(f.lift, f.trick && !banking ? 0 : tilt.y);
    const power = clamp(throttle);
    f.baseSpeed +=
      (cruise + power * (power > 0 ? maxThrottle - cruise : 17) - f.baseSpeed) *
      -Math.expm1(-dt / 0.16);
    // Reverse the same envelope on release or re-grip, with no speed jump.
    const phase = (f.boostPhase = Math.max(
      0,
      Math.min(1, f.boostPhase + dt / (boost ? 0.28 : -0.36)),
    ));
    f.glow = phase * phase * (3 - 2 * phase);
    f.speed = f.baseSpeed * (1 + (boostMax - 1) * f.glow);
    // Leveling the wrist stops steering immediately while the mesh settles.
    const move = f.trick ? advanceTrick(f, dt, bankAxis) : undefined;
    const turn = move?.turn ?? (tilt.x * f.bank > 0 ? f.bank * 1.55 * dt : 0);
    const climb =
      (banking ? undefined : move?.rise) ??
      (tilt.y * f.lift > 0 ? f.lift * 23 * dt : 0);
    const forward = move?.forward ?? f.speed * dt;
    const angle = f.yaw + turn / 2,
      s = Math.sin(angle),
      c = Math.cos(angle);
    f.yaw += turn;
    const side = spanX * (f.offsetX - previousX) + (move?.lateral ?? 0);
    f.x += s * forward + c * side;
    f.z += -c * forward + s * side;
    f.y = Math.max(
      3,
      Math.min(
        f.trick?.kind === "loop" ? 170 : 145,
        f.y + spanY * (f.offsetY - previousY) + climb,
      ),
    );
    // Sweep fast hand movements in short segments, even after a dropped frame.
    const n = Math.ceil(Math.hypot(f.x - oldX, f.y - oldY, f.z - oldZ) / 0.75);
    for (let j = 1; j <= n; j++) {
      const t = j / n,
        x = oldX + (f.x - oldX) * t,
        y = oldY + (f.y - oldY) * t,
        z = oldZ + (f.z - oldZ) * t;
      if (x < -264 || x > 456 || z < -425 || z > 235)
        f.hit = "Beyond Amber Bay";
      else
        for (const b of solids) {
          if (y > b.top + 0.6 || y < b.bottom - 0.6) continue;
          if (
            Math.abs(x - b.x) < b.w / 2 + 1.4 &&
            Math.abs(z - b.z) < b.d / 2 + 1.4
          ) {
            if (
              b.round &&
              ((x - b.x) / (b.w / 2 + 1.4)) ** 2 +
                ((z - b.z) / (b.d / 2 + 1.4)) ** 2 >=
                1
            )
              continue;
            f.obstacle = b;
            f.hit = "Impact";
            break;
          }
        }
      if (f.hit) {
        Object.assign(f, {
          x,
          y,
          z,
          boosting: false,
          boostPhase: 0,
          glow: 0,
          speed: 0,
        });
        return;
      }
    }
  }
}
