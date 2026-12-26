import * as T from "three";
import type { Solid } from "./free.ts";

export const downtownStart = { x: 36, y: 110, z: 24, yaw: 0.54 };
type Box = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tint: number,
  material?: T.Material,
  rotate?: number,
  lean?: number,
  round?: boolean,
) => void;
type Use = "exchange" | "spire" | "garden" | "arc" | "loft" | "office";
const landmarks = new Map<string, [Use, number]>([
  ["-64,-128", ["arc", 73]],
  ["-64,-96", ["garden", 48]],
  ["-32,-160", ["garden", 36]],
  ["-32,-192", ["loft", 27]],
  ["0,-192", ["exchange", 32]],
  ["-32,-224", ["spire", 79]],
  ["0,-224", ["garden", 47]],
  ["64,-128", ["loft", 27]],
  ["64,-160", ["arc", 39]],
  ["96,-128", ["garden", 55]],
  ["96,-192", ["garden", 37]],
  ["96,0", ["loft", 62]],
  ["128,-32", ["garden", 52]],
  ["160,-32", ["loft", 41]],
  ["128,-96", ["arc", 77]],
  ["128,-128", ["exchange", 96]],
  ["128,-160", ["spire", 124]],
  ["160,-160", ["garden", 90]],
  ["192,-128", ["office", 107]],
  ["192,-192", ["loft", 45]],
  ["96,-320", ["spire", 123]],
  ["192,-288", ["arc", 94]],
  ["288,-192", ["spire", 114]],
]);

export function design(x: number, z: number, top: number) {
  const id =
    Math.abs(Math.imul(x / 32, 73856093) ^ Math.imul(z / 32, 19349663)) >>> 0;
  const named = landmarks.get(x + "," + z);
  const use: Use =
    named?.[0] ??
    (id % 6 === 0
      ? "garden"
      : id % 5 === 0
        ? "loft"
        : top > 68 && id % 7 === 1
          ? "exchange"
          : "office");
  return { id, use, top: named?.[1] ?? top, landmark: !!named };
}

