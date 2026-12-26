import * as T from "three";
import type { Solid } from "./free.ts";

export const bridgeZ = -63;
// Approach grades end at the cross streets at x=-112 and x=144.
export function grade(x: number) {
  const t = Math.min(1, Math.max(0, (Math.abs(x - 16) - 80) / 44));
  return 7.13 - 6.24 * t * t * (3 - 2 * t);
}
export function lanePose(index: number, time: number) {
  const sign = index % 2 ? 1 : -1;
  const offset = [0, 25, 63, 89, 137, 164, 208][Math.floor(index / 2)];
  const x =
    16 +
    sign *
      (((offset + (sign > 0 ? 9.4 : 8.1) * time + sign * 6 + 256) % 256) - 128);
  const slope = (grade(x + 0.2) - grade(x - 0.2)) / 0.4;
  return { x, y: grade(x) + 0.017, z: bridgeZ + sign * 1.72, sign, slope };
}
const pylons = [-31, 36, 75];
export function bridgeBounds(): Solid[] {
  const bounds = [{ x: 16, z: bridgeZ, w: 160, d: 10, top: 7.6, bottom: 5.8 }];
  for (const x of pylons) {
    bounds.push({ x, z: bridgeZ, w: 3, d: 9, top: 6, bottom: 0 });
    for (const side of [-1, 1])
      bounds.push({
        x: x + 2,
        z: bridgeZ + side * 4.55,
        w: 3.5,
        d: 1.2,
        top: 31,
        bottom: 6,
      });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const x = 16 + s * (82 + 4 * i);
      bounds.push({
        x,
        z: bridgeZ,
        w: 4,
        d: 10,
        top: grade(x) + 0.39,
        bottom: 0,
      });
    }
    for (const x of [-54, 87])
      bounds.push({
        x: x + s * 5,
        z: bridgeZ,
        w: 1.56,
        d: 7,
        top: 6,
        bottom: 0,
      });
  }
  return bounds;
}

type Block = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  material?: T.Material,
  rotation?: number,
  lean?: number,
) => void;

// The asphalt is in metres. Scuff both wheel paths and fade the lane paint
// with the aggregate from the same texture used on the hotel road.
function deck() {
  const loader = new T.TextureLoader();
  const load = (map: string) => {
    const t = loader.load(
      import.meta.env.BASE_URL + "block/asphalt_02_" + map + ".jpg",
    );
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(49.6, 2);
    t.anisotropy = 4;
    return t;
  };
  const map = load("diff");
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshStandardMaterial({
    map,
    normalMap: load("nor_gl"),
    normalScale: new T.Vector2(0.48, 0.48),
    roughness: 0.87,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `
    #include <map_fragment>
    vec2 surface=vMapUv*5.;
    float lane=abs(surface.y-5.);
    float wear=smoothstep(.03,.4,abs(abs(lane-1.73)-.74));
    float grain=clamp(diffuseColor.g*6.,0.,1.);
    diffuseColor.rgb*=vec3(.69,.72,.78)*(.68+.32*wear);
    float border=1.-smoothstep(.062,.085,abs(lane-3.24));
    float median=1.-smoothstep(.036,.065,abs(lane-.105));
    float dash=step(.51,fract(surface.x/5.));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.69,.58),border*(.57+.33*grain));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.48,.09),median*(.52+.34*grain)*(.7+.3*dash));
    diffuseColor.rgb*=1.-.64*smoothstep(3.13,3.65,lane);
    `,
    );
  };
  const geo = new T.PlaneGeometry(248, 10, 124, 1).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, grade(16 + pos.getX(i)) - 7.13);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, m);
  mesh.position.set(16, 7.13, bridgeZ);
  mesh.receiveShadow = true;
  return mesh;
}

