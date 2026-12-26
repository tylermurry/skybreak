import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 as V } from "three";
import { collision } from "../src/impacts.ts";
import { Controller } from "../src/input.ts";
const box = { x: 0, z: -20, w: 8, d: 8, bottom: 1, top: 15 };
test("shots stop at the nearest wall even at high speed", () => {
  const cast = collision([{ ...box, z: -50 }, box]);
  const p = new V(0, 12, 0),
    dir = new V(0, 0, -1);
  assert.equal(cast(p, dir, 15), undefined);
  const hit = cast(p, dir, 200);
  assert.equal(hit.kind, "glass");
  assert.equal(hit.point.z, -16);
  assert.equal(hit.normal.z, 1);
  assert.equal(cast(new V(0, 10, -5), new V(0, -1, 0), 15).kind, "water");
  assert.equal(cast(new V(0, 10, -135), new V(0, -1, 0), 15).kind, "road");
});
test("round towers have curved hit normals and bridges allow underflight", () => {
  const cast = collision([{ ...box, round: true }]);
  const hit = cast(new V(3, 8, 0), new V(0, 0, -1), 40);
  assert.ok(hit.normal.x > 0.7 && hit.point.z < -17);
  const bridge = collision([{ ...box, z: -63, bottom: 6, top: 7 }]);
  assert.equal(bridge(new V(0, 5, 0), new V(0, 0, -1), 100), undefined);
  assert.equal(bridge(new V(0, 6.4, 0), new V(0, 0, -1), 100).kind, "metal");
});
test("Afterburn holds the cannon independently of grip and thumb throttle", () => {
  const c = new Controller(),
    buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
  let z = 0;
  const source = { gripSpace: {}, gamepad: { buttons }, handedness: "right" };
  const frame = {
    session: { inputSources: [source] },
    getPose: () => ({ transform: { position: { x: 0, y: 0, z } } }),
  };
  const read = () => c.read(frame, {}, 0, true, true);
  read();
  buttons[0].pressed = true;
  buttons[1].pressed = true;
  read();
  z = -0.2;
  assert.equal(read().fire, true);
  assert.equal(read().throttle, 0);
  assert.equal(read().boost, true);
  buttons[3].pressed = true;
  read();
  z = -0.42;
  assert.equal(read().throttle, 1);
  buttons[5].pressed = true;
  assert.equal(read().restart, true);
  assert.equal(read().restart, false);
});

import { fireballs } from "../src/fireball.ts";
import { unwrap } from "../src/livery.ts";
import { Scene, BufferGeometry, Float32BufferAttribute } from "three";

test("fire volumes expand, rise, recycle and clear when the round resets", () => {
  const world = new Scene(),
    fx = fireballs(world);
  const p = new V(0, 10, 0);
  fx.ignite(p, new V(0, 1, 0));
  fx.tick(0.1);
  const cloud = world.children.find((o) => o.visible);
  const start = cloud.scale.x;
  fx.tick(0.7);
  assert.ok(cloud.scale.x > start && cloud.position.y > 10);
  assert.equal(p.y, 10);
  fx.tick(5);
  assert.ok(world.children.every((o) => !o.visible));
  for (let i = 0; i < 6; i++) fx.ignite(p, new V(0, 0, 1));
  assert.equal(world.children.length, 3);
  fx.reset();
  assert.ok(world.children.every((o) => !o.visible));
});

test("tail lettering uses separate port and starboard texture islands", () => {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([0, 1, 2, 0, 1, 2], 3));
  g.setAttribute("normal", new Float32BufferAttribute([-1, 0, 0, 1, 0, 0], 3));
  unwrap(g, "fin");
  const uv = g.attributes.uv;
  assert.equal(uv.getX(0), uv.getX(1));
  assert.ok(uv.getY(0) - uv.getY(1) > 0.7);
});

import { rivalPose, routes } from "../src/rival.ts";
import { freeFlight, fly } from "../src/free.ts";
import { seekExhaust, missileMode } from "../src/targeting.ts";

test("planned routes loop smoothly with bounded speed and bank", () => {
  for (const route of routes) {
    const length = route.getLength();
    let previous = rivalPose(0, route);
    assert.ok(
      previous.position.distanceTo(rivalPose(length, route).position) < 1e-6,
    );
    for (let s = 0.5; s < length; s += 0.5) {
      const pose = rivalPose(s, route);
      assert.ok(pose.speed >= 29 && pose.speed <= 46);
      assert.ok(pose.position.distanceTo(previous.position) < 0.51);
      assert.ok(Math.abs(pose.bank - previous.bank) < 0.15);
      previous = pose;
    }
  }
});
test("B fires straight without lock and selects guidance only on full lock", () => {
  assert.equal(missileMode(true, true, 0), "direct");
  assert.equal(missileMode(true, true, 0.99), "direct");
  assert.equal(missileMode(true, true, 1), "guided");
  assert.equal(missileMode(true, false, 1), null);
  assert.equal(missileMode(false, true, 1), null);
});
test("heat seeker follows exhaust through a crossing turn after launch", () => {
  const rocket = new V(),
    dir = new V(0, 0, -1),
    exhaust = new V(0, 0, -80),
    v = new V(0, 0, -38);
  for (let frame = 0; frame < 90; frame++) {
    if (frame === 15) v.set(35, 5, -10);
    exhaust.addScaledVector(v, 1 / 90);
    seekExhaust(dir, rocket, exhaust, v, 148, 1 / 90);
    rocket.addScaledVector(dir, 148 / 90);
    if (rocket.distanceTo(exhaust) < 3) return;
  }
  assert.fail("missed crossing fighter");
});
test("a boosted wing impact retains the struck surface and stops at first contact", () => {
  const f = freeFlight(),
    zero = { x: 0, y: 0 },
    wall = { ...box, top: 55 };
  fly(f, zero, 1, 1, [wall], zero, true);
  assert.equal(f.hit, "Impact");
  assert.equal(f.obstacle, wall);
  const at = f.z;
  fly(f, zero, 1, 1, [wall], zero, true);
  assert.equal(f.z, at);
  const outside = freeFlight();
  outside.ready = true;
  outside.z = -424;
  fly(outside, zero, 0, 0.1, [], zero);
  assert.equal(outside.hit, "Beyond Amber Bay");
  assert.equal(outside.obstacle, undefined);
});