export function district(
  box: Box,
  glass: T.Material,
  plant: (x: number, z: number, y: number, size: number) => void,
  solids?: Solid[],
) {
  const lamp = new T.MeshBasicMaterial(),
    slate = 0x263543,
    stone = 0xd2c7b6,
    brass = 0xb88350;
  const colors = [0x659db5, 0xb2c3cb, 0x66818c, 0x577d93, 0xabbab3, 0xa0907b];
  const trim = [0x465866, 0xababa3, 0xd9ccb5, 0x414953, 0x786253];
  function garden(x: number, y: number, z: number, w: number, d: number) {
    box(x, y + 0.11, z, w, 0.22, d, 0x554d41);
    box(x, y + 0.24, z, w - 0.14, 0.12, d - 0.14, 0x465936);
    const n = Math.min(6, Math.ceil(w / 2));
    for (let i = 0; i < n; i++) {
      const a = x + w * ((i + 0.5) / n - 0.5);
      plant(a, z, y + 0.23, 0.72 + 0.46 * Math.abs(Math.sin(a * 35 + z)));
    }
  }
  function roof(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    seed: number,
    green: boolean,
  ) {
    // Service screens, intake grilles and paired condenser fans.
    const a = x - w * 0.18,
      b = z - d * 0.18;
    if (green && seed % 3 !== 0) {
      const depth = d * 0.46;
      solids?.push({ x, z, w: w * 0.66, d: depth, top: y + 2.85, bottom: y });
      box(x, y + 0.08, z, w * 0.74, 0.16, depth, 0xa37452);
      for (const s of [-1, 1]) {
        garden(x, y, z + s * d * 0.34, w * 0.78, 1.05);
        for (const q of [-1, 1])
          box(
            x + s * w * 0.26,
            y + 1.38,
            z + q * depth * 0.37,
            0.14,
            2.7,
            0.14,
            slate,
          );
      }
      for (let i = -6; i <= 6; i++)
        box(x + i * w * 0.052, y + 2.75, z, 0.26, 0.16, depth, 0x946540);
      for (const s of [-1, 1])
        box(x, y + 0.45, z + s * depth * 0.28, w * 0.41, 0.56, 0.8, stone);
      return;
    }
    solids?.push(
      { x: a, z: b, w: w * 0.44, d: d * 0.32, top: y + 1.6, bottom: y },
      {
        x: x + w * 0.26,
        z: z - d * 0.27 + 1.72,
        w: 2.34,
        d: 5,
        top: y + 1,
        bottom: y,
      },
    );
    box(a, y + 0.76, b, w * 0.43, 1.5, d * 0.31, 0x565a5e);
    box(a, y + 1.53, b, w * 0.44, 0.14, d * 0.32, 0xa69e90);
    for (const s of [-1, 1]) {
      box(a, y + 0.83, b + s * d * 0.157, w * 0.36, 0.78, 0.09, 0x232e33);
      for (let j = 0; j < 3; j++)
        box(
          a,
          y + 0.54 + j * 0.26,
          b + s * d * 0.164,
          w * 0.38,
          0.047,
          0.14,
          0x82837d,
        );
    }
    for (let j = 0; j < 3; j++) {
      const u = x + w * 0.26,
        v = z - d * 0.27 + 1.72 * j;
      box(u, y + 0.48, v, 2.32, 0.9, 1.54, 0x898984);
      box(u, y + 0.98, v, 2.34, 0.12, 1.57, 0xb7b2ab);
      for (const s of [-1, 1])
        box(
          u + s * 0.56,
          y + 1.06,
          v,
          0.86,
          0.06,
          0.86,
          0x263039,
          undefined,
          0,
          0,
          true,
        );
    }
    if (green) {
      garden(x, y, z + d * 0.34, w * 0.81, 1.24);
      box(x, y + 0.06, z + d * 0.16, w * 0.67, 0.11, 1.92, 0xb38b69);
      for (let i = -1; i <= 1; i++)
        box(x + i * 2.7, y + 0.32, z + d * 0.16, 1.9, 0.46, 0.71, stone);
    } else {
      for (let i = 0; i < 3; i++)
        box(
          x,
          y + 0.35,
          z + d * 0.14 + i * 1.34,
          w * 0.72,
          0.12,
          1.18,
          0x243748,
        );
      for (let i = -2; i <= 2; i++)
        box(
          x + i * w * 0.13,
          y + 0.422,
          z + d * 0.14 + 1.34,
          0.035,
          0.025,
          3.94,
          0x929ba2,
        );
    }
    if (seed % 3 === 0) box(a, y + 2.54, b, 0.065, 2.1, 0.065, slate);
  }
  // A recessed landing deck gives the exchange a recognizable aerial profile.
  function landing(x: number, y: number, z: number, w: number, d: number) {
    const r = Math.min(w, d) * 0.435;
    box(x, y + 0.13, z, w - 0.4, 0.26, d - 0.4, 0x293741);
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        c = Math.cos(a),
        s = Math.sin(a);
      box(
        x + c * r,
        y + 0.275,
        z + s * r,
        r * 0.133,
        0.025,
        0.145,
        0xf2bd52,
        undefined,
        -a - Math.PI / 2,
      );
      if (i % 6 === 0)
        box(
          x + c * r * 1.085,
          y + 0.32,
          z + s * r * 1.085,
          0.19,
          0.09,
          0.19,
          0x60ffbb,
          lamp,
        );
    }
    for (const side of [-1, 1]) {
      box(x + side * r * 0.23, y + 0.279, z, 0.54, 0.029, r * 0.84, 0xf5f0dc);
      for (let j = -2; j <= 2; j++) {
        box(
          x + side * (w / 2 - 0.38),
          y + 0.36,
          z + j * d * 0.195,
          0.22,
          0.22,
          1.45,
          slate,
        );
        box(
          x + side * (w / 2 - 0.38),
          y + 0.486,
          z + j * d * 0.195,
          0.18,
          0.037,
          0.91,
          0xffb55a,
          lamp,
        );
      }
    }
    box(x, y + 0.28, z, r * 0.46, 0.03, 0.48, 0xf5f0dc);
  }
  function tower(
    x: number,
    z: number,
    w: number,
    d: number,
    height: number,
    near: boolean,
  ) {
    const { use, id, top, landmark } = design(x, z, height + 4);
    const detail = near || landmark;
    const tint = colors[id % colors.length];
    const accent = trim[(id >>> 4) % trim.length];
    const residential = use === "garden" || use === "loft";
    const h = top - 5;
    // Double-height glazed lobby and setback plaza.
    box(x, 3, z, 21, 4, 20, 0xa6a49b, glass);
    box(x, 5, z, 21.5, 0.34, 20.5, residential ? stone : accent);
    if (detail) {
      for (const s of [-1, 1]) {
        box(x, 4.26, z + s * 10.57, 8.6, 0.24, 2.65, slate);
        box(x, 4.19, z + s * 11.91, 8.46, 0.066, 0.046, 0xffd08d, lamp);
        for (const q of [-1, 1]) {
          box(x + q * 3.8, 2.68, z + s * 11.42, 0.14, 3.15, 0.14, brass);
          box(x + q * 10.42, 3, z + s * 9.92, 0.46, 4, 0.46, accent);
        }
      }
    }
    if (use === "arc") {
      const r = Math.min(w, d) + 0.8;
      box(x, 5 + h / 2, z, r, h, r, 0x6799a5, glass, 0, 0, true);
      const n = Math.round(h / 3.4);
      for (let i = 1; i <= n; i++) {
        const level = 5 + (h * i) / n;
        box(
          x,
          level,
          z,
          r + 0.74,
          0.25,
          r + 0.74,
          stone,
          undefined,
          0,
          0,
          true,
        );
        if (i % 4 === 0)
          box(
            x,
            level - 0.24,
            z,
            r + 0.14,
            0.25,
            r + 0.14,
            brass,
            undefined,
            0,
            0,
            true,
          );
      }
      solids?.push({
        x,
        z,
        w: r * 0.74,
        d: r * 0.74,
        top: top + 2.67,
        bottom: top,
        round: true,
      });
      box(
        x,
        top + 1.25,
        z,
        r * 0.74,
        2.5,
        r * 0.74,
        slate,
        undefined,
        0,
        0,
        true,
      );
      box(
        x,
        top + 2.58,
        z,
        r * 0.78,
        0.18,
        r * 0.78,
        0xffd299,
        lamp,
        0,
        0,
        true,
      );
      roof(x, top + 2.67, z, r * 0.63, r * 0.62, id, false);
      return;
    }
    if (use === "spire") {
      // Three interlocked shafts step back independently into a lantern.
      for (let k = -1; k <= 1; k++) {
        const rise = h * (k === 0 ? 1 : k < 0 ? 0.79 : 0.9);
        const a = x + k * w * 0.329,
          depth = d * (k === 0 ? 1 : 0.83);
        box(a, 5 + rise / 2, z, w * 0.335, rise, depth, 0x659eb8, glass);
        for (const s of [-1, 1]) {
          for (const q of [-1, 1])
            box(
              a + q * w * 0.158,
              5 + rise / 2,
              z + s * depth * 0.5,
              0.22,
              rise,
              0.35,
              0x9c927d,
            );
          box(
            a,
            5 + rise / 2,
            z + s * (depth * 0.5 + 0.035),
            0.105,
            rise,
            0.12,
            0xffda99,
            lamp,
          );
          box(
            a,
            5 + rise - 0.8,
            z + s * depth * 0.5,
            w * 0.317,
            1.73,
            0.16,
            slate,
          );
          box(
            a,
            5 + rise - 0.12,
            z + s * (depth * 0.5 + 0.09),
            w * 0.31,
            0.085,
            0.05,
            0xffc988,
            lamp,
          );
        }
        box(a, 5 + rise, z, w * 0.35, 0.32, depth + 0.55, stone);
      }
      solids?.push({ x, z, w: 4, d: d * 0.76, top: top + 6, bottom: top });
      for (let i = -2; i <= 2; i++) {
        const fin = 5.4 + i * 1.18;
        box(x + i * 0.87, top + fin / 2, z, 0.24, fin, d * 0.76, brass);
        box(
          x + i * 0.87,
          top + fin / 2,
          z + d * 0.382,
          0.094,
          fin,
          0.085,
          0xffd09c,
          lamp,
        );
      }
      box(x, top + 7, z, 0.26, 14, 0.26, slate);
      box(x, top + 14, z, 0.25, 0.23, 0.25, 0xff533a, lamp);
      return;
    }
    if (use === "exchange") {
      box(x, 5 + h / 2, z, w, h, d, 0x577a94, glass);
      const bays = Math.max(2, Math.round(h / 15));
      for (const side of [-1, 1]) {
        for (const dir of [-1, 1]) {
          box(
            x + side * w * 0.493,
            5 + h / 2,
            z + dir * d * 0.49,
            0.6,
            h,
            0.6,
            stone,
          );
        }
        for (let i = 0; i < bays; i++) {
          const y = 5 + (h * (i + 0.5)) / bays,
            dx = w * 0.96,
            dy = h / bays;
          box(
            x,
            y,
            z + side * (d / 2 + 0.21),
            Math.hypot(dx, dy),
            0.31,
            0.36,
            0xb2a48e,
            undefined,
            0,
            (i % 2 ? 1 : -1) * side * Math.atan2(dy, dx),
          );
          box(x + side * (w / 2 + 0.14), y + dy / 2, z, 0.35, 0.54, d, slate);
        }
      }
      box(x, top + 0.36, z, w + 0.52, 0.75, d + 0.5, slate);
      box(x, top + 0.8, z, w + 0.39, 0.1, d + 0.39, 0xffcf87, lamp);
      if (x === 128 && z === -128) landing(x, top + 0.87, z, w, d);
      else if (detail) roof(x, top + 0.87, z, w, d, id, false);
      return;
    }
    if (residential) {
      const levels = Math.max(3, Math.round(h / 3.3));
      const step = h / levels,
        split = levels - Math.max(1, Math.floor(levels * 0.22));
      const retreat = use === "garden" ? 3 : 1.7;
      box(x, 5 + (step * split) / 2, z, w, step * split, d, 0x8a999a, glass);
      box(
        x,
        5 + (step * (levels + split)) / 2,
        z - retreat / 2,
        w - 2,
        step * (levels - split),
        d - retreat,
        0x89989b,
        glass,
      );
      const finish = use === "garden" ? stone : 0x9e6e51;
      for (let i = 1; i <= levels; i++) {
        const y = 5 + step * i,
          upper = i > split,
          width = upper ? w - 2 : w,
          depth = upper ? d - retreat : d;
        const b = upper ? z - retreat / 2 : z;
        box(x, y, b, width + 1.14, 0.24, depth + 1.68, finish);
        if (!detail) continue;
        for (const s of [-1, 1]) {
          const edge = b + s * (depth * 0.5 + 0.79);
          box(x, y + 0.43, edge, width + 0.94, 0.64, 0.074, 0x44555a);
          box(x, y + 0.81, edge, width + 1, 0.061, 0.092, 0xbcb9ab);
          if (i % 3 === 0 && i < levels) {
            const a = x + (i % 2 ? 1 : -1) * width * 0.22;
            box(a, y + 0.72, edge, width * 0.34, 0.57, 0.59, 0x465a34);
            plant(a, edge, y + 0.69, 1.02);
          }
        }
      }
      if (detail) {
        garden(x, 5 + step * split, z + d / 2 - 1, w * 0.86, 1.14);
        for (const sign of [-1, 1])
          box(
            x + sign * w * 0.43,
            5 + (step * split) / 2,
            z + d * 0.5 + 0.46,
            0.33,
            step * split,
            0.84,
            finish,
          );
        roof(x, top + 0.12, z - retreat / 2, w - 2, d - retreat, id, true);
      }
      return;
    }
    box(x, 5 + h / 2, z, w, h, d, tint, glass);
    box(x, top, z, w + 0.36, 0.41, d + 0.36, accent);
    if (detail) {
      const spacing = id % 2 === 0 ? 3 : 5;
      for (const s of [-1, 1]) {
        for (let i = 0; i <= spacing; i++) {
          box(
            x + w * (i / spacing - 0.5),
            5 + h / 2,
            z + (s * d) / 2,
            0.17,
            h,
            0.43,
            accent,
          );
          box(
            x + (s * w) / 2,
            5 + h / 2,
            z + d * (i / spacing - 0.5),
            0.43,
            h,
            0.17,
            accent,
          );
        }
      }
      for (let i = 1; i < 4; i++)
        box(x, 5 + h * 0.25 * i, z, w + 0.7, 0.48, d + 0.7, slate);
      if (landmark) {
        for (const side of [-1, 1])
          for (let i = 0; i <= 12; i++) {
            const a = x + w * (i / 12 - 0.5);
            const y = top + 1.7 + 2.5 * Math.cos((i * Math.PI) / 12);
            box(
              a,
              (y + 5) / 2,
              z + side * (d * 0.5 + 0.31),
              0.14,
              y - 5,
              0.61,
              0xb59469,
            );
            box(
              a,
              y - 0.8,
              z + side * (d * 0.5 + 0.63),
              0.055,
              1.6,
              0.04,
              0xffdc8b,
              lamp,
            );
          }
      }
      roof(x, top + 0.21, z, w, d, id, false);
    } else {
      solids?.push({
        x,
        z,
        w: w * 0.48,
        d: d * 0.43,
        top: top + 2,
        bottom: top,
      });
      box(x, top + 1, z, w * 0.48, 2, d * 0.43, 0x555967);
    }
  }
  return { tower, roof };
}
