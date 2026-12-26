import test from "node:test";
import assert from "node:assert/strict";
import { bridgeBounds, bridgeZ, grade, lanePose } from "../src/crossing.ts";
import { harborLanes } from "../src/launches.ts";
import { fly, freeFlight } from "../src/free.ts";

test("opening flight clears the bridge above and below, but the deck and piers block flight", () => {
  const neutral = { x: 0, y: 0 };
  for (const [x, y, expected] of [
    [0, 18, ""],
    [0, 3.8, ""],
    [0, 6.5, "Impact"],
    [-31, 3.8, "Impact"],
  ]) {
    const f = Object.assign(freeFlight(), { x, y, ready: true });
    fly(f, neutral, 0, 3.3, bridgeBounds(), neutral);
    assert.equal(f.hit, expected);
    if (!expected) assert.ok(f.z < bridgeZ - 8);
  }
});

test("bridge traffic stays on grade and maintains separation across lane wraps", () => {
  assert.equal(grade(0), 7.13);
  for (const end of [-112, 144]) assert.ok(Math.abs(grade(end) - 0.89) < 0.001);
  for (let t = 0; t < 65; t += 0.25) {
    const cars = Array.from({ length: 14 }, (_, i) => lanePose(i, t));
    cars.forEach((car, i) => {
      assert.ok(Math.abs(car.y - grade(car.x)) < 0.02);
      for (const other of cars.slice(i + 1))
        if (other.sign === car.sign) assert.ok(Math.abs(other.x - car.x) > 5);
    });
  }
});

test("launch routes loop clear of the seawall and bridge supports", () => {
  const supports = bridgeBounds().filter((b) => b.bottom === 0);
  for (const lane of harborLanes()) {
    assert.ok(lane.getPointAt(0).distanceTo(lane.getPointAt(1)) < 1e-5);
    for (const p of lane.getSpacedPoints(900)) {
      assert.ok(p.z > -95 && p.x > -27 && p.x < 63);
      for (const b of supports)
        assert.ok(
          Math.abs(p.z - b.z) > b.d / 2 + 6 ||
            Math.abs(p.x - b.x) > b.w / 2 + 2,
        );
    }
  }
});
