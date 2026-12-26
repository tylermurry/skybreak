import * as T from "three";

// Build a transparent cluster from branching stems with paired, two-tone leaves.
export function sprays(c: CanvasRenderingContext2D) {
  let seed = 513;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 95; i++) {
    const a = r() * 6.283,
      radius = Math.sqrt(r()) * 188,
      x = 256 + Math.cos(a) * radius,
      y = 256 + Math.sin(a) * radius;
    const light = 18 + i * 0.29 + (256 - y) * 0.063;
    for (let j = 0; j < 6; j++) {
      c.save();
      c.translate(x, y);
      c.rotate(j * 1.05 + r());
      c.strokeStyle = "#544632";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -46);
      c.stroke();
      for (let k = 0; k < 9; k++) {
        c.save();
        c.translate(0, -k * 5);
        c.rotate((k % 2 ? 1 : -1) * (0.52 + r() * 0.97));
        const length = 10 + r() * 14,
          l = light + r() * 18,
          hue = 72 + r() * 39;
        for (const s of [-1, 1]) {
          c.fillStyle = "hsl(" + hue + " 39% " + (l + 4 * s) + "%)";
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(s * 10, -length * 0.39, 0, -length);
          c.fill();
        }
        c.restore();
      }
      c.restore();
    }
  }
}

type Block = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
  m?: T.Material,
  rot?: number,
  lean?: number,
) => void;
export function avenue(box: Block, foliage: T.Material, glass: T.Material) {
  function tree(
    x: number,
    z: number,
    y: number,
    h: number,
    w: number,
    a: number,
  ) {
    const high = y + h + 0.99;
    box(x, y + h * 0.38, z, 0.184, h * 0.79, 0.19, 0x564434, undefined, a);
    for (let i = 0; i < 3; i++) {
      const angle = a + i * 2.094;
      const dx = Math.cos(angle),
        dz = -Math.sin(angle);
      box(
        x + dx * 0.29,
        y + h * 0.68,
        z + dz * 0.29,
        0.101,
        h * 0.45,
        0.117,
        0x685240,
        undefined,
        angle,
        -0.51,
      );
      for (let k = 0; k < 2; k++) {
        const radius = w * (k ? 0.12 : 0.237);
        box(
          x + dx * radius,
          high + (k ? 0.49 : -0.46) + 0.33 * Math.sin(angle * 5),
          z + dz * radius,
          w * (k ? 0.78 : 0.72),
          w * 0.69,
          1,
          i === 1 ? 0xafcda3 : 0xdde180,
          foliage,
          angle + k * 0.72,
          k ? 0.36 : -0.24,
        );
      }
    }
  }
  function apartments(x: number, z: number) {
    const s = z === -128 ? 1 : -1;
    const floorCount = 3 + (Math.abs((x + z) / 32) % 4);
    const facade = (x / 32) % 2 === 0 ? 0xead3ac : 0xb47150;
    const awning = (x / 32) % 2 === 0 ? 0x963720 : 0x165452;
    const iron = 0x242a32;
    box(x, 3, z, 20, 4, 13, 0xb7a38e, glass);
    box(
      x,
      5 + floorCount * 1.56,
      z,
      19.5,
      3.12 * floorCount,
      14,
      0xb69381,
      glass,
    );
    for (let i = 0; i <= floorCount; i++) {
      const y = 5 + i * 3.12;
      box(x, y, z, 20.1, 0.33, 16.24, facade);
      for (const side of [-1, 1]) {
        box(x, y + 0.54, z + side * 8, 19.8, 0.74, 0.101, 0x42555b);
        box(x, y + 0.94, z + side * 8, 20, 0.065, 0.123, iron);
      }
      if (i < floorCount)
        for (let j = -2; j <= 2; j++) {
          box(x + j * 4.72, y + 1.56, z + s * 7.42, 0.28, 3.12, 1.28, facade);
          if ((j + i) % 2 === 0)
            box(
              x + j * 4.12,
              y + 0.91,
              z + s * 7.85,
              2.45,
              0.68,
              1,
              0xc3d591,
              foliage,
            );
        }
    }
    for (const side of [-1, 1]) {
      const center = x + side * 5;
      for (let j = -7; j <= 7; j++) {
        box(
          center + j * 0.55,
          4.17,
          z + s * 7.51,
          0.551,
          0.16,
          2.12,
          j % 2 === 0 ? awning : 0xfce4bc,
        );
        box(
          center + j * 0.55,
          3.96,
          z + s * 8.54,
          0.551,
          0.35,
          0.09,
          j % 2 === 0 ? awning : 0xfce4bc,
        );
      }
      for (let j = -2; j <= 2; j++)
        box(center + j * 1.98, 2.74, z + s * 6.51, 0.087, 3.36, 0.107, iron);
      for (let j = -1; j <= 1; j++) {
        const a = center + j * 2.63,
          b = z + s * 8.32;
        box(a, 1.82, b, 0.84, 0.067, 0.77, 0xc99669);
        box(a, 1.44, b, 0.1, 0.73, 0.1, iron);
        box(a, 1.887, b, 0.16, 0.115, 0.16, 0xfff0de);
        for (const q of [-1, 1]) {
          box(a + q * 0.723, 1.52, b, 0.442, 0.076, 0.47, 0xbf6b35);
          box(a + q * 0.931, 1.745, b, 0.062, 0.458, 0.46, 0xc68c54);
          for (const u of [-1, 1])
            box(a + q * 0.723, 1.3, b + u * 0.18, 0.4, 0.43, 0.051, iron);
        }
      }
    }
    for (let j = -1; j <= 1; j++) {
      const a = x + j * 8.65,
        b = z + s * 11.27;
      box(a, 1.28, b, 2.9, 0.45, 1, facade);
      for (let k = -1; k <= 1; k++)
        box(a + k * 0.92, 1.77, b, 1.68, 1.08, 1, 0xbac576, foliage, k * 0.61);
    }
    if (s < 0)
      for (let j = 0; j < 4; j++)
        tree(
          x - 10 + j * 6,
          z - 11.35,
          1.08,
          3.52 + 0.59 * Math.sin(j + x),
          5.35,
          j * 1.31,
        );
  }
  return { tree, apartments };
}

