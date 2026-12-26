import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { sightline } from "../src/sightline.ts";
import { launchPose, launchDuration } from "../src/takeoff.ts";
import { cruise, freeFlight, fly } from "../src/free.ts";
import { collision } from "../src/impacts.ts";

test("launch carries cruise velocity, attitude and engine speed through the last partial frame", () => {
  for (const xr of [false, true]) {
    const pose = launchPose(launchDuration, xr);
    for (const k of [
      "pitch",
      "roll",
      "xOffset",
      "yOffset",
      "zOffset",
      "thrust",
      "glow",
    ])
      assert.ok(Math.abs(pose[k]) < 1e-6);
    assert.equal(pose.engine, cruise);
    assert.equal(pose.y, 18);
    assert.ok(Math.abs(pose.z - 16) < 1e-8);
    for (const hz of [30, 60, 72, 90]) {
      const dt = 1 / hz;
      const end = Math.ceil(launchDuration * hz) / hz;
      const final = launchPose(end, xr);
      const f = Object.assign(freeFlight(), {
        ready: true,
        y: final.y,
        z: final.z,
      });
      const neutral = { x: 0, y: 0 };
      fly(f, neutral, 0, dt, [], neutral);
      assert.ok(
        Math.abs(f.z - (16 - cruise * (end + dt - launchDuration))) < 1e-6,
      );
      for (let t = 1.15; t < end; t += dt) {
        const prev = launchPose(t - dt, xr),
          next = launchPose(t, xr);
        const speed = (prev.z + prev.zOffset - next.z - next.zOffset) / dt;
        assert.ok(speed > 12);
        if (t > 3) assert.ok(Math.abs(speed - cruise) < 1e-6);
      }
    }
  }
});

test("occluder fades across a corner for both eyes without disabling weapon collisions", () => {
  const wall = { x: 0, z: -12, w: 10, d: 10, bottom: 0, top: 26 };
  const view = sightline([wall, { ...wall, z: -45 }]);
  const jet = new T.Object3D();
  const eyes = [new T.Camera(), new T.Camera()];
  function opacity(x) {
    jet.position.set(x, 10, -25);
    eyes.forEach((eye, i) => {
      eye.position.set(x + (i ? 0.6 : -0.6), 10, 0);
      eye.updateMatrixWorld();
    });
    view.track(eyes, new T.Matrix4(), jet);
    assert.ok(view.blockers.filter((v) => v.w > 0).length <= 1);
    return view.blockers[0].w;
  }
  assert.equal(opacity(0), 1);
  assert.equal(view.origin.x, 0);
  assert.equal(
    collision([wall])(new T.Vector3(0, 10, 0), new T.Vector3(0, 0, -1), 25)
      .point.z,
    -7,
  );
  assert.ok(opacity(7) > 0 && opacity(7) < 1);
  assert.equal(opacity(10), 0);
  assert.equal(opacity(0), 1);
  jet.visible = false;
  assert.equal(opacity(0), 0);
});

test("title mix stays subdued through jet entry and opens once after the tail passes", () => {
  for (const xr of [false, true]) {
    for (const hz of [30, 60, 72, 90]) {
      let released = false;
      for (let frame = 0; frame <= Math.ceil(hz * launchDuration); frame++) {
        const t = frame / hz;
        const { clearedLogo } = launchPose(t, xr);
        if (!released && clearedLogo) assert.ok(t >= 1.5 && t < 1.57);
        if (released) assert.ok(clearedLogo);
        released = clearedLogo;
      }
      assert.ok(released);
    }
  }
});

test("city stays blurred through the logo, then resolves once before free flight", () => {
  for (const xr of [false, true]) {
    let previous = 1;
    for (let i = 0; i <= 300; i++) {
      const pose = launchPose(i / 90, xr);
      if (!pose.clearedLogo) assert.equal(pose.backgroundBlur, 1);
      if (i >= 180) assert.equal(pose.backgroundBlur, 0);
      assert.ok(
        previous >= pose.backgroundBlur && previous - pose.backgroundBlur < 0.1,
      );
      previous = pose.backgroundBlur;
    }
  }
});

import { titleBlurLod } from "../src/optics.ts";
test("Quest opening blur stays light at high eye resolutions, desktop keeps its original curve", () => {
  for (const h of [900, 1440, 1920, 2160]) {
    assert.equal(titleBlurLod(h, true), 2.5);
    assert.equal(titleBlurLod(h, false), Math.log2(h / 90));
  }
});
