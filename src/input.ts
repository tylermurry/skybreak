import type { Trick } from "./tricks.ts";
import { Quaternion, Euler } from "three";
import type { FlightInput } from "./flight.ts";
type HandPoint = Pick<DOMPointReadOnly, "x" | "y" | "z">;
export function handInput(
  center: HandPoint,
  hand: HandPoint,
  yaw: number,
): FlightInput {
  // Use the anchored stage axes. Wrist rotation, reach and head turns do not steer.
  const right =
    (hand.x - center.x) * Math.cos(yaw) - (hand.z - center.z) * Math.sin(yaw);
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    absolute: true,
    x: clamp(right / 0.18),
    y: clamp((hand.y - center.y) / 0.12),
  };
}

export const keys = new Set<string>();
export function keyboard() {
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  return {
    x: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    y: down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown"),
  };
}
export function freeKeyboard() {
  const axis = (a: string, b: string) =>
    Number(keys.has(a)) - Number(keys.has(b));
  return {
    stick: { x: axis("KeyD", "KeyA"), y: axis("KeyW", "KeyS") },
    tilt: {
      x: axis("ArrowRight", "ArrowLeft"),
      y: axis("ArrowUp", "ArrowDown"),
    },
  };
}

// Express the change from the comfortable grip in the fixed stage axes.
// Yaw is ignored, so pointing sideways alone never banks the plane.
export function wristTilt(
  current: Quaternion,
  neutral: Quaternion,
  yaw: number,
) {
  const stage = new Quaternion(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
  const delta = stage
    .clone()
    .invert()
    .multiply(current)
    .multiply(neutral.clone().invert())
    .multiply(stage);
  const angles = new Euler().setFromQuaternion(delta, "YXZ");
  const axis = (radians: number) => {
    const degrees = (Math.abs(radians) * 180) / Math.PI;
    if (degrees <= 4) return 0;
    return Math.sign(radians) * Math.min(1, (degrees - 4) / 26);
  };
  return { x: axis(-angles.z), y: axis(angles.x) };
}
export class Controller {
  level = new Quaternion();
  source?: XRInputSource;
  neutral?: HandPoint;
  throttleOrigin?: HandPoint;
  previous: boolean[] = [];
  private banking = false;
  private stickArmed = false;
  private centerOnNextPose = false;

  beginFlight() {
    // Sample the first tracked grip after the fly-in. Retain button history
    // so holding A through the transition cannot immediately pause the game.
    this.centerOnNextPose = true;
  }

  read(
    frame: XRFrame,
    space: XRReferenceSpace,
    yaw = 0,
    free = false,
    dogfight = false,
  ) {
    const sources = Array.from(frame.session.inputSources).filter(
      (s) => s.gripSpace && s.gamepad && !s.hand,
    );
    const source =
      sources.find((s) => s === this.source) ??
      sources.find((s) => s.handedness === "right") ??
      sources[0];
    const grip = source && frame.getPose(source.gripSpace!, space);
    if (!grip) {
      this.source = undefined;
      this.neutral = undefined;
      this.throttleOrigin = undefined;
      return;
    }
    const { x, y, z } = grip.transform.position;
    const pose = { x, y, z };
    const q = grip.transform.orientation;
    const attitude = q ? new Quaternion(q.x, q.y, q.z, q.w) : new Quaternion();
    const buttons = source.gamepad!.buttons.map((b) => b.pressed);
    const axes = source.gamepad!.axes ?? [];
    buttons[10] = Math.abs(axes[2] ?? 0) > 0.65;
    buttons[11] = (axes[3] ?? 0) < -0.7;
    buttons[12] = (axes[3] ?? 0) > 0.7;
    if (source !== this.source) {
      this.banking = false;
      this.stickArmed = false;
      this.source = source;
      this.throttleOrigin = undefined;
      this.previous = buttons;
      this.neutral = pose;
      this.level.copy(attitude);
    }
    const pressed = (i: number) => buttons[i] && !this.previous[i];
    const center =
      this.centerOnNextPose ||
      (dogfight ? buttons[3] && pressed(12) : pressed(free ? 12 : 1));
    // Require a return to centre before accepting a second flick or a new direction.
    const horizontal = axes[2] ?? 0,
      vertical = axes[3] ?? 0;
    const magnitude = Math.hypot(horizontal, vertical);
    let trick: Trick | undefined;
    if (magnitude < 0.32) {
      this.stickArmed = true;
      this.banking = false;
    } else if (dogfight && magnitude > 0.76) {
      if (this.stickArmed && !center && !buttons[3]) {
        trick =
          Math.abs(horizontal) > Math.abs(vertical)
            ? horizontal < 0
              ? "left"
              : "right"
            : vertical < 0
              ? "dash"
              : "loop";
      }
      if (trick === "left" || trick === "right") this.banking = true;
      this.stickArmed = false;
    }
    if (center || buttons[3]) this.banking = false;
    this.centerOnNextPose = false;
    if (center) {
      this.neutral = pose;
      this.level.copy(attitude);
    }
    const held = buttons[3] || (!dogfight && buttons[0]);
    if (!held || center) this.throttleOrigin = undefined;
    if (held) this.throttleOrigin ??= pose;
    const start = this.throttleOrigin ?? pose;
    const reach = (start.z - z) * Math.cos(yaw) + (start.x - x) * Math.sin(yaw);
    const result = {
      trick,
      bankAxis: this.banking
        ? Math.sign(horizontal) *
          Math.min(1, Math.max(0, (Math.abs(horizontal) - 0.32) / 0.6))
        : 0,
      boost: free && !!buttons[1],
      throttle:
        Math.sign(reach) *
        Math.min(1, Math.max(0, (Math.abs(reach) - 0.012) / 0.125)),
      tilt: wristTilt(attitude, this.level, yaw),
      stick: handInput(this.neutral!, pose, yaw),
      fire: dogfight ? !!buttons[0] : pressed(0),
      focus: pressed(10),
      load: pressed(11),
      pause: pressed(4),
      restart: pressed(5),
      debug: pressed(3),
    };
    this.previous = buttons;
    return result;
  }
}
