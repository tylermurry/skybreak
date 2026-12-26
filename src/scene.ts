import { viper } from "./viper.ts";
import { pursuit } from "./pursuit.ts";
import { afterburner } from "./boost.ts";
import { diorama } from "./diorama.ts";
import { airframe } from "./airframe.ts";
import { sunset, sunVector } from "./sunset.ts";
import { lens } from "./optics.ts";
import { combatView } from "./combat-view.ts";
import type { Battle } from "./combat.ts";
import * as T from "three";
import { course, length, sample } from "./flight.ts";

function fighter() {
  const jet = new T.Group();
  const white = 0xfff7e5,
    orange = 0xff510b,
    dark = 0x213149;
  function part(
    geometry: T.BufferGeometry,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    lit = true,
  ) {
    const mat = lit
      ? new T.MeshStandardMaterial({ color, flatShading: true })
      : new T.MeshBasicMaterial({ color });
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    jet.add(mesh);
    return mesh;
  }
  function plate(points: number[][], color: number, y: number) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    return part(geo, color, 0, y);
  }
  part(
    new T.CylinderGeometry(0.07, 0.61, 4.8, 8).rotateX(-Math.PI / 2),
    white,
    0,
    0,
    -0.45,
  ).scale.y = 0.74;
  part(new T.SphereGeometry(1, 12, 8), dark, 0, 0.21, -0.66).scale.set(
    0.35,
    0.31,
    0.91,
  );
  for (const s of [-1, 1]) {
    plate(
      [
        [0, -1.7],
        [3.35 * s, 1.13],
        [3.35 * s, 1.48],
        [0, 1.08],
      ],
      white,
      0,
    );
    plate(
      [
        [2.55 * s, 0.49],
        [3.36 * s, 1.13],
        [3.36 * s, 1.5],
        [2.55 * s, 1.4],
      ],
      orange,
      0.012,
    );
    plate(
      [
        [0.4 * s, 1],
        [1.8 * s, 2.13],
        [0.42 * s, 1.94],
      ],
      white,
      0.04,
    );
    part(
      new T.CylinderGeometry(0.23, 0.36, 2.8, 8).rotateX(-Math.PI / 2),
      white,
      s * 0.6,
      0,
      0.46,
    );
    part(
      new T.CylinderGeometry(0.33, 0.29, 0.49, 10).rotateX(Math.PI / 2),
      dark,
      s * 0.6,
      0,
      1.85,
    );
    part(new T.CircleGeometry(0.225, 12), 0x54eaff, s * 0.6, 0, 2.1, false);
    const plume = part(
      new T.ConeGeometry(0.16, 0.86, 10).rotateX(Math.PI / 2),
      0xbaffff,
      s * 0.6,
      0,
      2.51,
      false,
    );
    plume.name = "plume";
    const fin = plate(
      [
        [0, 0.38],
        [s * 0.92, 1.46],
        [s * 0.92, 1.88],
        [0, 1.64],
      ],
      white,
      0.16,
    );
    fin.position.x = s * 0.68;
    fin.rotation.z = s * 1.16;
    const tip = plate(
      [
        [s * 0.65, 1.12],
        [s * 0.94, 1.46],
        [s * 0.94, 1.9],
        [s * 0.65, 1.82],
      ],
      orange,
      0.16,
    );
    tip.position.x = s * 0.68;
    tip.rotation.z = s * 1.16;
  }
  return jet;
}