import { flightFrame, cannonAssist } from "../src/targeting.ts";
import { spanX, spanY } from "../src/free.ts";
import { PerspectiveCamera, Quaternion } from "three";
test("lock projects through the fighter for both eyes during bank and lateral movement", () => {
  const f = {
    ...freeFlight(),
    x: 62,
    y: 15,
    z: -110,
    offsetX: 0.8,
    offsetY: -0.5,
    yaw: 1.27,
  };
  const up = new V(0, 1, 0),
    rotation = new Quaternion().setFromAxisAngle(up, -f.yaw);
  const origin = new V(f.x, f.y, f.z).sub(
    new V(f.offsetX * spanX, f.offsetY * spanY, 0).applyQuaternion(rotation),
  );
  const fighter = new V(131, 22, -136);
  for (const x of [-0.58, 0.58, 3]) {
    const camera = new PerspectiveCamera(75, 1, 0.1, 800);
    camera.position.set(x, 13, 24);
    camera.rotation.x = -0.32;
    camera.updateMatrixWorld();
    const expected = fighter
      .clone()
      .sub(origin)
      .applyQuaternion(rotation.clone().invert())
      .project(camera);
    assert.ok(
      expected.distanceTo(flightFrame(fighter, f).project(camera)) < 1e-10,
    );
  }
});
import { missileLock, cannonSight } from "../src/targeting.ts";
import { recoil } from "../src/recoil.ts";

test("sight tracks target depth while still following player pitch and displacement", () => {
  const f = { ...freeFlight(), offsetX: 0.35, offsetY: -0.5, lift: 0.4 };
  for (const depth of [32, 60, 115, 185]) {
    const mark = cannonSight(new V(12, 4, -depth), f, true);
    assert.equal(mark.z, -depth);
    assert.equal(mark.x, spanX * f.offsetX);
    assert.ok(
      Math.abs(mark.y - (spanY * f.offsetY + 0.45 * f.lift * depth)) < 1e-6,
    );
  }
  assert.equal(cannonSight(new V(0, 0, 5), f, true).z, -100);
  assert.equal(cannonSight(new V(0, 0, -32), f, false).z, -100);
});
test("arcade correction catches close misses but still requires tracking", () => {
  const miss = (degrees, range) => {
    const theta = (degrees * Math.PI) / 180;
    const ideal = new V(Math.sin(theta), 0, -Math.cos(theta));
    const corrected = new V(0, 0, -1)
      .lerp(ideal, cannonAssist(Math.cos(theta), range))
      .normalize();
    return range * Math.sin(ideal.angleTo(corrected));
  };
  assert.ok(miss(4, 90) < 2.25);
  assert.ok(miss(6, 90) > 2.25);
  assert.ok(miss(3, 90) > 0.5);
  assert.equal(cannonAssist(Math.cos((10 * Math.PI) / 180), 70), 0);
  assert.equal(cannonAssist(1, 160), 0);
});
test("missile lock retains its own envelope", () => {
  const cos = (degrees) => Math.cos((degrees * Math.PI) / 180);
  assert.equal(missileLock(0, cos(15), 150, 0.35), 1);
  assert.equal(missileLock(0.8, cos(8), 90, 0.25), 1);
  assert.equal(missileLock(0.8, cos(17), 90, 0.25), 0);
  assert.equal(missileLock(0.8, 1, 156, 0.25), 0);
});
test("both planned routes pass through downtown", () => {
  assert.ok(routes[0].getPoints(300).some((p) => p.z < -300 && p.x > 115));
  assert.ok(routes[1].getPoints(300).some((p) => p.z < -200 && p.x < -44));
});
test("held cannon sustains full haptics, stops on release, and yields to crashes", () => {
  const events = [],
    pad = {
      hapticActuators: [{ pulse: async (...args) => events.push(args) }],
    };
  const gun = recoil();
  for (let i = 0; i < 72; i++) {
    gun.update(pad, true, 1 / 72);
    gun.pulse(0.29, 29);
  }
  assert.ok(
    events.length >= 17 && events.every(([v, d]) => v === 1 && d === 84),
  );
  gun.update(pad, false, 1 / 72);
  assert.deepEqual(events.at(-1), [0, 1]);
  gun.update(pad, true, 1 / 72);
  gun.pulse(0.98, 176);
  gun.update(pad, false, 1 / 72);
  assert.deepEqual(events.at(-1), [0.98, 176]);
});

test("missile launch takes priority over cannon and impact pulses", () => {
  const pulses = [];
  const pad = {
    hapticActuators: [{ pulse: async (...args) => pulses.push(args) }],
  };
  const h = recoil();
  h.update(pad, true, 0.01);
  h.pulse(1, 255);
  for (let i = 0; i < 18; i++) {
    h.update(pad, true, 1 / 72);
    h.pulse(0.29, 29);
  }
  assert.deepEqual(pulses, [
    [1, 84],
    [1, 255],
  ]);
  h.update(pad, true, 1 / 72);
  assert.deepEqual(pulses.at(-1), [1, 84]);
});
