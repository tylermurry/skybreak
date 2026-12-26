import { vapor } from "./vapor.ts";
import { fireballs } from "./fireball.ts";
import * as T from "three";
import type { Solid } from "./free.ts";
export type Surface = "water" | "glass" | "road" | "metal" | "air";
export type Hit = { point: T.Vector3; normal: T.Vector3; kind: Surface };
const V = T.Vector3;
// Sweep each projectile over its entire frame displacement. Use elliptical
// intersections for round towers so shots can pass beside their corners.
export function collision(solids: Solid[]) {
  const boxes = solids.map(
    (b) =>
      new T.Box3(
        new V(b.x - b.w / 2, b.bottom, b.z - b.d / 2),
        new V(b.x + b.w / 2, b.top, b.z + b.d / 2),
      ),
  );
  const ray = new T.Ray(),
    p = new V();
  return (from: T.Vector3, dir: T.Vector3, limit: number): Hit | undefined => {
    ray.set(from, dir);
    let hit: Hit | undefined;
    function record(point: T.Vector3, normal: T.Vector3, kind: Surface) {
      const d = point.distanceTo(from);
      if (d > limit) return;
      limit = d;
      hit = { point: point.clone(), normal, kind };
    }
    if (dir.y < 0) {
      for (const y of [0.92, 0]) {
        const u = (y - from.y) / dir.y;
        if (u < 0 || u > limit) continue;
        ray.at(u, p);
        if (y === 0 || p.z < -102 || p.x < -48 || p.x > 80)
          record(p, new V(0, 1, 0), y ? "road" : "water");
      }
    }
    for (let i = 0; i < boxes.length; i++) {
      const b = solids[i],
        box = boxes[i];
      if (
        Math.abs(b.x - from.x) > limit + b.w * 0.5 ||
        Math.abs(b.z - from.z) > limit + b.d * 0.5 ||
        !ray.intersectBox(box, p)
      )
        continue;
      const n = new V();
      if (
        b.round &&
        ((p.x - b.x) / b.w) ** 2 + ((p.z - b.z) / b.d) ** 2 > 0.250001
      ) {
        const x = (from.x - b.x) / b.w,
          z = (from.z - b.z) / b.d,
          a = dir.x / b.w,
          c = dir.z / b.d,
          A = a * a + c * c,
          B = x * a + z * c,
          D = B * B - A * (x * x + z * z - 0.25);
        if (D < 0 || !A) continue;
        const t = (-B - Math.sqrt(D)) / A;
        if (t < 0 || t > limit) continue;
        ray.at(t, p);
        if (p.y < b.bottom || p.y > b.top) continue;
        n.set((p.x - b.x) / b.w ** 2, 0, (p.z - b.z) / b.d ** 2).normalize();
      } else if (Math.abs(p.y - b.top) < 0.0001) n.y = 1;
      else if (Math.abs(p.y - b.bottom) < 0.0001) n.y = -1;
      else if (Math.abs(Math.abs(p.x - b.x) - b.w * 0.5) < 0.001)
        n.x = Math.sign(p.x - b.x);
      else n.z = Math.sign(p.z - b.z);
      record(
        p,
        n,
        Math.abs(b.z + 63) < 12
          ? "metal"
          : !n.y && b.top - b.bottom > 3
            ? "glass"
            : "road",
      );
    }
    return hit;
  };
}
function texture(type: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const a = c.getContext("2d")!;
  const r = Math.random;
  if (type === "smoke") {
    for (let i = 0; i < 248; i++) {
      const angle = r() * 6.28,
        d = Math.sqrt(r()) * 86,
        x = 128 + Math.cos(angle) * d,
        y = 128 + Math.sin(angle) * d;
      const g = a.createRadialGradient(x, y, 0, x, y, 8 + r() * 32);
      g.addColorStop(0, "rgba(255,255,255,.56)");
      g.addColorStop(1, "rgba(200,200,200,0)");
      a.fillStyle = g;
      a.fillRect(0, 0, 256, 256);
    }
  } else {
    const g = a.createRadialGradient(128, 128, 1, 128, 128, 126);
    g.addColorStop(0, "#100916");
    g.addColorStop(0.47, "#1b1015ee");
    g.addColorStop(1, "#21121d00");
    a.fillStyle = g;
    a.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 480; i++) {
      const rad = r() ** 2 * 98,
        t = r() * 6.28;
      a.fillStyle = r() > 0.78 ? "#64505780" : "#100f1ae0";
      a.fillRect(
        128 + Math.cos(t) * rad,
        128 + Math.sin(t) * rad,
        2 + r() * 7,
        2 + r() * 6,
      );
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function impacts(world: T.Scene) {
  const volumes = fireballs(world);
  const trail = vapor(world, volumes.field);
  const dummy = new T.Object3D(),
    color = new T.Color();
  function batch(g: T.BufferGeometry, m: T.Material, n: number) {
    const b = new T.InstancedMesh(g, m, n);
    b.count = 0;
    b.frustumCulled = false;
    world.add(b);
    return b;
  }
  const scar = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture("concrete"),
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      depthWrite: false,
    }),
    192,
  );
  const smoke = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      map: texture("smoke"),
      depthWrite: false,
      side: T.DoubleSide,
    }),
    264,
  );
  const fumes = smoke.material as T.MeshBasicMaterial;
  const clock = { value: 0 };
  fumes.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.fragmentShader =
      `uniform float clock;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noiseCloud(vec2 p){vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1)),f.x),f.y);}
 ` +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 vec2 q=vMapUv*6.-vec2(0.,clock*1.72);
 float turbulent=noiseCloud(q)*.54+noiseCloud(q*2.2)*.29+noiseCloud(q*5.7)*.17;
 float heat=smoothstep(.2,.87,diffuseColor.r-diffuseColor.b);
 float fuel=clamp(turbulent*1.5+diffuseColor.g*.55-length(vMapUv-.5)*.61,0.,1.);
 vec3 flame=mix(vec3(.052,.014,.02),vec3(1.,.105,.003),smoothstep(.1,.61,fuel));
 flame=mix(flame,vec3(1.,.935,.43),smoothstep(.58,.94,fuel));
 diffuseColor.rgb=mix(diffuseColor.rgb*(.66+turbulent*.57),flame,heat);
 diffuseColor.a*=smoothstep(.08,.6,turbulent)*mix(.35,.95,max(heat,smoothstep(.12,.53,diffuseColor.b)));
 `,
      );
  };
  const shards = batch(
    new T.TetrahedronGeometry(1),
    new T.MeshBasicMaterial(),
    1250,
  );
  const light = new T.PointLight(0xff6218, 0, 36, 1.45);
  world.add(light);
  let cursor = 0;
  const sliver = new T.BufferGeometry();
  sliver.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [-1, -0.6, 0, 0.68, -0.18, 0, 0.24, 1.53, 0],
      3,
    ),
  );
  sliver.computeVertexNormals();
  const fragments = batch(
    sliver,
    new T.MeshPhongMaterial({
      side: T.DoubleSide,
      specular: 0xffffff,
      shininess: 33,
    }),
    1250,
  );
  const windows: T.Vector4[] = world.userData.fractures ?? [];
  let pane = 0;
  type Particle = {
    p: T.Vector3;
    v: T.Vector3;
    age: number;
    life: number;
    size: number;
    c: number;
    type: string;
    spacing?: number;
  };
  const pool: Particle[] = [];
  function emit(
    p: T.Vector3,
    v: T.Vector3,
    life: number,
    size: number,
    c: number,
    type: string,
  ) {
    if (pool.length < 1250)
      pool.push({ p: p.clone(), v, age: 0, life, size, c, type });
  }
  function mark(p: T.Vector3, n: T.Vector3, size: number) {
    const b = scar;
    dummy.position.copy(p).addScaledVector(n, 0.042);
    dummy.quaternion.setFromUnitVectors(new V(0, 0, 1), n);
    dummy.rotateZ(Math.random() * 6.28);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    b.setMatrixAt(cursor++ % 192, dummy.matrix);
    b.count = Math.min(192, b.count + 1);
    b.instanceMatrix.needsUpdate = true;
  }
  function strike({ point: p, normal: n, kind }: Hit, big: boolean) {
    const r = Math.random,
      water = kind === "water",
      glass = kind === "glass";
    const k = big ? 1 : 0.15;
    if (!water && kind !== "air") {
      if (glass && windows.length) {
        const nearby = windows.find(
          (v) => Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z) < 1.8,
        );
        const cell = nearby ?? windows[pane++ % windows.length];
        cell.set(
          p.x,
          p.y,
          p.z,
          big ? 6.88 : nearby ? Math.max(cell.w, 2.46) : 2.05,
        );
      }
      if (!glass) mark(p, n, big ? 14 : 1.29);
    }
    light.position.copy(p).addScaledVector(n, 2);
    light.intensity = big ? 370 : 13;
    for (let i = 0; i < (big ? 248 : 16); i++) {
      const v = new V(r() - 0.5, r() - 0.28, r() - 0.5)
        .normalize()
        .multiplyScalar((6 + r() * 29) * (big ? 1 : 0.43))
        .addScaledVector(n, 5);
      if (water) v.y = Math.abs(v.y) * 1.3;
      const spark = i % 3 === 0;
      emit(
        p,
        v,
        (0.43 + r() * 1.66) * (big ? 1 : 0.52),
        (0.042 + r() * 0.146) * (big ? (spark ? 0.39 : 1) : 0.42),
        water
          ? 0xc7eeff
          : spark
            ? 0xffb437
            : glass
              ? i % 2
                ? 0x8beaff
                : 0xffffff
              : i % 2
                ? 0x524449
                : 0x21182a,
        spark ? "spark" : glass ? "glass" : "chip",
      );
    }
    if (big && !water) {
      volumes.ignite(p, kind === "air" ? new V() : n);
      // Hot fragments drag streaks of darker smoke beyond the pressure front.
      for (let i = 0; i < 9; i++) {
        const v = new V(r() - 0.5, r() - 0.36, r() - 0.5)
          .normalize()
          .multiplyScalar(21 + r() * 31);
        if (kind !== "air" && v.dot(n) < 0) v.reflect(n);
        emit(p, v, 0.64 + r() * 0.66, 0.04 + r() * 0.052, 0xffab48, "ember");
      }
    }
    for (let i = 0; i < (big ? (water ? 38 : 0) : 3); i++) {
      const v = new V(r() - 0.5, r() * 0.95, r() - 0.5)
        .multiplyScalar(k * 13)
        .addScaledVector(n, 1.6);
      emit(
        p,
        v,
        (0.4 + r() * 1.27) * (big ? 1 : 0.3),
        k * (4 + r() * 7),
        water ? 0xb6daff : 0xff6724,
        water ? "mist" : "flame",
      );
    }
    if (!water && big) {
      for (let i = 0; i < 17; i++)
        emit(
          p,
          new V(
            0.55 + r() * 1.5,
            1.3 + r() * 2.65,
            r() * 2 - 1,
          ).addScaledVector(n, 0.5),
          3 + r() * 5,
          5 + r() * 7,
          0x302939,
          "soot",
        );
      if (kind !== "air")
        for (let i = 0; i < 12; i++)
          emit(
            p
              .clone()
              .addScaledVector(n, 0.68)
              .add(new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(3)),
            new V(),
            5 + r() * 9,
            1 + r() * 2,
            0xff6521,
            "fire",
          );
    }
  }
  function update(dt: number, yaw: number) {
    volumes.tick(dt);
    trail.update(dt);
    clock.value += dt;
    light.intensity *= Math.exp(-dt * 8);
    for (const b of [shards, smoke, fragments]) b.count = 0;
    for (let i = pool.length - 1; i >= 0; i--) {
      const q = pool[i],
        t = (q.age += dt) / q.life;
      if (t >= 1) {
        pool[i] = pool[pool.length - 1];
        pool.pop();
        continue;
      }
      const b =
        q.type === "glass" || q.type === "wreck"
          ? fragments
          : q.type === "spark" || q.type === "chip" || q.type === "ember"
            ? shards
            : smoke;
      if (b.count >= b.instanceMatrix.count) continue;
      if (q.type === "ember") {
        q.v.multiplyScalar(Math.exp(-dt * 2.05));
        const spacing = 0.34 + q.age * 1.85;
        let d = q.spacing ?? 0;
        for (; d < q.v.length() * dt; d += spacing) {
          emit(
            q.p.clone().addScaledVector(q.v, d / q.v.length()),
            new V(0.35, 1, 0),
            0.82 + q.age,
            1.1 + q.age,
            0x29262a,
            "soot",
          );
        }
        q.spacing = d - q.v.length() * dt;
      }
      q.p.addScaledVector(q.v, dt);
      dummy.position.copy(q.p);
      color.setHex(q.c);
      let size = q.size * (1 - t);
      if (b === fragments) {
        q.v.multiplyScalar(Math.exp(-dt * (q.type === "glass" ? 1.3 : 0.45)));
        q.v.y -= dt * 9.81;
        if (q.p.y < 0.1) {
          q.age = q.life;
          continue;
        }
        dummy.rotation.set(q.age * 13 + q.life, q.life * 30 + q.age * 7, t * 9);
        size = q.size * (1 - t ** 5);
        dummy.scale.set(size, size * (0.5 + q.life * 0.4), size);
      } else if (b === shards) {
        q.v.y -= dt * 19;
        dummy.rotation.set(t * 17, i, t * 9);
        if (q.type === "spark" || q.type === "ember")
          dummy.quaternion.setFromUnitVectors(
            new V(0, 0, 1),
            q.v.clone().normalize(),
          );
        dummy.scale.set(
          size,
          size * 0.54,
          size * (q.type === "ember" ? 9 : q.type === "spark" ? 6 : 1.51),
        );
      } else {
        if (q.type === "flame")
          color
            .setRGB(1, Math.max(0.018, 1 - t * 1.6), Math.max(0, 0.63 - t * 2))
            .lerp(new T.Color(0x39253b), T.MathUtils.smoothstep(t, 0.5, 1));
        if (q.type === "fire") {
          size *= 0.9 + 0.33 * Math.sin(q.age * 22 + i);
          dummy.position.y += size * 0.5;
        } else size *= 0.23 + 3.7 * t;
        dummy.rotation.set(-0.24, -yaw, i + t, "YXZ");
        dummy.scale.set(size, q.type === "fire" ? size * 2 : size, 1);
      }
      dummy.updateMatrix();
      b.setMatrixAt(b.count, dummy.matrix);
      b.setColorAt(b.count++, color);
    }
    for (const b of [smoke, shards, fragments]) {
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
    }
  }
  return {
    strike,
    wreck(p: T.Vector3, n: T.Vector3) {
      for (let j = 0; j < 22; j++) {
        const v = new V(
          Math.random() - 0.5,
          Math.random() - 0.33,
          Math.random() - 0.5,
        ).multiplyScalar(25);
        v.addScaledVector(n, 4 + Math.abs(v.dot(n)) - v.dot(n));
        emit(
          p,
          v,
          1.3 + Math.random() * 1.6,
          0.19 + Math.random() * 0.73,
          j % 3 ? 0x414450 : 0x9497a6,
          "wreck",
        );
      }
    },
    update,

    trail,
    reset() {
      trail.reset();
      volumes.reset();
      pool.length = 0;
      windows.forEach((v) => v.set(0, -1000, 0, 0));
      light.intensity = 0;
      scar.count = cursor = pane = 0;
      update(0, 0);
    },
  };
}
