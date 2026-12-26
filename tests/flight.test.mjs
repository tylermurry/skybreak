import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3, Euler } from "three";
import { sample, length, advance, fresh, course } from "../src/flight.ts";
const near = (a, b, e = 1e-7) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
test("route is continuous through bends, climbs and loop seam", () => {
  let prev = sample(0);
  for (let i = 1; i <= 2000; i++) {
    const p = sample((i * length) / 2000);
    near(p.position.distanceTo(prev.position), length / 2000, 0.002);
    assert.ok(p.rotation.angleTo(prev.rotation) < 0.04);
    near(
      new Vector3(0, 0, -1).applyQuaternion(p.rotation).distanceTo(p.forward),
      0,
    );
    const local = new Vector3(4, -2, 0);
    near(
      local
        .clone()
        .applyQuaternion(p.rotation)
        .add(p.position)
        .sub(p.position)
        .applyQuaternion(p.rotation.clone().invert())
        .distanceTo(local),
      0,
    );
    prev = p;
  }
  near(prev.position.distanceTo(sample(0).position), 0);
});
test("diagonal speed and response independent of refresh rate", () => {
  for (const hz of [30, 60, 72, 90, 120]) {
    const s = fresh();
    for (let i = 0; i < hz; i++) advance(s, { x: 1, y: 1 }, 0.2 / hz);
    near(s.x, s.y);
    near(
      Math.hypot(s.x, s.y),
      24 * (0.2 - 0.032 * (1 - Math.exp(-0.2 / 0.032))),
    );
    near(s.distance, course.speed * 0.2);
  }
});
test("neutral coasts to rest away from center, bounds stop outward motion", () => {
  const s = fresh();
  advance(s, { x: 1, y: 0 }, 0.25);
  advance(s, { x: 0, y: 0 }, 3);
  near(s.x, 6 - 0.016 * 24 * (1 - Math.exp(-0.25 / 0.032)));
  for (const dir of [-1, 1]) {
    advance(s, { x: dir, y: dir }, 5);
    near(s.x, dir * course.halfWidth);
    near(s.y, dir * course.halfHeight);
    near(s.vx, 0);
    near(s.vy, 0);
  }
});
import { Controller, keys, keyboard, handInput } from "../src/input.ts";
import { zone, battle, updateBattle } from "../src/combat.ts";
test("controller position maps directly to all nine zones, independent of heading and reach", () => {
  for (const yaw of [0, 0.8, -1.5, Math.PI]) {
    const center = new Vector3(0.3, 1.2, -0.5);
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const hand = new Vector3(x * 0.12, y * 0.08, -0.15)
          .applyAxisAngle(new Vector3(0, 1, 0), yaw)
          .add(center);
        const input = handInput(center, hand, yaw);
        const s = battle();
        updateBattle(s, input, 1 / 120);
        assert.equal(zone(s.player), 4 + x + y * 3);
        const start = s.player.x;
        updateBattle(s, input, 0.4);
        near(start, s.player.x);
        updateBattle(s, handInput(center, center, yaw), 1 / 120);
        near(s.player.x, 0);
        near(s.player.y, 0);
      }
  }
});
test("full hand reach clamps to the corner with no diagonal slowdown", () => {
  const p = fresh();
  advance(p, handInput(new Vector3(), new Vector3(0.3, 0.4, 0), 0), 1 / 72);
  near(p.x, 8);
  near(p.y, 4.5);
});
test("keyboard supports mixed diagonals and opposing keys", () => {
  keys.add("KeyA");
  keys.add("ArrowUp");
  assert.deepEqual(keyboard(), { x: -1, y: 1 });
  keys.add("ArrowRight");
  near(keyboard().x, 0);
  keys.clear();
  assert.deepEqual(keyboard(), { x: 0, y: 0 });
});
test("controller calibration, button edges, loss and reacquisition", () => {
  const c = new Controller(),
    buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
  const source = { gamepad: { buttons }, gripSpace: {}, handedness: "right" };
  const orientation = new Quaternion(),
    position = new Vector3();
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform: { orientation, position } }),
  };
  const read = () => c.read(frame, {});
  near(read().stick.x, 0);
  orientation.setFromEuler(new Euler(0, 0, -0.5));
  near(read().stick.x, 0);
  position.x = 0.18;
  near(read().stick.x, 1);
  buttons[1].pressed = true;
  near(read().stick.x, 0);
  for (const [index, key] of [
    [0, "fire"],
    [3, "debug"],
    [4, "pause"],
    [5, "restart"],
  ]) {
    buttons[index].pressed = true;
    assert.equal(read()[key], true);
    assert.equal(read()[key], false);
  }
  frame.session.inputSources = [];
  assert.equal(read(), undefined);
  frame.session.inputSources = [source];
  orientation.identity();
  near(read().stick.x, 0);
});
test("full input crosses one column in 260ms and brakes within 40cm", () => {
  const s = fresh();
  advance(s, { x: 1, y: 0 }, 0.26);
  assert.ok(s.x > (2 * course.halfWidth) / 3);
  const start = s.x;
  advance(s, { x: 0, y: 1 }, 0.1);
  assert.ok(s.x - start < 0.4 && s.vx < 0.06);
});
