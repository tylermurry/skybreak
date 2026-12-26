import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Cross sections are [longitudinal station, half-width, height, vertical center].
type Station = [number, number, number, number];
export function airframe() {
  const root = new T.Group();
  const ivory = 0xf6eddb,
    slate = 0x243047,
    orange = 0xff4c08,
    edge = 0x929999;
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
    g.translate(x, y, z);
    const a = g.index ? g.toNonIndexed() : g;
    a.deleteAttribute("uv");
    const rgb = new T.Color(color),
      colors = [];
    for (let i = 0; i < a.attributes.position.count; i++)
      colors.push(rgb.r, rgb.g, rgb.b);
    a.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(a);
  }
  function body(sections: Station[], color: number, x = 0) {
    const vertices: number[] = [],
      indices: number[] = [];
    const n = 16;
    sections.forEach(([z, w, h, y], i) => {
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n;
        vertices.push(x + w * Math.cos(a), y + h * Math.sin(a), z);
        const u = i * n + j,
          v = i * n + ((j + 1) % n);
        if (i) indices.push(u - n, v - n, u, v - n, v, u);
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(vertices, 3),
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(geometry, color);
  }
  body(
    [
      [-3.8, 0.012, 0.01, 0],
      [-2.34, 0.32, 0.24, 0.02],
      [-1.12, 0.61, 0.42, 0.02],
      [0.4, 0.81, 0.47, 0],
      [1.54, 0.65, 0.33, 0.03],
      [2.53, 0.19, 0.16, 0.01],
      [2.68, 0.08, 0.02, 0],
    ],
    ivory,
  );
  body(
    [
      [-2.53, 0.025, 0.03, 0.19],
      [-1.69, 0.31, 0.25, 0.34],
      [-0.86, 0.42, 0.31, 0.4],
      [-0.2, 0.31, 0.18, 0.43],
      [0.22, 0.04, 0.03, 0.46],
    ],
    slate,
  );
  body(
    [
      [-2.31, 0.04, 0.04, 0.24],
      [-1.6, 0.27, 0.23, 0.39],
      [-0.87, 0.36, 0.28, 0.45],
      [-0.29, 0.23, 0.17, 0.46],
      [-0.1, 0.04, 0.03, 0.48],
    ],
    0x32576a,
  );
  for (const s of [-1, 1]) {
    function plate(
      coords: number[][],
      color: number,
      y: number,
      thickness = 0.035,
      base = 0,
      roll = 0,
    ) {
      const shape = new T.Shape(
        coords.map(([a, b]) => new T.Vector2(a * s, -b)),
      );
      const geo = new T.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: false,
      });
      geo.rotateX(-Math.PI / 2);
      geo.rotateZ(s * roll);
      add(geo, color, s * base, y);
    }
    plate(
      [
        [0.28, -2.35],
        [1.12, -1.04],
        [3.82, 1.38],
        [3.75, 1.76],
        [1.38, 1.42],
        [0.37, 2.08],
      ],
      ivory,
      0,
      0.105,
    );
    plate(
      [
        [1.28, 0.18],
        [2.9, 1.24],
        [1.14, 1.03],
      ],
      0xbfc0b8,
      0.112,
    );
    plate(
      [
        [1.1, 1.13],
        [3.14, 1.42],
        [3.13, 1.49],
        [1.1, 1.23],
      ],
      slate,
      0.115,
    );
    plate(
      [
        [2.85, 0.54],
        [3.62, 1.24],
        [3.58, 1.76],
        [2.85, 1.63],
      ],
      orange,
      0.118,
    );
    plate(
      [
        [2.62, 0.37],
        [2.71, 0.45],
        [2.71, 1.56],
        [2.62, 1.54],
      ],
      orange,
      0.118,
    );
    plate(
      [
        [0.57, 1.29],
        [2.04, 2.34],
        [1.75, 2.75],
        [0.47, 2.24],
      ],
      ivory,
      0.08,
      0.066,
    );
    plate(
      [
        [1.71, 2.16],
        [2.05, 2.34],
        [1.77, 2.73],
        [1.52, 2.63],
      ],
      slate,
      0.152,
    );
    // Inset control surfaces, serrated access panels and spine markings.
    plate(
      [
        [1.17, -0.86],
        [2.46, 0.31],
        [2.46, 0.39],
        [1.17, -0.76],
      ],
      edge,
      0.122,
    );
    plate(
      [
        [1.22, -0.57],
        [1.81, -0.09],
        [1.81, 0.27],
        [1.22, -0.06],
      ],
      slate,
      0.126,
    );
    for (let j = 0; j < 4; j++)
      plate(
        [
          [1.24, -0.52 + j * 0.115],
          [1.74, -0.11 + j * 0.098],
          [1.74, -0.07 + j * 0.098],
          [1.24, -0.47 + j * 0.115],
        ],
        edge,
        0.129,
      );
    plate(
      [
        [1.34, 0.36],
        [1.86, 0.69],
        [1.84, 0.79],
        [1.34, 0.48],
      ],
      orange,
      0.145,
    );
    plate(
      [
        [1.42, 1.3],
        [1.53, 1.31],
        [1.51, 1.76],
        [1.4, 1.7],
      ],
      edge,
      0.125,
    );
    for (let j = 0; j < 6; j++)
      add(
        new T.BoxGeometry(0.18, 0.025, 0.047),
        slate,
        s * 0.22,
        0.46 - j * 0.007,
        0.54 + j * 0.104,
      );
    add(new T.BoxGeometry(0.067, 0.023, 0.61), orange, s * 0.085, 0.468, 0.71);
    const x = 0.81 * s;
    body(
      [
        [-1.4, 0.06, 0.04, 0.02],
        [-0.69, 0.41, 0.25, 0.04],
        [0.63, 0.47, 0.41, 0.04],
        [1.56, 0.38, 0.34, 0.03],
        [2.08, 0.34, 0.3, 0],
      ],
      ivory,
      x,
    );
    for (let i = 0; i < 5; i++)
      add(
        new T.BoxGeometry(0.28, 0.026, 0.055),
        slate,
        x,
        0.435 + i * 0.004,
        0.41 + i * 0.075,
      );
    for (let i = 0; i < 4; i++)
      body(
        [
          [1.65 + i * 0.15, 0.39 - i * 0.017, 0.34 - i * 0.011, 0],
          [1.8 + i * 0.15, 0.36 - i * 0.018, 0.32 - i * 0.01, 0],
        ],
        i % 2 ? slate : edge,
        x,
      );
    plate(
      [
        [0, 0.5],
        [1.2, 1.74],
        [1.08, 2.17],
        [0, 1.89],
      ],
      ivory,
      0.24,
      0.084,
      0.91,
      1.07,
    );
    plate(
      [
        [0.72, 1.21],
        [1.22, 1.73],
        [1.1, 2.18],
        [0.71, 2.07],
      ],
      orange,
      0.24,
      0.091,
      0.91,
      1.07,
    );
    plate(
      [
        [0.28, 1.1],
        [0.65, 1.5],
        [0.65, 2.06],
        [0.28, 1.95],
      ],
      slate,
      0.24,
      0.09,
      0.91,
      1.07,
    );
    const exhaust = new T.Mesh(
      new T.ConeGeometry(0.209, 0.86, 12).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x88efff }),
    );
    exhaust.name = "plume";
    exhaust.position.set(x, 0, 2.51);
    root.add(exhaust);
    const nozzle = new T.Mesh(
      new T.CircleGeometry(0.3, 20),
      new T.MeshBasicMaterial({ color: 0x208dff }),
    );
    nozzle.position.set(x, 0, 2.26);
    root.add(nozzle);
  }
  const shell = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.23,
      roughness: 0.35,
      side: T.DoubleSide,
    }),
  );
  root.add(shell);
  root.scale.setScalar(0.92);
  return root;
}
