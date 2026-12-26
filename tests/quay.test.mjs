import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quay } from "../src/quay.ts";
import { atlasSize } from "../src/bake.ts";

test("hotel faces and their gutters fit the baked lighting texture without overlap", () => {
  const png = readFileSync(new URL("../public/block/visibility.png", import.meta.url));
  assert.equal(png.readUInt32BE(16), atlasSize);
  assert.equal(png.readUInt32BE(20), atlasSize);
  const data = { patches: [], triangles: [] };
  quay({ value: 0 }, data);
  assert.ok(data.patches.length > 0);
  const occupied = new Uint8Array(atlasSize * atlasSize);
  for (const patch of data.patches) {
    assert.ok(patch.every(Number.isFinite));
    const [x, y, w, h] = patch;
    assert.ok(x >= 0 && y >= 0 && x + w + 4 <= atlasSize && y + h + 4 <= atlasSize);
    for (let row = y; row < y + h + 4; row++) {
      const start = row * atlasSize + x;
      const end = start + w + 4;
      assert.ok(!occupied.subarray(start, end).includes(1));
      occupied.fill(1, start, end);
    }
  }
});
