import { CatmullRomCurve3, Vector3, Quaternion, Matrix4 } from "three";

// Local -Z follows the route. This upright frame is for nonvertical routes.
export const course = {
  speed: 22,
  halfWidth: 8,
  halfHeight: 4.5,
  points: [
    [0, 18, 0],
    [0, 18, -86],
    [8, 18, -150],
    [73, 21, -223],
    [172, 34, -243],
    [235, 42, -190],
    [246, 38, -86],
    [199, 22, -10],
    [145, 14, 72],
    [56, 16, 104],
    [5, 18, 67],
  ],
};
export const rail = new CatmullRomCurve3(
  course.points.map(([x, y, z]) => new Vector3(x, y, z)),
  true,
);
rail.arcLengthDivisions = 11000;
export const length = rail.getLength();
const up = new Vector3(0, 1, 0);
export function sample(distance: number) {
  const t = (((distance % length) + length) % length) / length;
  const position = rail.getPointAt(t),
    forward = rail.getTangentAt(t);
  const basis = new Matrix4().lookAt(
    position,
    position.clone().add(forward),
    up,
  );
  return {
    position,
    forward,
    rotation: new Quaternion().setFromRotationMatrix(basis),
  };
}
export type Stick = { x: number; y: number };
export type FlightInput = Stick & { absolute?: boolean };
export function fresh() {
  return { x: 0, y: 0, vx: 0, vy: 0, distance: 0 };
}
export function advance(
  state: ReturnType<typeof fresh>,
  input: FlightInput,
  dt: number,
) {
  if (dt <= 0) return;
  state.distance = (state.distance + dt * course.speed) % length;
  if (input.absolute) {
    // The hit position follows the hand immediately. Smooth only the visual roll and pitch.
    const x = course.halfWidth * Math.max(-1, Math.min(1, input.x));
    const y = course.halfHeight * Math.max(-1, Math.min(1, input.y));
    const blend = -Math.expm1(-dt / 0.055);
    const bank = (delta: number) => Math.max(-24, Math.min(24, delta / dt));
    state.vx += blend * (bank(x - state.x) - state.vx);
    state.vy += blend * (bank(y - state.y) - state.vy);
    state.x = x;
    state.y = y;
    return;
  }
  const scale = 24 / Math.max(1, Math.hypot(input.x, input.y));
  // Exact integral of a first-order velocity response.

  for (const axis of ["x", "y"] as const) {
    const tau = input[axis] === 0 ? 0.016 : 0.032,
      blend = -Math.expm1(-dt / tau);
    const v = axis === "x" ? "vx" : "vy",
      bound = axis === "x" ? course.halfWidth : course.halfHeight;
    const target = input[axis] * scale,
      change = (target - state[v]) * blend;
    state[axis] += target * dt - tau * change;
    state[v] += change;
    if (Math.abs(state[axis]) >= bound) {
      state[axis] = Math.sign(state[axis]) * bound;
      if (state[axis] * state[v] > 0) state[v] = 0;
    }
  }
}
