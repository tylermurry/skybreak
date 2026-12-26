import test from "node:test";
import assert from "node:assert/strict";
import { fly, freeFlight, cruise } from "../src/free.ts";
import { Quaternion, Euler } from "three";
import { Controller, wristTilt } from "../src/input.ts";

const steer = (
  f,
  x,
  y = 0,
  t = 0.5,
  power = 0,
  blocks = [],
  tilt = { x: 0, y: 0 },
) => fly(f, { x, y, absolute: true }, power, t, blocks, tilt);

test("full hand travel only slides, wrist tilt turns and leveling holds the new course", () => {
  for (const sign of [-1, 1]) {
    const f = freeFlight();
    steer(f, sign, 1);
    assert.ok(Math.abs(f.y - 22.2) < 0.001);
    assert.equal(f.bank, 0);
    assert.equal(f.lift, 0);
    assert.equal(f.yaw, 0);
    assert.ok(f.x * sign > 8);
    steer(f, sign, 1, 0.5, 0, [], { x: sign, y: 0 });
    assert.ok(f.yaw * sign > 0.6);
    const heading = f.yaw;
    steer(f, 0);
    assert.equal(f.yaw, heading);
    const x = f.x;
    steer(f, 0);
    assert.ok((f.x - x) * sign > 5);
  }
});

test("release restores cruise and altitude can exceed the skyline", () => {
  const f = freeFlight();
  steer(f, 0, 1, 1, 1);
  assert.ok(f.speed > 45);
  steer(f, 0, 1, 1, -1);
  assert.ok(f.speed < 6);
  steer(f, 0, 0, 5, 0, [], { x: 0, y: 1 });
  assert.ok(f.y > 120);
  assert.ok(Math.abs(f.speed - cruise) < 0.01);
});

test("impact stops flight, lateral dodge and overflight clear the same wall", () => {
  const wall = [{ x: 0, z: -23, w: 7, d: 2, bottom: 0, top: 21 }];
  for (const [x, y, hit] of [
    [0, 0, "Impact"],
    [0.9, 0, ""],
    [0, 1, ""],
  ]) {
    const f = freeFlight();
    steer(f, x, y, 1, 1, wall);
    assert.equal(f.hit, hit);
    if (hit) {
      const z = f.z;
      steer(f, 1);
      assert.equal(f.z, z);
    } else assert.ok(f.z < -25);
  }
});

test("thumb click and trigger measure reach from press in the anchored frame", () => {
  const buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
  const source = { gamepad: { buttons }, gripSpace: {} };
  const position = { x: 0, y: 0, z: 0 };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform: { position } }),
  };
  const c = new Controller();
  const read = () => c.read(frame, {}, Math.PI / 2);
  for (const i of [3, 0]) {
    buttons[i].pressed = true;
    assert.equal(read().throttle, 0);
    position.x -= 0.16;
    assert.equal(read().throttle, 1);
    position.x += 0.32;
    assert.equal(read().throttle, -1);
    buttons[i].pressed = false;
    assert.equal(read().throttle, 0);
  }
});

test("tilt alone climbs and dives without moving the aircraft in its window", () => {
  const f = freeFlight();
  for (const y of [1, -1]) {
    const old = f.y;
    steer(f, 0, 0, 0.5, 0, [], { x: 0, y });
    assert.ok((f.y - old) * y > 8);
    assert.equal(f.offsetY, 0);
    const h = f.y;
    steer(f, 0);
    assert.equal(f.y, h);
  }
});

test("wrist steering gives the same turn anywhere in the window", () => {
  for (const sign of [-1, 1]) {
    const headings = [-1, 0, 1].map((x) => {
      const f = freeFlight();
      steer(f, x, 0, 0.5, 0, [], { x: sign, y: 0 });
      assert.ok(f.yaw * sign > 0.6);
      return f.yaw;
    });
    assert.equal(new Set(headings).size, 1);
  }
});

test("wrist tilt ignores yaw and resolves roll and pitch from an angled grip", () => {
  const q = (pitch, yaw, roll) =>
    new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, "YXZ"));
  for (const yaw of [0, 1.5, -2]) {
    const stage = q(0, yaw, 0),
      neutral = stage.clone().multiply(q(-0.65, 0.3, 0.12));
    const read = (change) =>
      wristTilt(
        stage
          .clone()
          .multiply(change)
          .multiply(stage.clone().invert())
          .multiply(neutral),
        neutral,
        yaw,
      );
    assert.deepEqual(read(q(0.04, 0.3, 0.05)), { x: 0, y: 0 });
    for (const sign of [-1, 1])
      assert.deepEqual(read(q(0.6 * sign, 0, -0.6 * sign)), {
        x: sign,
        y: sign,
      });
  }
});
test("grip recenters tilt and translation together", () => {
  const buttons = [{ pressed: false }, { pressed: false }];
  const source = { gamepad: { buttons }, gripSpace: {} };
  const transform = {
    position: { x: 0, y: 0, z: 0 },
    orientation: new Quaternion(),
  };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform }),
  };
  const c = new Controller();
  c.read(frame, {});
  transform.position.x = 0.18;
  transform.orientation.setFromEuler(new Euler(0.7, 0, 0));
  const moved = c.read(frame, {});
  assert.equal(moved.tilt.y, 1);
  assert.equal(moved.stick.x, 1);
  buttons[1].pressed = true;
  const centered = c.read(frame, {});
  assert.equal(centered.tilt.y, 0);
  assert.equal(centered.stick.x, 0);
});

