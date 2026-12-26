import { test } from "node:test";
import assert from "node:assert/strict";
import { Object3D, Vector3, Quaternion } from "three";
import { MissileCamera } from "../src/missile-camera.ts";
const forward = new Vector3(0, 0, -1);
test("guided impact stays framed, reaches full speed before the return and releases controls", () => {
  for (const hz of [30, 60, 72, 90]) {
    const shot = new MissileCamera();
    const frame = () => ({
      position: new Vector3(),
      rotation: new Quaternion(),
    });
    shot.start(0, 1);
    for (let i = 0; i < hz; i++) shot.advance(1 / hz);
    shot.follow(new Vector3(0, 0, -85), forward, 5, 1 / hz);
    const before = frame(),
      after = frame();
    shot.frame(before, new Object3D());
    shot.finish(new Vector3(0, 0, -90));
    shot.frame(after, new Object3D());
    assert.ok(before.position.distanceTo(after.position) < 1e-6);
    assert.ok(shot.scale < 0.25);
    shot.advance(0);
    assert.equal(shot.phase, "impact");
    shot.advance(0.85);
    assert.equal(shot.scale, 1);
    assert.equal(shot.phase, "impact");
    shot.advance(0.16);
    assert.equal(shot.phase, "return");
    shot.advance(0.19);
    assert.equal(shot.dip, 1);
    shot.advance(0.62);
    assert.equal(shot.active, false);
    assert.equal(shot.dip, 0);
  }
});
test("miss, timeout and restart release slow motion without the impact hold", () => {
  const shot = new MissileCamera();
  shot.start(1, 0);
  shot.finish();
  assert.equal(shot.phase, "return");
  assert.equal(shot.scale, 1);
  shot.start(0, 1);
  shot.advance(3.4);
  assert.equal(shot.phase, "return");
  shot.reset();
  assert.equal(shot.active, false);
  assert.equal(shot.scale, 1);
});