export function crossing(world: T.Scene, box: Block) {
  world.add(deck());
  const z = bridgeZ,
    steel = 0x334250,
    limestone = 0xe1d8c6,
    bronze = 0xad6243;
  const light = new T.MeshBasicMaterial();
  function span(
    a: number,
    b: number,
    c: number,
    d: number,
    depth: number,
    width: number,
    thick: number,
    tint: number,
    mat?: T.Material,
  ) {
    box(
      (a + c) / 2,
      (b + d) / 2,
      depth,
      Math.hypot(c - a, d - b),
      width,
      thick,
      tint,
      mat,
      0,
      Math.atan2(d - b, c - a),
    );
  }
  box(16, 6.78, z, 160, 0.68, 10, 0x8b8780);
  for (const s of [-1, 1]) {
    const edge = z + s * 4.88;
    // Recessed girders, inspection walkway, parapet and linear lighting.
    for (const h of [5.88, 6.38])
      box(16, h, z + s * 3.76, 160, 0.13, 0.84, steel);
    box(16, 6.15, z + s * 3.76, 160, 0.56, 0.29, 0x414347);
    box(16, 6.85, edge, 160, 0.38, 0.37, limestone);
    box(16, 6.55, edge, 160, 0.1, 0.32, bronze);
    box(16, 6.68, edge + s * 0.19, 160, 0.047, 0.024, 0xffb158, light);
    box(16, 7.23, z + s * 4.32, 160, 0.2, 1.35, 0xaeaa9d);
    box(16, 7.35, z + s * 3.66, 160, 0.44, 0.22, limestone);
    box(16, 7.52, z + s * 3.54, 160, 0.061, 0.12, steel);
    for (const y of [7.63, 7.9, 8.2])
      box(16, y, edge, 160, 0.055, 0.065, steel);
    for (let x = -63; x < 96; x += 2) {
      box(x, 7.74, edge, 0.068, 0.94, 0.087, steel);
      if ((x + 63) % 8 === 0) {
        box(x, 7.52, z + s * 3.46, 0.28, 0.05, 0.04, 0xffd086, light);
        box(x, 6.85, edge, 0.038, 0.58, 0.42, steel);
      }
    }
    for (let x = -59; x < 96; x += 10) {
      if (pylons.some((a) => Math.abs(x - a) < 2)) continue;
      box(x, 8.87, edge, 0.092, 3.2, 0.092, steel);
      box(x, 7.61, edge, 0.19, 0.68, 0.2, steel);
      box(x, 10.49, edge - s * 0.52, 0.14, 0.11, 1.15, steel);
      box(x, 10.42, edge - s * 0.84, 0.12, 0.054, 0.48, 0xffda95, light);
    }
  }
  for (let x = -64; x < 96; x += 16) {
    box(x, 6.2, z, 0.3, 0.54, 8, steel);
    for (const dx of [-0.09, 0.09])
      box(x + dx, 7.143, z, 0.061, 0.019, 7.1, 0x242832);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const a = 16 + side * (80 + i * 4),
        b = a + 4 * side;
      const y = grade(a),
        v = grade(b);
      span(a, y - 0.42, b, v - 0.42, z, 0.81, 10, 0x847e72);
      box(
        (a + b) / 2,
        (Math.min(y, v) - 0.41) / 2,
        z,
        4.01,
        Math.min(y, v) - 0.41,
        9.62,
        0x696662,
      );
      for (const edge of [-1, 1]) {
        span(a, y + 0.12, b, v + 0.12, z + edge * 4.31, 0.24, 1.38, 0xaba494);
        span(a, y + 0.36, b, v + 0.36, z + edge * 4.83, 0.61, 0.26, limestone);
        span(a, y + 0.76, b, v + 0.76, z + edge * 4.83, 0.105, 0.29, steel);
        box(a, y + 0.47, z + edge * 4.68, 0.2, 0.076, 0.04, 0xffc273, light);
      }
    }
  }
  for (const x of [-54, 87]) {
    for (const offset of [-5, 5])
      box(x + offset, 2.8, z, 1.56, 6.25, 7, 0x8a8782);
    box(x, 5.49, z, 14, 0.8, 9, 0xbcb3a1);
  }
  for (const x of pylons) {
    box(x, 2.9, z, 2.76, 6, 8.9, 0x959188);
    box(x, 0.47, z, 3.16, 1.23, 9.64, 0x504d4d);
    box(x, 5.51, z, 3.29, 0.7, 9.35, 0xc5bfb1);
    for (const s of [-1, 1]) {
      const depth = z + s * 4.55;
      for (let k = -1; k <= 1; k++)
        box(x + k * 0.96, 1.12, z + s * 4.85, 0.24, 2.85, 0.27, 0x242c32);
      // Raked twin pylons with a bronze channel and tapered cable collars.
      span(x, 6, x + 4, 31, depth, 1.16, 1.16, limestone);
      span(x, 6, x + 4, 31, depth + s * 0.591, 0.54, 0.035, steel);
      span(x, 6, x + 4, 31, depth + s * 0.616, 0.26, 0.022, bronze);
      span(
        x + 0.6,
        9.75,
        x + 3.89,
        30.31,
        depth + s * 0.633,
        0.048,
        0.022,
        0xffb455,
        light,
      );
      box(x + 4, 31, depth, 1.18, 0.25, 1.22, steel);
      box(x + 4, 31.23, depth, 0.22, 0.21, 0.22, 0xff3724, light);
      for (const dir of [-1, 1]) {
        const reach =
          x === -31 ? (dir < 0 ? 26 : 31) : x === 36 ? (dir < 0 ? 31 : 18) : 17;
        const n = reach > 24 ? 9 : 6;
        for (let j = 0; j < n; j++) {
          const f = j / (n - 1),
            y = 16.6 + f * 13.4;
          const a = x + (y - 6) * 0.16,
            b = x + dir * (6 + f * (reach - 6));
          span(a, y, b, 7.42, depth, 0.083, 0.083, 0xf6eedc);
          span(
            b,
            7.42,
            b + (a - b) * 0.095,
            7.42 + (y - 7.42) * 0.095,
            depth,
            0.193,
            0.193,
            steel,
          );
          span(
            a,
            y,
            a + (b - a) * 0.056,
            y + (7.42 - y) * 0.056,
            depth,
            0.18,
            0.18,
            bronze,
          );
          box(b, 7.45, depth, 0.59, 0.34, 0.45, steel);
        }
      }
    }
  }
}
