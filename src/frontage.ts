import { lanePose } from "./crossing.ts";
import { contacts } from "./street.ts";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// +X points at the nose. Finish codes separate enamel, glass, trim and lights
// within one draw per body style. Paint alone takes the per-instance tint.
const paint = 0,
  glass = 1,
  trim = 2,
  lamp = 3;
function vehicle(kind: number, near: boolean) {
  const suv = kind === 1,
    van = kind === 2,
    taxi = kind === 3;
  const parts: T.BufferGeometry[] = [];
  let axle = 0,
    radius = 0;
  const black = 0x11141a,
    silver = 0xc6d0d4,
    white = 0xffffff;
  function add(g: T.BufferGeometry, c: number, f: number, x = 0, y = 0, z = 0) {
    const a = g.index ? g.toNonIndexed() : g;
    a.translate(x, y, z);
    a.deleteAttribute("uv");
    const n = a.attributes.position.count,
      tint = new T.Color(c),
      colors = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) tint.toArray(colors, i * 3);
    if (near) {
      const data = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        data[2 * i] = axle;
        data[2 * i + 1] = radius;
      }
      a.setAttribute("hub", new T.BufferAttribute(data, 2));
    }
    a.setAttribute("color", new T.BufferAttribute(colors, 3));
    a.setAttribute(
      "finish",
      new T.BufferAttribute(new Float32Array(n).fill(f), 1),
    );
    parts.push(a);
  }
  function box(
    c: number,
    f: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    add(new T.BoxGeometry(w, h, d).rotateZ(angle), c, f, x, y, z);
  }
  // Loft successive sections from the sills to the shoulder and roof.
  function shell(rings: number[][], f: number, c: number) {
    const g = new T.BufferGeometry(),
      p: number[] = [],
      idx: number[] = [];
    for (const [x, b, h, w, u] of rings) {
      const k = p.length / 3;
      for (const [y, z] of [
        [b, -w * 0.91],
        [b + (h - b) * 0.16, -w],
        [h - (h - b) * 0.19, -u - 0.035],
        [h - 0.035, -u],
        [h, 0],
        [h - 0.035, u],
        [h - (h - b) * 0.19, u + 0.035],
        [b + (h - b) * 0.16, w],
        [b, w * 0.91],
      ])
        p.push(x, y, z);
      if (k)
        for (let i = 0; i < 9; i++) {
          let a = k + i,
            b = k + ((i + 1) % 9);
          idx.push(a - 9, b, a, b, a - 9, b - 9);
        }
    }
    for (let j = 1; j < 8; j++) {
      const last = p.length / 3 - 9;
      idx.push(0, j, j + 1, last, last + j + 1, last + j);
    }
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, c, f);
  }
  const h = van ? 1.12 : suv ? 1.06 : 0.92,
    top = van ? 2.26 : suv ? 1.79 : 1.47;
  if (!near) {
    box(white, paint, 0, h * 0.53, 0, 4.48, h - 0.19, 1.82);
    const roof = new T.BoxGeometry(van ? 3.55 : 3.23, top - h + 0.08, 1.69);
    const points = roof.attributes.position;
    for (let i = 0; i < points.count; i++)
      if (points.getY(i) > 0) {
        points.setX(i, points.getX(i) * (suv || van ? 0.78 : 0.5) - 0.173);
        points.setZ(i, points.getZ(i) * 0.851);
      }
    roof.computeVertexNormals();
    add(roof, glass, 0x192a36, van ? -0.43 : -0.22, (top + h) / 2, 0);
    box(
      white,
      paint,
      -0.4,
      top,
      0,
      van ? 2.95 : suv ? 2.47 : 1.72,
      0.091,
      1.46,
    );
    if (van) box(white, paint, -1.02, 1.56, 0, 2.5, 1.35, 1.83);
    if (taxi) box(0xffdb81, lamp, -0.32, top + 0.12, 0, 0.36, 0.17, 0.54);
    for (const side of [-1, 1]) {
      box(0xfff3cc, lamp, 2.25, 0.697, side * 0.59, 0.05, 0.082, 0.47);
      box(0xda1717, lamp, -2.25, 0.73, side * 0.59, 0.05, 0.084, 0.49);
      box(black, trim, side * 1.46, 0.23, 0, 0.603, 0.45, 1.94);
    }
    return mergeGeometries(parts);
  }
  shell(
    [
      [-2.31, 0.34, 0.75, 0.79, 0.77],
      [-2.21, 0.22, h, 0.929, 0.859],
      [-1.5, 0.2, h + 0.03, 0.97, 0.902],
      [0.99, 0.2, h, 0.954, 0.89],
      [1.71, 0.21, h - 0.05, 0.948, 0.87],
      [2.19, 0.23, 0.76, 0.893, 0.796],
      [2.29, 0.33, 0.65, 0.777, 0.735],
    ],
    paint,
    white,
  );
  const rear = van ? -2.18 : suv ? -2.08 : -1.72,
    roof = van ? -2.14 : suv ? -1.87 : -1.04,
    front = van ? 0.81 : suv ? 0.56 : 0.39;
  shell(
    [
      [rear, h - 0.09, h + 0.09, 0.876, 0.81],
      [roof, h - 0.085, top - 0.05, 0.89, 0.716],
      [front, h - 0.085, top - 0.05, 0.89, 0.716],
      [1.32, h - 0.085, h - 0.008, 0.86, 0.792],
    ],
    glass,
    0x162330,
  );
  shell(
    [
      [roof - 0.08, top - 0.105, top - 0.034, 0.741, 0.71],
      [roof + 0.23, top - 0.087, top + 0.015, 0.754, 0.72],
      [front - 0.16, top - 0.087, top + 0.015, 0.755, 0.719],
      [front + 0.1, top - 0.102, top - 0.04, 0.737, 0.69],
    ],
    paint,
    white,
  );
  if (van) {
    box(white, paint, -0.99, 1.56, 0, 2.51, 1.35, 1.83);
    box(black, trim, -2.25, 1.55, 0, 0.017, 1.34, 0.02);
    box(0x285569, trim, -0.99, 1.35, 0, 2.53, 0.23, 1.84);
    for (const s of [-1, 1]) {
      box(black, trim, -2.26, 1.818, s * 0.426, 0.031, 0.542, 0.701);
      box(0x203544, glass, -2.28, 1.818, s * 0.426, 0.027, 0.49, 0.643);
      box(black, trim, -2.265, 1.141, s * 0.139, 0.055, 0.069, 0.177);
      for (const y of [1.19, 1.98])
        box(0x626466, trim, -2.258, y, s * 0.827, 0.036, 0.102, 0.111);
      box(0xf84321, lamp, -2.27, 1.01, s * 0.858, 0.047, 0.353, 0.073);
      for (let j = 0; j < 4; j++)
        box(
          0xe59834,
          trim,
          -0.58 - j * 0.287,
          1.71,
          s * 0.926,
          0.152,
          0.312,
          0.02,
          0.46,
        );
    }
    box(0xf32108, lamp, -2.269, 2.157, 0, 0.03, 0.041, 0.418);
  }
  if (taxi) {
    box(black, trim, -0.32, top + 0.05, 0, 0.39, 0.087, 0.59);
    box(0xffdf86, lamp, -0.32, top + 0.14, 0, 0.34, 0.13, 0.52);
  }
  box(black, trim, 2.263, 0.49, 0, 0.075, 0.31, 1.58);
  box(white, paint, -2.248, 0.62, 0, 0.111, 0.56, 1.61);
  box(black, trim, -2.25, 0.29, 0, 0.12, 0.15, 1.61);
  for (const s of [-1, 1]) {
    box(0xfff3cc, lamp, 2.26, 0.697, s * 0.59, 0.058, 0.064, 0.472);
    box(0xe20e11, lamp, -2.305, 0.775, s * 0.586, 0.046, 0.094, 0.526);
    {
      const pillar = (a: number, b: number, w: number) => {
        const dy = top - h - 0.025;
        add(
          new T.BoxGeometry(w, Math.hypot(b - a, dy), 0.06)
            .rotateZ(-Math.atan2(b - a, dy))
            .rotateX(-s * 0.164),
          white,
          paint,
          (a + b) / 2,
          h + dy / 2,
          s * 0.81,
        );
      };
      pillar(1.26, front, 0.068);
      pillar(rear, roof, 0.16);
      box(black, trim, -0.22, (top + h) / 2, s * 0.812, 0.118, top - h, 0.061);
      if (suv || van)
        box(silver, trim, -0.65, top + 0.031, s * 0.612, 2.14, 0.059, 0.047);
      box(silver, trim, -0.34, h - 0.034, s * 0.905, 3.04, 0.028, 0.031);
      box(black, trim, 0, 0.238, s * 0.937, 2.5, 0.087, 0.054);
      box(black, trim, 0.905, h + 0.074, s * 0.965, 0.23, 0.071, 0.26);
      box(white, paint, 0.92, h + 0.137, s * 1.042, 0.24, 0.102, 0.18);
      for (const x of [-1.17, -0.16, 0.98]) {
        box(0x343039, trim, x, 0.597, s * 0.95, 0.012, 0.546, 0.013);
        if (x < 0.1)
          box(silver, trim, x + 0.176, h - 0.133, s * 0.96, 0.172, 0.04, 0.038);
      }
      box(0xfe4829, lamp, -2.18, 0.765, s * 0.821, 0.24, 0.05, 0.055);
      box(0xfffaff, lamp, 2.252, 0.635, s * 0.755, 0.061, 0.122, 0.052);
      if (taxi)
        for (let i = 0; i < 11; i++)
          box(
            black,
            trim,
            i * 0.182 - 0.92,
            0.65 + (i % 2) * 0.081,
            s * 0.957,
            0.091,
            0.081,
            0.023,
          );
    }
    for (const x of [-1.46, 1.45]) {
      const r = suv || van ? 0.384 : 0.343;
      add(
        new T.CylinderGeometry(r, r, 0.217, 14).rotateX(Math.PI / 2),
        black,
        trim,
        x,
        r,
        s * 0.871,
      );
      {
        add(
          new T.TorusGeometry(0.221, 0.02, 3, 11),
          silver,
          trim,
          x,
          r,
          s * 0.989,
        );
        axle = x;
        radius = r;
        for (let j = 0; j < 4; j++)
          box(
            silver,
            trim,
            x,
            r,
            s * 0.99,
            0.436,
            0.039,
            0.021,
            (j * Math.PI) / 4,
          );
        box(0x494b51, trim, x, r, s * 1.003, 0.093, 0.093, 0.017);
        axle = radius = 0;
      }
    }
  }
  {
    for (let j = 0; j < 5; j++)
      box(0x52616a, trim, 2.303, 0.407 + j * 0.048, 0, 0.012, 0.013, 1.4);
    for (const s of [-1, 1]) {
      box(0xe2dccd, trim, s * 2.317, 0.508, 0, 0.038, 0.143, 0.46);
      for (let j = 0; j < 6; j++) {
        box(
          black,
          trim,
          s * 2.338,
          0.512,
          (j - 2.5) * 0.054,
          0.006,
          0.068,
          0.009,
        );
        box(
          black,
          trim,
          s * 2.338,
          0.54,
          (j - 2.5) * 0.054 + 0.014,
          0.006,
          0.01,
          0.027,
        );
        box(
          black,
          trim,
          s * 2.338,
          j % 2 ? 0.511 : 0.482,
          (j - 2.5) * 0.054 + 0.014,
          0.006,
          0.01,
          0.027,
        );
      }
      box(silver, trim, s * 2.318, 0.705, 0, 0.021, 0.05, 0.118);
    }
    box(0xc80005, lamp, -2.31, 0.785, 0, 0.014, 0.024, 0.75);
  }
  return mergeGeometries(parts);
}
export function frontage(site: T.Object3D) {
  const probe = new T.CubeTextureLoader().load(
    Array.from(
      { length: 6 },
      (_, i) => import.meta.env.BASE_URL + "street/" + i + ".jpg",
    ),
  );
  probe.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 72,
    specular: 0x343638,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.harbor = { value: probe };
    s.vertexShader =
      "attribute float finish; varying float surface;\n" +
      s.vertexShader.replace(
        "#include <color_vertex>",
        "surface=finish; vColor = vec4(color,1.); if(finish<.5) vColor.rgb *= instanceColor;",
      );
    s.fragmentShader =
      "uniform samplerCube harbor; varying float surface;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 if(surface<1.5){
 vec3 v=normalize(vViewPosition);
 vec3 R=inverseTransformDirection(reflect(-v,normal),viewMatrix);
 vec3 reflection=textureCube(harbor,R*vec3(1.,-1.,1.)).rgb;
 float edge=pow(1.-clamp(dot(v,normal),0.,1.),3.);
 outgoingLight=surface>.5? outgoingLight*.36+reflection*(.38+.49*edge):outgoingLight+reflection*(.11+.45*edge);
 }else if(surface>2.5) outgoingLight=diffuseColor.rgb*1.45;
 #include <opaque_fragment>`,
      );
  };
  const closeMaterial = material.clone();
  closeMaterial.onBeforeCompile = (s, r) => {
    material.onBeforeCompile(s, r);
    s.vertexShader =
      "attribute vec2 hub; attribute float spin;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 if(hub.y>0.){
 float a=-spin/hub.y;
 transformed.xy=hub+mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy-hub);
 }`,
      );
  };
  const fleet = Array.from({ length: 8 }, (_, i) => {
    const m = new T.InstancedMesh(
      vehicle(i % 4, i < 4),
      i < 4 ? closeMaterial : material,
      192,
    );
    if (i < 4)
      m.geometry.setAttribute(
        "spin",
        new T.InstancedBufferAttribute(new Float32Array(192), 1),
      );
    m.frustumCulled = false;
    m.receiveShadow = true;
    site.add(m);
    m.setColorAt(0, new T.Color());
    return m;
  });
  const colors = [
    0x154761, 0x7c191e, 0xb7b5b4, 0xf3f4ee, 0x272737, 0x345049, 0x8298ad,
    0xf5ac14,
  ].map((c) => new T.Color(c));
  const o = new T.Object3D(),
    shadows = contacts(site, 512);
  return (t: number, here: T.Vector3) => {
    for (const m of fleet) m.count = 0;
    shadows.reset();
    function place(
      i: number,
      x: number,
      y: number,
      z: number,
      angle: number,
      slope = 0,
    ) {
      const d = (x - here.x) ** 2 + (z - here.z) ** 2 + here.y ** 2;
      if (d > 122 ** 2) return;
      const kind = [0, 3, 1, 0, 1, 2, 0, 0, 1, 3, 0][i % 11];
      const m = fleet[kind + (d < 34 ** 2 ? 0 : 4)];
      o.position.set(x, y, z);
      o.rotation.set(0, angle, slope, "ZYX");
      o.updateMatrix();
      if (m.material === closeMaterial) {
        const spin = m.geometry.getAttribute("spin");
        spin.setX(
          m.count,
          t * (i < 12 ? 5.7 : i < 26 ? (i % 2 ? 9.4 : 8.1) : 7.2),
        );
        spin.needsUpdate = true;
      }
      m.setColorAt(m.count, colors[kind === 3 ? 7 : kind === 2 ? 3 : i % 7]);
      m.setMatrixAt(m.count++, o.matrix);
      shadows.put(x, y + 0.009, z, 6.9, 3.16, angle, slope);
    }
    for (let i = 0; i < 26; i++) {
      const sign = i % 2 ? 1 : -1,
        angle = sign > 0 ? 0 : Math.PI;
      if (i >= 12) {
        const { x, y, z, slope } = lanePose(i - 12, t);
        place(i, x, y, z, angle, Math.atan(slope));
      } else {
        const offset = [0, 13, 23, 44, 56, 79][Math.floor(i / 2)];
        place(
          i,
          sign * (((offset + 5.7 * t + ((17 * i) % 5)) % 96) - 48),
          0.964,
          -115 + sign * 1.38,
          angle,
        );
      }
    }
    // Offset the perpendicular streams by half a block so crossings stay clear.
    for (const sign of [-1, 1]) {
      let id = sign === 1 ? 41 : 298;
      for (let i = -4; i <= 10; i++) {
        const x = i * 32 + 16,
          blocks = i >= 4 ? 15 : 6;
        for (let j = 0; j < blocks; j++) {
          const u =
            (t * 7.2 + j * 32 + ((id * 7) % 9) - 4 + blocks * 32) %
            (blocks * 32);
          place(
            id++,
            x - sign * 1.72,
            0.89,
            -336 + (sign > 0 ? u : blocks * 32 - u),
            (-sign * Math.PI) / 2,
          );
        }
      }
      for (let i = 0; i < 7; i++) {
        const blocks = i === 0 ? 9 : 15;
        for (let j = 0; j < blocks; j++) {
          const u =
            (t * 7.2 + 16 + j * 32 + ((id * 7) % 9) - 4 + blocks * 32) %
            (blocks * 32);
          place(
            id++,
            368 - (sign > 0 ? blocks * 32 - u : u),
            0.89,
            -112 - i * 32 + sign * 1.74,
            sign > 0 ? 0 : Math.PI,
          );
        }
      }
    }
    for (const m of fleet) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
  };
}
