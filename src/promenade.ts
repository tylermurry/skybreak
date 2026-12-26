import * as T from "three";
import { contacts } from "./street.ts";

// Rings are [height, fore/aft radius, lateral radius, forward offset].
// The signed joint index tells the vertex shader which side of the gait to use.
function person(style: number, close: boolean) {
  const p: number[] = [],
    colors: number[] = [],
    idx: number[] = [],
    bones: number[] = [];
  const skin = [0xb77250, 0xf2bc96, 0x834632, 0xd99066][style],
    hair = [0x211917, 0x805335, 0x181518, 0x39251b][style],
    dark = 0x202330;
  function shape(
    c: number,
    z: number,
    joint: number,
    rings: number[][],
    n = close ? 7 : 4,
  ) {
    if (!close && rings.length > 3)
      rings = [
        rings[0],
        rings[Math.floor(rings.length / 2)],
        rings[rings.length - 1],
      ];
    const color = new T.Color(c);
    for (let i = 0; i < rings.length; i++) {
      const [y, w, d, x = 0] = rings[i],
        k = p.length / 3;
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n;
        p.push(x + w * Math.cos(a), y, z + d * Math.sin(a));
        colors.push(color.r, color.g, color.b);
        bones.push(joint);
        const u = k + j,
          v = k + ((j + 1) % n);
        if (i) idx.push(u - n, u, v, v, v - n, u - n);
      }
    }
  }
  const slim = style % 2 === 1,
    shirt = 0xffffff;
  shape(shirt, 0, 0, [
    [0.854, 0.116, 0.17],
    [0.9, 0.14, 0.186],
    [1.037, 0.12, slim ? 0.131 : 0.167],
    [1.29, 0.15, slim ? 0.176 : 0.205, 0.021],
    [1.38, 0.109, 0.206, 0.014],
    [1.43, 0.078, 0.087, 0.023],
  ]);
  shape(skin, 0, 0, [
    [1.39, 0.072, 0.079, 0.024],
    [1.51, 0.074, 0.077, 0.039],
    [1.512, 0, 0, 0.039],
  ]);
  shape(skin, 0, 0, [
    [1.466, 0.056, 0.056, 0.091],
    [1.52, 0.104, 0.088, 0.06],
    [1.615, 0.107, 0.099, 0.051],
    [1.69, 0.085, 0.076, 0.047],
    [1.71, 0, 0, 0.045],
  ]);
  shape(hair, 0, 0, [
    [1.498, 0.054, 0.075, -0.022],
    [1.581, 0.085, 0.108, 0.006],
    [1.646, 0.134, 0.11, 0.037],
    [1.718, 0.098, 0.088, 0.032],
    [1.748, 0.01, 0.01, 0.033],
  ]);
  if (close) {
    if (style === 1)
      shape(hair, 0, 0, [
        [1.31, 0.038, 0.076, -0.13],
        [1.51, 0.078, 0.109, -0.092],
        [1.66, 0.074, 0.091, -0.041],
      ]);
    if (style === 2)
      shape(dark, 0, 0, [
        [1.634, 0.166, 0.116, 0.087],
        [1.654, 0.165, 0.113, 0.088],
        [1.67, 0.126, 0.106, 0.035],
        [1.766, 0.01, 0.01, 0.032],
      ]);
    shape(
      skin,
      0,
      0,
      [
        [1.534, 0.02, 0.017, 0.156],
        [1.55, 0.025, 0.019, 0.154],
        [1.597, 0.012, 0.012, 0.147],
      ],
      5,
    );
    for (const s of [-1, 1]) {
      shape(
        0x241e20,
        s * 0.046,
        0,
        [
          [1.562, 0.023, 0.043, 0.143],
          [1.604, 0.024, 0.052, 0.141],
          [1.609, 0.01, 0.041, 0.135],
        ],
        5,
      );
      shape(
        skin,
        s * 0.096,
        0,
        [
          [1.531, 0.014, 0.012, 0.032],
          [1.58, 0.021, 0.021, 0.025],
          [1.595, 0, 0, 0.023],
        ],
        5,
      );
    }
    if (style === 0 || style === 3) {
      shape(0x5a3623, 0, 0, [
        [0.98, 0.053, 0.109, -0.193],
        [1.04, 0.098, 0.157, -0.19],
        [1.31, 0.097, 0.142, -0.164],
        [1.386, 0.033, 0.09, -0.117],
      ]);
      for (const s of [-1, 1])
        shape(0x452f26, s * 0.128, 0, [
          [1.101, 0.018, 0.024, 0.105],
          [1.304, 0.025, 0.023, 0.134],
          [1.419, 0.064, 0.024, 0.007],
        ]);
    }
  }
  for (const s of [-1, 1]) {
    const pants = [0x23334c, 0xe1c2a1, 0x383334, 0x343439][style];
    shape(pants, s * 0.095, s, [
      [0.435, 0.072, 0.07],
      [0.494, 0.084, 0.075],
      [0.76, 0.115, 0.092],
      [0.909, 0.124, 0.096],
      [0.94, 0.079, 0.073],
    ]);
    shape(pants, s * 0.095, s * 2, [
      [0.096, 0.068, 0.064],
      [0.316, 0.083, 0.069, -0.012],
      [0.479, 0.076, 0.071],
    ]);
    shape(style % 2 ? 0x392721 : 0xe5dfcf, s * 0.095, s * 2, [
      [0.013, 0.138, 0.076, 0.051],
      [0.054, 0.143, 0.079, 0.054],
      [0.094, 0.121, 0.078, 0.034],
      [0.138, 0.067, 0.061],
      [0.147, 0.01, 0.01],
    ]);
    const arm = s * (slim ? 0.197 : 0.219);
    shape(shirt, arm, s * 3, [
      [1.137, 0.065, 0.062],
      [1.301, 0.079, 0.077],
      [1.372, 0.06, 0.058],
      [1.399, 0.015, 0.01],
    ]);
    shape(skin, arm, s * 3, [
      [1.021, 0.05, 0.049],
      [1.16, 0.06, 0.055],
    ]);
    shape(skin, arm, s * 4, [
      [0.706, 0.021, 0.025, 0.092],
      [0.789, 0.046, 0.034, 0.075],
      [0.854, 0.032, 0.03, 0.051],
      [0.975, 0.054, 0.048, 0.014],
      [1.066, 0.051, 0.049],
    ]);
  }
  const g = new T.BufferGeometry();
  for (const [name, data, num] of [
    ["position", p, 3],
    ["color", colors, 3],
    ["joint", bones, 1],
  ] as const)
    g.setAttribute(name, new T.Float32BufferAttribute(data, num));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function promenade(site: T.Object3D) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      `attribute float joint;
 attribute vec2 gait;
 mat2 bend(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 ` +
      s.vertexShader
        .replace(
          "#include <color_vertex>",
          `
 vColor=vec4(color,1.);
 if(color.r>.99)vColor.rgb*=instanceColor;
 `,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `
 float side=sign(joint),j=abs(joint);
 float swing=sin(gait.x)*side*gait.y;
 float knee=-.08*gait.y-.64*max(0.,cos(gait.x)*side)*gait.y;
 float primary=j<.5?0.:j<2.5?.11*gait.y+.39*swing:-.105-.36*swing;
 float secondary=j==2.?knee:j==4.?.23:0.;
 vec3 objectNormal=normal;
 objectNormal.xy=bend(primary+secondary)*objectNormal.xy;
 `,
        )
        .replace(
          "#include <begin_vertex>",
          `
 vec3 transformed=position;
 vec2 pivot=vec2(0.,j<2.5?.896:1.33);
 vec2 hinge=vec2(0.,j<2.5?.46:1.04);
 transformed.xy=hinge+bend(secondary)*(transformed.xy-hinge);
 transformed.xy=pivot+bend(primary)*(transformed.xy-pivot);
 transformed.y+=.022*gait.y*cos(gait.x*2.);
 `,
        );
  };
  const people = Array.from({ length: 8 }, (_, i) => {
    const g = person(i % 4, i < 4);
    g.setAttribute(
      "gait",
      new T.InstancedBufferAttribute(new Float32Array(160), 2),
    );
    const m = new T.InstancedMesh(g, mat, 80);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.setColorAt(0, new T.Color());
    site.add(m);
    return m;
  });
  const o = new T.Object3D(),
    shadows = contacts(site, 320);
  const tops = [
    0xd9dbd1, 0x266478, 0xb54c32, 0xf8e2bb, 0x353546, 0xe4a843, 0x7ba79e,
    0x704453, 0x34426b,
  ].map((c) => new T.Color(c));
  return (t: number, here: T.Vector3) => {
    shadows.reset();
    for (const m of people) m.count = 0;
    function walk(
      i: number,
      x: number,
      y: number,
      z: number,
      angle: number,
      speed: number,
    ) {
      const d = (here.x - x) ** 2 + (here.z - z) ** 2 + here.y ** 2;
      if (d > 53 ** 2) return;
      const m = people[((i + Math.floor(i / 5)) % 4) + (d < 24 ** 2 ? 0 : 4)];
      const h = 0.904 + ((i * 3) % 7) * 0.028;
      o.position.set(x, y, z);
      o.rotation.y = angle;
      o.scale.set(h, h, h * (0.92 + (i % 5) * 0.042));
      o.updateMatrix();
      m.geometry
        .getAttribute("gait")
        .setXY(m.count, (t * speed * 4.82) / h + i * 2.4, speed ? 1 : 0);
      m.setColorAt(m.count, tops[i % 9]);
      m.setMatrixAt(m.count++, o.matrix);
      shadows.put(x + 0.16, y + 0.013, z - 0.13, 1.38, 0.62, 0.67);
    }
    for (let i = 0; i < 52; i++) {
      const s = i % 2 ? 1 : -1,
        speed = 1.21 + Math.floor(i / 18) * 0.096;
      const lane = Math.floor(i / 18),
        x = s * (((t * speed + i * 17.317) % 89) - 44.5);
      walk(
        i,
        x,
        lane === 2 && s > 0 ? 1.14 : 1.092,
        [-119.94, -110.45, -105.19][lane] + s * 0.407,
        s > 0 ? 0 : Math.PI,
        speed,
      );
    }
    for (let i = 0; i < 12; i++)
      walk(
        i + 72,
        (i - 6) * 7.13,
        1.14,
        -103.28,
        -1.45 + Math.sin(i) * 0.55,
        0,
      );
    // A pair of short paths per block keeps walkers clear of moving traffic.
    for (let a = -3; a <= 11; a++)
      for (let b = -9; b <= 0; b++) {
        if ((b >= -4 && a < 3) || (b === -2 && a <= 4)) continue;
        if (Math.abs(a * 32 - here.x) > 76 || Math.abs(b * 32 - here.z) > 76)
          continue;
        const count = a >= 3 && a < 7 ? 9 : 5;
        for (let k = 0; k < count; k++) {
          const i = 500 + a * 100 + b * 11 + k,
            s = k % 2 ? 1 : -1;
          const phase = ((i - k) * 7.61 + (k * 38) / count + t * 1.18) % 38;
          const u = 9.5 - Math.abs(phase - 19);
          walk(
            i,
            a * 32 + u,
            1.074,
            b * 32 + s * (10.55 + 0.31 * Math.sin((phase * Math.PI) / 19)),
            phase < 19 ? 0 : Math.PI,
            1.18,
          );
        }
      }
    for (const m of people) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
      m.geometry.getAttribute("gait").needsUpdate = true;
    }
  };
}
