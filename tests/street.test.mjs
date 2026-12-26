import test from "node:test";
import assert from "node:assert/strict";
import { starts, streetStart } from "../src/street.ts";
import { freeFlight, fly } from "../src/free.ts";
import { promenade } from "../src/promenade.ts";
import * as T from "three";
test("street routes are free flights with independent restart positions", () => {
  for (const [name, start] of Object.entries(starts)) {
    const f = Object.assign(freeFlight(), streetStart(name));
    const neutral = { x: 0, y: 0 };
    fly(f, neutral, 0, 1, [], neutral, true);
    assert.ok(f.x > start.x + 50);
    assert.equal(f.z, start.z);
    assert.equal(f.speed, 66);
    assert.deepEqual(streetStart(name), start);
  }
  assert.equal(streetStart(""), starts.waterfront);
});
test("crowds stay within instance budgets and leave high altitude views", () => {
  const scene = new T.Scene(),
    tick = promenade(scene);
  for (let i = 0; i < 50; i++) {
    tick(3.42 * i, new T.Vector3(-32 + i * 8, 5, -117));
    for (const m of scene.children) {
      assert.ok(m.count <= m.instanceMatrix.count);
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
  }
  assert.ok(scene.children.some((m) => m.count));
  tick(180, new T.Vector3(0, 118, -115));
  assert.ok(scene.children.every((m) => !m.count));
});
