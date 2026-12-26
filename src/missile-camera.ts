import { MathUtils as M, Vector3, Quaternion, Object3D } from "three";

const up = new Vector3(0, 1, 0);
// The clock is in real seconds. The missile and other pilots use scaled seconds.
export class MissileCamera {
  phase: "idle" | "chase" | "impact" | "return" = "idle";
  private age = 0;
  private blend = 0;
  private side = 1;
  private rotation = new Quaternion();
  private point = new Vector3();
  private offset = new Vector3();
  private endOffset = new Vector3();
  private target = new Quaternion();
  readonly focus = new Object3D();
  get active() {
    return this.phase !== "idle";
  }
  get scale() {
    if (this.phase === "chase")
      return 0.17 + 0.22 * M.smoothstep(this.age, 1.35, 2.5);
    if (this.phase === "impact")
      return 0.17 + 0.83 * M.smoothstep(this.age, 0.32, 0.82);
    return 1;
  }
  // Match cut under a brief dip to charcoal instead of flying backwards across downtown.
  get dip() {
    return this.phase === "return"
      ? M.smoothstep(this.age, 0, 0.17) *
          (1 - M.smoothstep(this.age, 0.22, 0.44))
      : 0;
  }
  reset() {
    this.phase = "idle";
    this.age = this.blend = 0;
  }
  start(yaw: number, side: number) {
    this.reset();
    this.phase = "chase";
    this.side = side ? 1 : -1;
    this.rotation.setFromAxisAngle(up, -yaw);
  }
  advance(real: number) {
    if (!this.active || !real) return;
    this.age += real;
    if (this.phase === "chase") {
      this.blend = M.smoothstep(this.age, 0, 0.36);
      if (this.age > 3.25) this.finish();
    } else if (this.phase === "impact") {
      this.blend = Math.min(1, this.blend + real * 3);
      this.offset.lerpVectors(
        this.endOffset,
        new Vector3(0, 4, 0),
        M.smoothstep(this.age, 0, 0.84),
      );
      if (this.age >= 0.99) this.finish();
    } else if (this.age >= 0.78) this.reset();
  }
  follow(p: Vector3, dir: Vector3, distance: number, real: number, xr = false) {
    if (this.phase !== "chase") return;
    this.point.copy(p);
    const close = M.smoothstep(distance, 5, 36);
    const arc = this.side * (xr ? 0.13 : 0.56) * (1 - close);
    this.target.setFromAxisAngle(up, -Math.atan2(dir.x, -dir.z) + arc);
    this.rotation.rotateTowards(this.target, real * 1.55);
    // Shoulder view of the fins, then give the blast room to expand.
    this.offset.set(
      -this.side * (0.68 + 0.97 * close),
      7.1 + (xr ? 0 : 2.15) * close,
      10 + (xr ? 1 : 7) * close,
    );
  }
  finish(hit?: Vector3) {
    if (this.phase !== "chase" && this.phase !== "impact") return;
    if (hit) {
      this.endOffset
        .subVectors(hit, this.point)
        .applyQuaternion(this.rotation.clone().invert())
        .add(this.offset);
      this.point.copy(hit);
      this.offset.copy(this.endOffset);
    }
    this.phase = hit ? "impact" : "return";
    this.age = 0;
  }
  frame(here: { position: Vector3; rotation: Quaternion }, jet: Object3D) {
    if (!this.active) return;
    const home = this.phase === "return" && this.age >= 0.195;
    const player = jet.position
      .clone()
      .applyQuaternion(here.rotation)
      .add(here.position);
    const heading = here.rotation.clone();
    if (home) {
      const pull = 1 - M.smootherstep(this.age, 0.195, 0.78);
      here.position.add(
        new Vector3(0, 5, -7).applyQuaternion(heading).multiplyScalar(pull),
      );
    } else {
      const origin = this.point
        .clone()
        .sub(this.offset.clone().applyQuaternion(this.rotation));
      here.position.lerp(origin, this.blend);
      here.rotation.slerp(this.rotation, this.blend);
    }
    const inverse = here.rotation.clone().invert();
    jet.position.subVectors(player, here.position).applyQuaternion(inverse);
    jet.quaternion.premultiply(inverse.clone().multiply(heading));
    this.focus.position
      .subVectors(this.point, here.position)
      .applyQuaternion(inverse);
    jet.visible = home || (jet.position.z < 17 && this.blend < 1);
  }
}
