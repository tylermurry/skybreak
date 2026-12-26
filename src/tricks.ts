import type { Flight } from "./free.ts";

export type Trick = "left" | "right" | "loop" | "dash";
export const trickKeys: Partial<Record<string, Trick>> = {
  KeyJ: "left",
  KeyL: "right",
  KeyK: "loop",
  KeyI: "dash",
};
const duration = { loop: 1.55, dash: 0.68 };
const ease = (t: number) => t * t * (3 - 2 * t);
const tau = 2 * Math.PI;
const loopAngle = (u: number) =>
  tau * u + 0.1 * Math.sin(tau * u) - 0.12 * Math.sin(2 * tau * u);

export function startTrick(f: Flight, kind: Trick) {
  if (!f.ready || f.hit || f.trick) return false;
  f.trick = { kind, elapsed: 0, radius: Math.min(12, 8.3 + f.speed * 0.027) };
  return true;
}

// Integrate each arc inside the same swept collision steps as normal flight.
export function advanceTrick(f: Flight, dt: number, bankAxis: number) {
  const move = f.trick!;
  const { kind, radius } = move;
  if (kind === "left" || kind === "right") {
    // Roll in quickly and sustain the turn. Integrate lateral travel separately
    // so the player feels the cut without a spike in camera rotation.
    const side = kind === "left" ? -1 : 1;
    const target = bankAxis || (move.elapsed < 0.11 ? side : 0);
    move.elapsed += dt;
    const phase = f.bankPhase;
    const rate = target === 0 ? 1 / 0.15 : 1 / 0.17;
    f.bankPhase +=
      Math.sign(target - phase) * Math.min(Math.abs(target - phase), rate * dt);
    const bank = Math.sign(f.bankPhase) * ease(Math.abs(f.bankPhase));
    f.roll = -bank * 1.23;
    f.arcX = bank * 2.1;
    f.trail = Math.abs(bank);
    if (!f.bankPhase && !target) f.trick = undefined;
    return {
      turn: bank * 3 * dt,
      forward: f.speed * dt,
      lateral: bank * 13 * dt,
      rise: 0,
    };
  }
  const length = duration[kind];
  const from = move.elapsed / length;
  move.elapsed = Math.min(length, move.elapsed + dt);
  const u = move.elapsed / length;
  const pulse = Math.sin(Math.PI * u);
  f.trail = Math.min(1, pulse * 2.6);
  let forward = f.speed * dt,
    rise = 0;
  if (kind === "loop") {
    const a = loopAngle(from),
      b = loopAngle(u);
    forward =
      radius * (Math.sin(b) - Math.sin(a)) +
      f.speed * Math.max(0, dt - length * (u - from));
    rise = radius * (Math.cos(a) - Math.cos(b));
    f.pitch = b;
    // Let the aircraft trace the arc in frame. The player's horizon stays level.
    f.arcY = 3.6 * (1 - Math.cos(b));
    f.arcZ = -4.6 * Math.sin(b) - 1.8 * (1 - Math.cos(b));
  } else if (kind === "dash") {
    f.roll = -tau * ease(u);
    f.glow = Math.max(f.glow, pulse * pulse);
    f.speed +=
      Math.max(0, Math.min(138, f.speed + 62) - f.speed) * pulse * pulse;
    forward = f.speed * dt;
  }
  if (u === 1) {
    f.trick = undefined;
    f.roll = f.pitch = f.arcY = f.arcZ = f.trail = 0;
  }
  return { forward, rise, turn: 0, lateral: 0 };
}
