import * as T from "three";
import { sample } from "./flight.ts";
import { barriers } from "./encounters.ts";
import {
  aimGuide,
  playerRadius,
  enemyRadius,
  type Point,
  type Battle,
} from "./combat.ts";

// Reuse meshes between volleys. Each group is placed in the local frame at its own rail distance.
export function combatView(city: T.Group) {
  const box = new T.BoxGeometry(),
    orb = new T.IcosahedronGeometry(1),
    ring = new T.TorusGeometry(1, 0.065, 6, 28);
  const colors = new Map<number, T.MeshBasicMaterial>();
  function part(
    g: T.Group,
    geo: T.BufferGeometry,
    color: number,
    w: number,
    h: number,
    d: number,
    x = 0,
    y = 0,
    z = 0,
  ) {
    if (!colors.has(color))
      colors.set(color, new T.MeshBasicMaterial({ color }));
    const mesh = new T.Mesh(geo, colors.get(color));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  }
  function drone() {
    const g = new T.Group();
    part(g, orb, 0x1e2141, 1.25, 0.78, 1.4);
    part(g, orb, 0xff1947, 0.69, 0.49, 0.4, 0, 0, 1.16);
    for (const side of [-1, 1]) {
      part(g, box, 0x302d4d, 1.8, 0.38, 1, side * 1.45, 0, 0).rotation.z =
        side * 0.3;
      part(g, box, 0xc41141, 0.52, 0.8, 1.9, side * 2.22, 0.25, 0).rotation.x =
        0.24;
      part(g, box, 0xffcc73, 0.27, 0.16, 0.32, side * 2.22, 0.25, 1);
    }
    part(g, ring, 0xff2359, 1.6, 1.6, 1);
    return g;
  }
  // Markers share the shot plane, so horizontal and vertical offsets are
  // meaningful even when the horizon and the road curve away from each other.
  function sight(color: number) {
    const g = new T.Group();
    part(g, ring, 0x083647, 1.07, 1.07, 1);
    part(g, ring, color, 0.92, 0.92, 1, 0, 0, 0.05);
    for (const side of [-1, 1]) {
      part(g, box, color, 0.58, 0.13, 0.13, side * 1.1, 0, 0.09);
      part(g, box, color, 0.13, 0.58, 0.13, 0, side * 1.1, 0.09);
    }
    part(g, orb, color, 0.12, 0.12, 0.12);
    return g;
  }
  const shapes = {
    sight: () => sight(0x00ffff),
    onTarget: () => sight(0x78ff38),
    guide: () => {
      const g = new T.Group();
      part(g, orb, 0xe3ffff, 0.105, 0.105, 0.105);
      return g;
    },
    lead: () => {
      const g = new T.Group();
      for (const sign of [-1, 1]) {
        part(g, box, 0xffda62, 1.25, 0.15, 0.1, 0, sign * 1.25, 0);
        part(g, box, 0xffda62, 0.15, 1.25, 0.1, sign * 1.25, 0, 0);
      }
      return g;
    },
    drone,
    gun: () => {
      const g = new T.Group();
      part(g, box, 0x00efff, 0.21, 0.21, 2.6);
      return g;
    },
    missile: () => {
      const g = new T.Group();
      part(g, orb, 0xffab08, 0.35, 0.35, 1.45);
      part(g, orb, 0xfff9c1, 0.21, 0.21, 1.8, 0, 0, 1);
      return g;
    },
    hostile: () => {
      const g = new T.Group();
      part(g, orb, 0xff004a, 0.51, 0.51, 0.65);
      part(g, orb, 0xfff9aa, 0.28, 0.28, 0.28, 0, 0, 0.48);
      part(g, ring, 0xa60037, 0.56, 0.56, 0.56);
      return g;
    },
    impact: () => {
      const g = new T.Group();
      part(g, ring, 0xff1856, 1, 1, 1);
      return g;
    },
    bounds: () => {
      const g = new T.Group();
      part(g, ring, 0x77ff40, 1, 1, 1);
      return g;
    },
    burst: () => {
      const g = new T.Group();
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        part(
          g,
          orb,
          i % 2 ? 0xff7112 : 0xffee92,
          0.26,
          0.16,
          0.23,
          Math.cos(a),
          Math.sin(a),
          Math.sin(i),
        );
      }
      return g;
    },
  };
  type Kind = keyof typeof shapes;
  const pools = new Map<Kind, T.Group[]>();
  const counts = new Map<Kind, number>();
  let distance = 0;
  function place(kind: Kind, p: Point, size = 1) {
    const pool = pools.get(kind) ?? [];
    pools.set(kind, pool);
    const index = counts.get(kind) ?? 0;
    counts.set(kind, index + 1);
    if (!pool[index]) {
      pool.push(shapes[kind]());
      city.add(pool[index]);
    }
    const g = pool[index],
      frame = sample(distance + p.depth);
    g.visible = true;
    g.quaternion.copy(frame.rotation);
    g.position.copy(frame.position);
    g.translateX(p.x);
    g.translateY(p.y);
    g.scale.setScalar(size);
    return g;
  }
  const gates = barriers.map((b) => {
    const g = new T.Group(),
      frame = sample(b.at);
    city.add(g);
    g.position.copy(frame.position);
    g.quaternion.copy(frame.rotation);
    g.translateX(b.x);
    g.translateY(b.y);
    part(g, box, 0x23334c, b.w, b.h, 1.1);
    for (const s of [-1, 1]) {
      part(g, box, 0xff5424, b.w, 0.22, 0.12, 0, s * (b.h / 2 - 0.14), 0.6);
      part(g, box, 0xff5424, 0.22, b.h, 0.12, s * (b.w / 2 - 0.14), 0, 0.6);
    }
    for (let x = -b.w / 2 + 1; x < b.w / 2; x += 2) {
      part(g, box, 0x475569, 1.76, b.h - 0.85, 0.1, x, 0, 0.6);
    }
    // Painted chevrons point toward the opening.
    const arrows = new T.Group();
    g.add(arrows);
    arrows.rotation.z = Math.atan2(-b.y, -b.x);
    for (const x of [-1, 1])
      for (const s of [-1, 1]) {
        part(arrows, box, 0xffbf31, 2, 0.5, 0.12, x, s * 0.66, 0.8).rotation.z =
          -s * 0.8;
      }
    return g;
  });
  return (s: Battle, debug: boolean) => {
    counts.clear();
    distance = s.player.distance;
    gates.forEach((g, i) => {
      const d = barriers[i].at - distance;
      g.visible = d >= 0 && d < 100;
    });
    for (const e of s.enemies) {
      const model = place("drone", e);
      model.rotateZ(0.23 * Math.cos(e.age * 1.7));
      model.children[1].visible = e.flash <= 0;
      model.children.at(-1)!.visible = e.next - e.age < 0.48 && e.depth > 19;
      if (debug) place("bounds", e, enemyRadius);
    }
    const aim = aimGuide(s);
    if (aim && s.hull) {
      const { point, offset, aligned } = aim;
      // Keep the sight on the viewer side of the drone's nose.
      const depth = Math.max(0, point.depth - 1.9);
      const { x, y } = s.player;
      place(aligned ? "onTarget" : "sight", {
        x: aligned ? point.x : x,
        y: aligned ? point.y : y,
        depth,
      });
      if (!aligned) {
        place("lead", { x: point.x, y: point.y, depth }).rotateZ(Math.PI / 4);
        for (let i = 1.8; i < offset - 1.55; i += 0.7) {
          place("guide", {
            x: x + ((point.x - x) * i) / offset,
            y: y + ((point.y - y) * i) / offset,
            depth,
          });
        }
      }
    }
    for (const a of s.shots) {
      place(a.kind, a);
      if (a.aim)
        place("impact", { ...a.aim, depth: 0 }, 0.95 + a.depth * 0.035);
    }
    for (const b of s.bursts) {
      const g = place("burst", b, (b.big ? 3 : 1) * (0.2 + b.age * 2.8));
      g.rotateZ(b.age * 3);
      for (const m of g.children)
        m.scale.setScalar((b.big ? 0.56 : 0.23) * (1 - b.age / 0.42));
    }
    const pilot = { ...s.player, depth: 0 };
    if (debug) place("bounds", pilot, playerRadius);
    if (s.immune > 0)
      place("impact", pilot, 1.4 + 0.25 * Math.cos(s.time * 22));
    for (const [kind, pool] of pools)
      for (let i = counts.get(kind) ?? 0; i < pool.length; i++)
        pool[i].visible = false;
  };
}