function harbor() {
  const city = new T.Group();
  const boxes: { matrix: T.Matrix4; color: number }[] = [];
  const dummy = new T.Object3D();
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    boxes.push({ matrix: dummy.matrix.clone(), color });
  }
  let seed = 142;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const path = Array.from(
    { length: 500 },
    (_, i) => sample((i * length) / 500).position,
  );
  for (let x = -180; x < 445; x += 21)
    for (let z = -420; z < 285; z += 21) {
      const gap = Math.sqrt(
        Math.min(...path.map((p) => (x - p.x) ** 2 + (z - p.z) ** 2)),
      );
      if (gap < 33 || gap > 170 || random() < 0.12) continue;
      block(x, 0.15, z, 20, 0.75, 20, 0x6e8790);
      const h = 4 + random() ** 2 * (gap < 50 ? 25 : 75),
        w = 8 + random() * 7;
      const color = [0x59798e, 0xe5cfb3, 0xa9bdc1, 0x809fac][
        Math.floor(random() * 4)
      ];
      block(x, h / 2, z, w, h, w, color);
      block(x, h, z, w + 0.35, 0.7, w + 0.35, 0xffead0);
      block(x, h + 1, z, w * 0.5, 2, w * 0.45, 0x839099);
      for (let y = 3; y < h - 1; y += 3)
        block(x, y, z, w + 0.15, 0.8, w + 0.15, 0x405e73);
    }
  for (let i = 0; i < 48; i++) {
    const { position, rotation } = sample(((i + 0.5) * length) / 48);
    for (const s of [-1, 1]) {
      const p = new T.Vector3(s * 12, 0, 0)
        .applyQuaternion(rotation)
        .add(position);
      block(p.x, 1, p.z, 1.4, 2, 1.4, 0xff6825);
      block(p.x, p.y / 2, p.z, 0.22, p.y, 0.22, 0x43596a);
      block(p.x, p.y, p.z, 0.62, 4, 0.62, 0xff5100);
      block(p.x, p.y + 1, p.z, 0.65, 0.7, 0.65, 0xffffff);
    }
  }
  for (let i = 0; i < 1900; i++) {
    block(
      random() * 380 - 65,
      0.018,
      random() * 460 - 300,
      0.4 + random() * 3,
      0.025,
      0.09,
      0x84c3c5,
    );
  }
  const batch = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    boxes.length,
  );
  boxes.forEach(({ matrix, color }, i) => {
    batch.setMatrixAt(i, matrix);
    batch.setColorAt(i, new T.Color(color));
  });
  city.add(batch);
  const sea = new T.Mesh(
    new T.PlaneGeometry(1800, 1800),
    new T.MeshLambertMaterial({ color: 0x34859a }),
  );
  sea.rotation.x = -Math.PI / 2;
  city.add(sea);
  return city;
}