test("boost eases to triple throttle at different refresh rates and releases smoothly", () => {
  const level = { x: 0, y: 0 };
  for (const hz of [30, 60, 72, 90, 120])
    for (const throttle of [-1, 0, 1]) {
      const f = freeFlight();
      let previous = 1;
      for (let i = 1; i <= hz; i++) {
        fly(f, level, throttle, 1 / hz, [], level, true);
        const ratio = f.speed / f.baseSpeed;
        assert.ok(ratio >= previous - 1e-10 && ratio <= 3.000001);
        if (i / hz >= 0.28) assert.ok(Math.abs(ratio - 3) < 1e-8);
        previous = ratio;
      }
      fly(f, level, throttle, 0.01, [], level, false);
      assert.ok(f.speed / f.baseSpeed > 2.99);
      fly(f, level, throttle, 0.36, [], level, false);
      assert.equal(f.speed, f.baseSpeed);
    }
});
test("quick re-grip reverses easing without resetting or stacking", () => {
  const f = freeFlight(),
    level = { x: 0, y: 0 };
  const run = (seconds, boost) => fly(f, level, 0, seconds, [], level, boost);
  run(0.07, true);
  assert.ok(f.speed > 22 && f.speed < 33);
  run(0.07, true);
  assert.ok(Math.abs(f.speed - 44) < 0.001);
  run(0.04, false);
  const before = f.speed;
  run(0.001, true);
  assert.ok(f.speed > before && f.speed - before < 0.3);
  run(0.28, true);
  assert.equal(f.speed, 66);
});
test("free flight grip boosts continuously without shifting the neutral pose", () => {
  const buttons = Array.from({ length: 6 }, () => ({ pressed: false })),
    axes = [0, 0, 0, 0];
  const source = { gamepad: { buttons, axes }, gripSpace: {} };
  const transform = {
    position: { x: 0, y: 0, z: 0 },
    orientation: new Quaternion(),
  };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform }),
  };
  const c = new Controller();
  const read = () => c.read(frame, {}, 0, true);
  read();
  transform.position.x = 0.18;
  transform.orientation.setFromEuler(new Euler(0.6, 0, 0));
  buttons[1].pressed = true;
  for (let i = 0; i < 3; i++) {
    const result = read();
    assert.equal(result.boost, true);
    assert.equal(result.stick.x, 1);
    assert.equal(result.tilt.y, 1);
  }
  buttons[1].pressed = false;
  assert.equal(read().boost, false);
  axes[3] = 1;
  const centered = read();
  assert.equal(centered.stick.x, 0);
  assert.equal(centered.tilt.y, 0);
});

test("boosted jet cannot skip thin walls", () => {
  const f = freeFlight(),
    level = { x: 0, y: 0 };
  f.baseSpeed = 46;
  f.boostPhase = 1;
  fly(
    f,
    level,
    1,
    0.1,
    [{ x: 0, z: -10, w: 8, d: 0.1, bottom: 0, top: 20 }],
    level,
    true,
  );
  assert.equal(f.hit, "Impact");
  assert.equal(f.boosting, false);
  assert.equal(f.glow, 0);
});

test("each Quest fly-in transfers control level at the current grip without replaying A", () => {
  const buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
  const source = { gamepad: { buttons }, gripSpace: {} };
  const transform = {
    position: { x: 0, y: 0, z: 0 },
    orientation: new Quaternion(),
  };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform }),
  };
  const c = new Controller();
  const read = () => c.read(frame, {}, 0, true, true);
  read();
  for (const sign of [1, -1]) {
    buttons[3].pressed = buttons[4].pressed = true;
    assert.equal(read().pause, true);
    transform.position = { x: sign * 0.27, y: sign * 0.2, z: -sign * 0.23 };
    transform.orientation.setFromEuler(
      new Euler(0.45 * sign, 0.25, -0.58 * sign),
    );
    const during = read();
    assert.equal(during.stick.x, sign);
    assert.ok(Math.abs(during.tilt.x) > 0.5);
    assert.equal(Math.abs(during.throttle), 1);
    c.beginFlight();
    const f = freeFlight();
    f.ready = true;
    for (let i = 0; i < 18; i++) {
      const input = read();
      assert.equal(input.pause, false);
      fly(f, input.stick, input.throttle, 1 / 72, [], input.tilt, input.boost);
    }
    assert.equal(f.x, 0);
    assert.equal(f.y, 18);
    assert.equal(f.yaw, 0);
    assert.equal(f.bank, 0);
    assert.equal(f.lift, 0);
    assert.equal(f.speed, cruise);
    assert.ok(Math.abs(f.z + 5 + cruise * 0.25) < 1e-8);
    buttons[3].pressed = buttons[4].pressed = false;
    transform.position.x += 0.09;
    transform.orientation.premultiply(
      new Quaternion().setFromEuler(new Euler(0, 0, -0.3)),
    );
    const steering = read();
    assert.ok(Math.abs(steering.stick.x - 0.5) < 1e-8);
    assert.ok(steering.tilt.x > 0.4);
  }
});
