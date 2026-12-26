import { test } from "node:test";
import assert from "node:assert/strict";
import { Controller } from "../src/input.ts";
import { freeFlight, fly, cruise } from "../src/free.ts";
import { startTrick } from "../src/tricks.ts";

const zero = { x: 0, y: 0 };
const pilot = () => ({ ...freeFlight(), ready: true });
const step = (f, t, blocks = []) => fly(f, zero, 0, t, blocks, zero);
test("dogfight stick picks one dominant direction per flick and reserves click-down for center", () => {
  const buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
  const axes = [0, 0, 0, 0];
  const source = { gripSpace: {}, gamepad: { axes, buttons } };
  const position = { x: 0, y: 0, z: 0 };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform: { position } }),
  };
  const c = new Controller();
  function read(x = 0, y = 0) {
    axes[2] = x;
    axes[3] = y;
    return c.read(frame, {}, 0, true, true);
  }
  read();
  position.x = 0.09;
  for (const [x, y, name] of [
    [1, 0.3, "right"],
    [-0.85, 0.47, "left"],
    [0.2, 1, "loop"],
    [0, -1, "dash"],
  ]) {
    read();
    const input = read(x, y);
    assert.equal(input.trick, name);
    assert.equal(input.stick.x, 0.5);
    const held = read(x, y);
    assert.equal(held.trick, undefined);
    if (name === "left" || name === "right")
      assert.ok(held.bankAxis * Math.sign(x) > 0.8);
    else assert.equal(held.bankAxis, 0);
    assert.equal(read(0.6, 0).trick, undefined);
    assert.equal(read(-x, -y).trick, undefined);
  }
  read();
  buttons[3].pressed = true;
  const center = read(0, 1);
  assert.equal(center.trick, undefined);
  assert.equal(center.stick.x, 0);
});
test("held banks pass 90 degrees at steady speed, then roll out and hold course", () => {
  for (const hz of [30, 60, 72, 90, 120])
    for (const side of [-1, 1]) {
      const f = pilot();
      assert.ok(startTrick(f, side < 0 ? "left" : "right"));
      assert.ok(!startTrick(f, "loop"));
      for (let i = 0; i < hz; i++) {
        const before = f.yaw;
        fly(f, zero, 0, 1 / hz, [], zero, false, side);
        const rate = (f.yaw - before) * side * hz;
        assert.ok(rate > 0 && rate < 3.01);
        if (i > hz * 0.2) assert.ok(Math.abs(rate - 3) < 1e-7);
        if (i === Math.ceil(0.2 * hz)) assert.ok(f.x * side > 1.6);
      }
      assert.ok(f.yaw * side > 2.7 && f.yaw * side < 2.8);
      assert.ok(-side * f.roll > 1.2 && -side * f.roll < 1.3);
      const atRelease = f.yaw;
      step(f, 0.05);
      assert.ok(-side * f.roll > 0 && -side * f.roll < 1.2);
      step(f, 0.15);
      assert.ok(Math.abs(f.yaw - atRelease) < 0.24);
      assert.equal(f.trick, undefined);
      assert.ok(!f.roll && !f.arcX);
      const heading = f.yaw;
      step(f, 0.3);
      assert.equal(f.yaw, heading);
    }
});
test("a bank can reverse smoothly, climb and collide sideways", () => {
  const f = pilot();
  startTrick(f, "right");
  fly(f, zero, 0, 0.3, [], { x: 0, y: 1 }, false, 1);
  assert.ok(f.y > 18);
  fly(f, zero, 0, 0.17, [], zero, false, -1);
  assert.ok(Math.abs(f.roll) < 0.01);
  fly(f, zero, 0, 0.2, [], zero, false, -1);
  assert.ok(f.roll > 1);
  const blocked = pilot();
  startTrick(blocked, "right");
  fly(
    blocked,
    zero,
    0,
    0.4,
    [{ x: 4, z: -9, w: 0.05, d: 6, bottom: 0, top: 35 }],
    zero,
    false,
    1,
  );
  assert.equal(blocked.hit, "Impact");
});
test("loop climbs, inverts, returns to entry height and course, and can hit an overhead obstacle", () => {
  const f = pilot();
  startTrick(f, "loop");
  step(f, 0.775);
  assert.ok(f.y > 35);
  assert.ok(Math.abs(f.pitch - Math.PI) < 1e-7);
  step(f, 0.775);
  assert.ok(Math.abs(f.y - 18) < 1e-7);
  assert.ok(Math.abs(f.z + 5) < 1e-7);
  assert.equal(f.yaw, 0);
  step(f, 0.05);
  assert.equal(f.pitch, 0);
  assert.equal(f.arcY, 0);
  assert.equal(f.arcZ, 0);
  const blocked = pilot();
  startTrick(blocked, "loop");
  step(blocked, 1, [{ x: 0, z: -5, bottom: 33, top: 40, w: 8, d: 4 }]);
  assert.equal(blocked.hit, "Impact");
});
test("rolling dash surges forward, respects thin walls and returns to cruise", () => {
  const f = pilot();
  startTrick(f, "dash");
  step(f, 0.34);
  assert.ok(f.speed > 80);
  assert.ok(Math.abs(f.roll + Math.PI) < 1e-7);
  step(f, 0.4);
  assert.equal(f.speed, cruise);
  assert.equal(f.yaw, 0);
  assert.equal(f.roll, 0);
  assert.ok(f.z < -40);
  const blocked = pilot();
  startTrick(blocked, "dash");
  step(blocked, 0.68, [{ x: 0, z: -25, w: 3, d: 0.01, bottom: 0, top: 40 }]);
  assert.equal(blocked.hit, "Impact");
});