export function buildScene(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  visual: boolean,
  free = false,
  framed = false,
  dogfight = false,
) {
  scene.background = new T.Color(0xffdfbb);
  const backdrop = visual ? sunset(free, dogfight) : undefined;
  const stage = new T.Group(),
    city = visual ? new T.Group() : harbor(),
    jet = dogfight ? viper() : visual ? airframe() : fighter();
  scene.add(stage);
  const portal = framed ? diorama(stage) : undefined;
  const optics = backdrop
    ? lens(scene, renderer, camera, backdrop.world, portal, (eyes, inverse) =>
        backdrop.visibility?.track(
          eyes,
          inverse,
          hunt?.shot.active && !jet.visible ? hunt.shot.focus : jet,
        ),
      )
    : null;
  stage.add(city);
  (portal?.aircraft ?? stage).add(jet);
  const boostFX = free ? afterburner(jet, city, dogfight) : undefined;
  const hunt =
    dogfight && backdrop
      ? pursuit(stage, backdrop.world, jet, backdrop.solids, camera)
      : null;
  if (hunt && backdrop) {
    const target = new T.WebGLRenderTarget(16, 16, {
      colorSpace: T.SRGBColorSpace,
    });
    const saved = renderer.getRenderTarget();
    const eye = new T.PerspectiveCamera(60, 1, 0.1, 32);
    eye.position.z = 12;
    try {
      renderer.setRenderTarget(target);
      hunt.warmImpact(() => renderer.render(backdrop.world, eye));
    } finally {
      renderer.setRenderTarget(saved);
      target.dispose();
    }
    const wake = backdrop.world.getObjectByName("Missile wake");
    if (wake) void renderer.compileAsync(wake, camera, backdrop.world);
  }
  const plumes = jet.children.filter((c) => c.name === "plume");
  const arena = new T.Group();
  city.add(arena);
  const combat = combatView(arena);
  const sun = new T.DirectionalLight(0xffdfad, 2.45);
  sun.position.set(-90, 65, -45);
  if (visual) {
    sun.position.copy(sunVector).multiplyScalar(150);
    sun.intensity = 3.8;
    sun.color.setHex(0xffc490);
  }
  city.add(sun, sun.target);
  scene.add(new T.HemisphereLight(0xfffaff, 0x91b4d6, 1.8));
  const lines = [];
  for (const f of [-1, -1 / 3, 1 / 3, 1]) {
    const x = f * course.halfWidth,
      y = f * course.halfHeight;
    lines.push(
      new T.Vector3(x, -course.halfHeight, 0),
      new T.Vector3(x, course.halfHeight, 0),
      new T.Vector3(-course.halfWidth, y, 0),
      new T.Vector3(course.halfWidth, y, 0),
    );
  }
  const grid = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(lines),
    new T.LineBasicMaterial({
      color: 0xbaffff,
      transparent: true,
      opacity: 0.7,
    }),
  );
  stage.add(grid);
  const route = new T.Line(
    new T.BufferGeometry().setFromPoints(
      Array.from(
        { length: 501 },
        (_, i) => sample((length * i) / 500).position,
      ),
    ),
    new T.LineBasicMaterial({ color: 0xffbd30 }),
  );
  city.add(route);
  function scale(value: number) {
    stage.scale.setScalar(value);
    scene.fog = new T.FogExp2(0xffdfbb, 0.008 / value);
  }
  scale(1);
  return {
    stage,
    hunt,
    scale,
    solids: backdrop?.solids ?? [],
    draw(
      battle: Battle,
      debug: boolean,
      focus: number,
      stress: boolean,
      review = false,
      flight?: import("./free.ts").Flight,
      controls?: [
        dt: number,
        gun: boolean,
        launch: boolean,
        xr: boolean,
        paused: boolean,
        gamepad: Gamepad | undefined,
      ],
    ) {
      const state = battle.player;
      arena.visible = !visual || stress;
      if (arena.visible) combat(battle, debug);
      if (!hunt || hunt.phase === "chase") {
        jet.visible = battle.hull > 0;
        jet.position.set(
          state.x,
          state.y + (flight?.arcY ?? 0),
          flight?.arcZ ?? 0,
        );
        if (flight)
          jet.rotation.set(
            flight.lift * 0.32 + flight.pitch,
            -flight.bank * 0.14,
            -flight.bank * 0.95 + flight.roll,
          );
      }
      if (hunt && flight && controls)
        hunt.update(flight, battle.time, ...controls);
      const here = flight
        ? {
            rotation: new T.Quaternion().setFromAxisAngle(
              new T.Vector3(0, 1, 0),
              -flight.yaw,
            ),
            position: new T.Vector3(flight.x, flight.y, flight.z),
          }
        : sample(state.distance);
      const ahead = flight
        ? { forward: new T.Vector3() }
        : sample(state.distance + 10);
      if (flight)
        here.position.sub(
          new T.Vector3(
            state.x,
            state.y + flight.arcY,
            flight.arcZ,
          ).applyQuaternion(here.rotation),
        );
      // The review flyby approaches at a shallow angle, clear of the bridge.
      if (review) {
        const angle = 0.43;
        here.position.set(
          (128 - state.distance) * Math.tan(angle),
          18,
          -state.distance,
        );
        here.rotation.setFromAxisAngle(new T.Vector3(0, 1, 0), angle);
        ahead.forward.set(0, 0, -1).applyQuaternion(here.rotation);
      }
      hunt?.shot.frame(here, jet);
      // Transform the entire harbor into the current rail frame. Never steer the headset.
      city.quaternion.copy(here.rotation).invert();
      city.position
        .copy(here.position)
        .negate()
        .applyQuaternion(city.quaternion);
      if (portal)
        portal.sun.position.copy(sun.position).applyQuaternion(city.quaternion);
      const turn = ahead.forward.applyQuaternion(city.quaternion).x;
      if (!flight)
        jet.rotation.set(state.vy * 0.014, 0, -state.vx * 0.034 - turn * 1.3);
      if (flight) boostFX?.(battle.time, flight);
      const thrust = flight
        ? flight.baseSpeed / 46
        : Math.hypot(state.vx, state.vy) / 24;
      for (const plume of plumes) {
        plume.scale.z = (1 + thrust * 3.6) * (1 - 0.92 * (flight?.glow ?? 0));
        plume.position.z = 2.08 + 0.43 * plume.scale.z;
      }
      grid.visible = debug && !flight;
      route.visible = debug && !visual;
      backdrop?.update(
        battle.time,
        state.distance,
        flight ? here.position : undefined,
      );
      return optics?.(city, focus, hunt?.titleBlur, hunt?.shot.dip);
    },
  };
}
