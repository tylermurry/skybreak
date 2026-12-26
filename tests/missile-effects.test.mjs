import { test } from "node:test";
import assert from "node:assert/strict";
import { Scene, Vector3, Data3DTexture } from "three";
import { missileTravel } from "../src/targeting.ts";
import { vapor } from "../src/vapor.ts";

test("missile release eases into full speed and preserves carrier velocity", () => {
  for (const inherited of [0, 116]) {
    const at = (t) => missileTravel(t, inherited);
    assert.equal(at(0), 0);
    assert.ok(at(0.05) < (95 + inherited) * 0.05);
    assert.ok(Math.abs(at(1.4) - at(0.4) - 235 - inherited) < 1e-6);
    for (const hz of [30, 72, 90]) {
      let previous = 0;
      for (let i = 1; i <= hz; i++) {
        const speed = (at(i / hz) - at((i - 1) / hz)) * hz;
        assert.ok(speed >= previous - 1e-7 && speed <= 235 + inherited + 1e-7);
        previous = speed;
      }
    }
  }
});
test("exhaust samples stay continuous between frames, dissipate and reset", () => {
  const world = new Scene();
  const trail = vapor(world, new Data3DTexture());
  const strip = world.children[0];
  const dir = new Vector3(0, 0, -1);
  for (let i = 0; i < 16; i++) {
    const start = missileTravel(i / 10, 116);
    const end = missileTravel((i + 1) / 10, 116);
    trail.append(dir.clone().multiplyScalar(start), dir, end - start, 0.1);
    trail.update(0.1);
  }
  const { drawRange, attributes } = strip.geometry;
  const n = drawRange.count / 6;
  assert.ok(strip.visible);
  assert.ok(
    Math.abs(attributes.position.getZ(2 * n) + missileTravel(1.6, 116)) < 0.48,
  );
  for (let i = 1; i <= n; i++)
    assert.ok(Math.abs(attributes.position.getZ(2 * i) + i * 0.48) < 0.001);
  trail.update(1.25);
  assert.ok(!strip.visible);
  trail.reset();
  trail.append(new Vector3(), dir, 1, 0.01);
  assert.equal(strip.geometry.drawRange.count, 12);
});
