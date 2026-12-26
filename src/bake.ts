import * as T from "three";

// Pack each rectangular face once, with gutters to avoid bleeding between rooms.
export const atlasSize = 2048;
export type Patch = number[];
export function atlas() {
  const heights = new Uint16Array(atlasSize);
  const patches: Patch[] = [];
  function unwrap(vertices: number[], uv: number[], start: number) {
    const point = (i: number) => new T.Vector3().fromArray(vertices, i * 3);
    for (let i = start; i < start + 24; i += 4) {
      const origin = point(i),
        u = point(i + 1).sub(origin),
        v = point(i + 2).sub(origin);
      const w = Math.max(2, Math.ceil(u.length() * 7)),
        h = Math.max(2, Math.ceil(v.length() * 7));
      let x = 0,
        y = Infinity;
      for (let k = 0; k + w + 4 <= atlasSize; k++) {
        let m = 0;
        for (let j = k; j < k + w + 4; j++) {
          m = Math.max(m, heights[j]);
          if (m >= y) {
            k = j;
            break;
          }
        }
        if (m < y) {
          y = m;
          x = k;
        }
      }
      heights.fill(y + h + 4, x, x + w + 4);
      if (y + h + 4 > atlasSize)
        throw new Error("Hotel lightmap overflow: " + y);
      const l = x + 2.5,
        t = y + 2.5;
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        uv.push((l + a * (w - 1)) / atlasSize, (t + b * (h - 1)) / atlasSize);
      patches.push([
        x,
        y,
        w,
        h,
        ...origin.toArray(),
        ...u.toArray(),
        ...v.toArray(),
      ]);
    }
  }
  return { patches, unwrap };
}