// Folded cordyline blades and heliconia spikes, repeated at the quay and cafés.
export function planting(site: T.Object3D) {
  const vertices: number[] = [],
    colors: number[] = [];
  let seed = 103;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function triangle(
    a: number[],
    b: number[],
    c: number[],
    color: number,
    light: number,
  ) {
    vertices.push(...a, ...b, ...c);
    const t = new T.Color(color).multiplyScalar(light);
    for (const v of [0.6, 0.85, 1]) colors.push(t.r * v, t.g * v, t.b * v);
  }
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.4,
      l = 0.39 + random() * 0.39,
      w = 0.03 + random() * 0.057,
      r = 0.14 + random() * 0.37;
    const point = (d: number, y: number, u = 0) => [
      d * Math.cos(angle) - u * Math.sin(angle),
      y,
      d * Math.sin(angle) + u * Math.cos(angle),
    ];
    const base = point(0, 0),
      mid = point(r * 0.49, l * 0.83),
      end = point(r, l * (0.63 + random() * 0.56));
    const color = [0x6f943b, 0x8f9b2d, 0x2c663d, 0x526d30][i % 4];
    for (const s of [-1, 1]) {
      const edge = point(r * 0.46, l * 0.79, s * w);
      triangle(base, edge, mid, color, 1 + s * 0.27);
      triangle(mid, edge, end, color, 1 + s * 0.27);
    }
    if (i % 6 === 0) {
      const tip = point(r * 0.37, l + 0.26);
      triangle(base, point(0.02, 0.05, 0.02), tip, 0x788924, 1);
      for (let j = 0; j < 4; j++)
        triangle(
          point(r * 0.37, l + 0.08 + j * 0.04),
          point(r * 0.37, l + 0.16 + j * 0.036, 0.039),
          point(r * 0.63, l + 0.154 + j * 0.055, j % 2 ? 0.073 : -0.06),
          j < 2 ? 0xe33716 : 0xff9931,
          1.45,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  for (const waterfront of [true, false]) {
    const m = new T.InstancedMesh(
      g,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      waterfront ? 96 : 72,
    );
    const o = new T.Object3D();
    m.count = 0;
    function place(x: number, y: number, z: number) {
      o.scale.setScalar(0.8 + random() * 0.43);
      o.position.set(x, y, z);
      o.rotation.y = random() * 6.28;
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    }
    for (const s of [-1, 1]) {
      if (waterfront) {
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 8; j++)
            place(
              s * (5 + i * 7.15) - 1.94 + j * 0.55,
              1.87 + random() * 0.29,
              -108.82 + (j % 2 ? 0.47 : -0.47),
            );
      } else
        for (let x = 224; x <= 320; x += 32)
          for (let j = -1; j <= 1; j++)
            for (let k = -1; k <= 1; k++)
              place(x + j * 8.65 + k * 0.87, 1.76, -112 + s * 4.73);
    }
    m.receiveShadow = true;
    m.computeBoundingSphere();
    site.add(m);
  }
}
