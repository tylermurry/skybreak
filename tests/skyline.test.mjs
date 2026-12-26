import test from "node:test";
import assert from "node:assert/strict";
import { design, district, downtownStart } from "../src/downtown.ts";
import { fly, freeFlight } from "../src/free.ts";
import { farShore } from "../src/horizon.ts";
import * as T from "three";

test("landmark silhouettes fit the blocks and the high approach clears their roof structures", () => {
  const glass = new T.MeshLambertMaterial(),
    solids = [],
    uses = new Set();
  let round = 0;
  const { tower } = district(
    (x, y, z, w, h, d, color, mat, rotation, lean, circular = false) => {
      assert.ok([x, y, z, w, h, d, color].every(Number.isFinite));
      assert.ok(w > 0 && d > 0 && h > 0);
      if (mat === glass) {
        assert.ok(w <= 21 && d <= 20);
        if (circular) round++;
        solids.push({
          x,
          z,
          w,
          d,
          bottom: y - h / 2 - 0.22,
          top: y + h / 2 + 0.35,
          round: circular,
        });
      }
    },
    glass,
    () => {},
    solids,
  );
  for (let x = -96; x <= 320; x += 32)
    for (let z = -352; z <= 0; z += 32) {
      const config = design(x, z, 55);
      if (!config.landmark) continue;
      uses.add(config.use);
      tower(x, z, 19, 18, 51, true);
    }
  assert.equal(uses.size, 6);
  assert.ok(round > 1);
  const f = { ...freeFlight(), ...downtownStart, ready: true };
  fly(f, { x: 0, y: 0 }, 0, 12, solids, { x: 0, y: 0 });
  assert.equal(f.hit, "");
  assert.ok(f.z < -195);
});

test("round towers leave their bounding box corners open", () => {
  const obstacle = {
    x: 0,
    z: 0,
    top: 55,
    bottom: 4,
    w: 16,
    d: 16,
    round: true,
  };
  for (const [x, hit] of [
    [8, ""],
    [0, "Impact"],
  ]) {
    const f = { ...freeFlight(), ready: true, x, z: 8 };
    fly(f, { x: 0, y: 0 }, 0, 0.01, [obstacle], { x: 0, y: 0 });
    assert.equal(f.hit, hit);
  }
});

test("the far shore is deterministic and wraps around the viewer", () => {
  const a = farShore(),
    b = farShore();
  assert.deepEqual(a.image.data, b.image.data);
  assert.equal(a.wrapS, T.RepeatWrapping);
});
