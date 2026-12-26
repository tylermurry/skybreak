import { MathUtils as M, Vector3 as V } from "three";
import type { Solid } from "./free.ts";
import type { collision } from "./impacts.ts";
import { routes } from "./rival.ts";

export const pilotCount = 5,
  armor = 12;
export function aircraft(id: number) {
  return {
    id,
    p: new V(),
    v: new V(),
    forward: new V(0, 0, -1),
    hp: armor,
    speed: 38,
    yaw: 0,
    pitch: 0,
    bank: 0,
    turn: 0,
    turnGoal: 0,
    climb: 0,
    think: 0,
    target: -1,
    burst: 0,
    wait: 0,
    respawn: 0,
    evade: 0,
    side: id % 2 ? 1 : -1,
    mode: "patrol",
    focus: 0,
    patrolTime: 0,
    extend: 0,
  };
}
export type Aircraft = ReturnType<typeof aircraft>;
export function sortie(previous?: { lives: number; kills: number }) {
  const player = aircraft(0),
    bots = Array.from({ length: pilotCount }, (_, i) => aircraft(i + 1));
  return {
    player,
    bots,
    all: [player, ...bots],
    lives: previous?.lives || 3,
    kills: previous?.lives ? previous.kills : 0,
    grace: 3,
    hitTime: 0,

    attacker: -1,
  };
}
export type Match = ReturnType<typeof sortie>;
export function damagePlane(
  match: Match,
  plane: Aircraft,
  by: number,
  amount: number,
) {
  if (plane.hp <= 0 || (!plane.id && match.grace > 0 && by >= 0)) return false;
  plane.hp = Math.max(0, plane.hp - amount);
  if (!plane.id) {
    match.hitTime = 0.65;
    match.attacker = by;
  } else if (plane.evade <= 0) {
    plane.evade = 1.15;
    plane.side *= -1;
    plane.think = 0;
  }
  if (plane.hp) return false;
  if (!plane.id) match.lives--;
  else {
    plane.respawn = 2.4 + plane.id * 0.19;
    if (by === 0) {
      match.kills++;
    }
  }
  return true;
}

const inBounds = (p: V) =>
  p.x > -250 && p.x < 442 && p.z > -410 && p.z < 223 && p.y > 7 && p.y < 140;
function clear(p: V, blocks: Solid[], margin: number) {
  if (!inBounds(p)) return false;
  for (const b of blocks)
    if (
      p.y < b.top + margin &&
      p.y > b.bottom - margin &&
      Math.abs(p.x - b.x) < b.w * 0.5 + margin &&
      Math.abs(p.z - b.z) < b.d * 0.5 + margin
    )
      return false;
  return true;
}
function orient(a: Aircraft) {
  const c = Math.cos(a.pitch);
  a.forward.set(Math.sin(a.yaw) * c, Math.sin(a.pitch), -Math.cos(a.yaw) * c);
  a.v.copy(a.forward).multiplyScalar(a.speed);
}
// Pick open air with a clear departure vector, not just a clear center point.
export function deploy(
  a: Aircraft,
  match: Match,
  blocks: Solid[],
  random = Math.random,
) {
  if (!a.id) return false;
  const route = routes[Math.floor(random() * routes.length)];
  const point = new V(),
    dir = new V(),
    probe = new V();
  let best = -Infinity;
  for (let i = 0; i < 60; i++) {
    const t = random();
    if (i < 40) {
      const bearing = random() * Math.PI * 2,
        r = 75 + random() * 108;
      point
        .copy(match.player.p)
        .add(
          new V(
            Math.sin(bearing) * r,
            random() * 38 - 9,
            Math.cos(bearing) * r,
          ),
        );
      point.y = M.clamp(point.y, 16, 126);
      dir
        .subVectors(match.player.p, point)
        .setY(0)
        .normalize()
        .applyAxisAngle(up, (random() - 0.5) * 1.65);
    } else {
      route.getPointAt(t, point);
      route.getTangentAt(t, dir);
      point.y += random() * 18;
      dir.multiplyScalar(random() < 0.5 ? 1 : -1);
    }
    // Keep a buffer around the 16-degree lock cone even on redeployment.
    if (
      probe
        .subVectors(point, match.player.p)
        .normalize()
        .dot(match.player.forward) > Math.cos(Math.PI / 6)
    )
      continue;
    let separation = Infinity;
    for (const b of match.all)
      if (b !== a && b.hp)
        separation = Math.min(separation, point.distanceTo(b.p));
    if (separation < 32) continue;
    let runway = 0;
    while (
      runway <= 96 &&
      clear(probe.copy(point).addScaledVector(dir, runway), blocks, 5)
    )
      runway += 4;
    if (runway < 32) continue;
    const score =
      runway +
      Math.min(separation, 75) +
      random() * 26 -
      point.distanceTo(match.player.p) * 0.28;
    if (score > best) {
      best = score;
      a.p.copy(point);
      a.yaw = Math.atan2(dir.x, -dir.z);
      a.pitch = Math.asin(dir.y);
    }
    if (i >= 9 && best > 125) break;
  }
  if (best === -Infinity) return false;
  a.hp = armor;
  a.respawn =
    a.bank =
    a.turn =
    a.turnGoal =
    a.climb =
    a.evade =
    a.burst =
    a.focus =
      0;
  a.extend = a.patrolTime = 0;
  a.speed = (34 + random() * 10) * pace;
  a.target = -1;
  a.mode = "patrol";
  a.wait = 0.65 + random();
  a.think = random() * 0.16;
  orient(a);
  return true;
}
// Scale turn rates and look-ahead time with speed to preserve the
// pilots' turning circles and obstacle clearance on the faster routes.
const pace = 1.55;
const up = new V(0, 1, 0);
type Trace = ReturnType<typeof collision>;
export function pickTarget(m: Match, trace: Trace, current: Aircraft) {
  const me = m.player;
  let best = Infinity,
    chosen: Aircraft | undefined;
  for (const b of m.bots) {
    if (!b.hp) continue;
    const delta = b.p.clone().sub(me.p),
      range = delta.length(),
      cos = delta.normalize().dot(me.forward),
      blocked = !!trace(me.p, delta, range);
    const cost =
      (1 - cos) * 310 -
      (!blocked && range < 155 && cos > 0.988 ? 87 : 0) -
      (!blocked && range < 120 && cos > 0.982 ? 30 : 0) +
      range * 0.29 +
      (blocked ? 150 : 0) -
      (current === b ? 12 : 0);
    if (cost < best) {
      best = cost;
      chosen = b;
    }
  }
  return chosen;
}

function plan(a: Aircraft, m: Match, blocks: Solid[], trace: Trace) {
  let target: Aircraft | undefined,
    best = Infinity;
  const delta = new V();
  // If everyone is dueling elsewhere, one free pilot peels off to
  // challenge the player. Keep the others free to take better shots.
  const challenge = m.grace <= 0;
  const unmarked =
    challenge &&
    !m.bots.some((other) => other !== a && other.hp && other.target === 0);
  for (const b of m.all) {
    if (!b.hp || b === a || (!b.id && m.grace > 0)) continue;
    const r = delta.subVectors(b.p, a.p).length(),
      facing = delta.normalize().dot(a.forward);
    const score =
      r +
      (1 - facing) * 68 +
      (trace(a.p, delta, r) ? 96 : 0) -
      (b.id === a.target ? 38 : 0) +
      m.bots.filter((other) => other !== a && other.hp && other.target === b.id)
        .length *
        32 +
      (b.id
        ? b.p.distanceTo(m.player.p) * 0.32
        : unmarked
          ? -Math.min(140, a.patrolTime * 19)
          : 0);
    if (score < best) {
      target = b;
      best = score;
    }
  }
  if (a.target !== target?.id) {
    a.burst = 0;
    a.focus = 0;
  }
  a.target = target?.id ?? -1;
  const goal = (target ?? m.player).p.clone(),
    range = goal.distanceTo(a.p);
  if (target) goal.addScaledVector(target.v, Math.min(1.3, range / 105));
  a.mode = "intercept";
  // Extend past a close overshoot before turning back in. Otherwise the
  // minimum turn radius can trap both pilots in a permanent circle.
  if (range < 32 && a.extend <= 0 && a.evade <= 0) a.extend = 1.55 / pace;
  if (a.p.distanceTo(m.player.p) > 240) {
    goal.copy(m.player.p);
    a.mode = "regroup";
  } else if (a.extend > 0 && a.evade <= 0) {
    goal.copy(a.p).addScaledVector(a.forward, 72);
    goal.y = a.p.y < 20 ? 25 : a.p.y;
    a.mode = "extend";
  } else if (a.evade > 0) {
    goal
      .copy(a.p)
      .addScaledVector(a.forward, 38)
      .addScaledVector(new V(-a.forward.z, 0, a.forward.x), a.side * 65);
    goal.y += a.p.y < 55 ? 23 : -16;
    a.mode = "break";
  } else if (target && range < 100) {
    goal.addScaledVector(target.forward, target.v.length() > 10 ? -12 : 0);
    a.mode = "pursue";
  }
  const nearby = blocks.filter(
    (b) =>
      Math.abs(a.p.x - b.x) < b.w / 2 + 76 &&
      Math.abs(a.p.z - b.z) < b.d / 2 + 76 &&
      b.top > a.p.y - 42,
  );
  const desired = goal.sub(a.p).normalize();
  const heading = Math.atan2(desired.x, -desired.z) - a.yaw;
  const steer = M.clamp(
    Math.atan2(Math.sin(heading), Math.cos(heading)) * 1.9,
    -1.55,
    1.55,
  );
  const climb = M.clamp(Math.asin(desired.y), -0.42, 0.55);
  let max = -Infinity,
    turn = 0,
    pitch = 0;
  const probe = new V(),
    course = new V();
  // Predict curved paths with the same turn limits as the integrator.
  for (const rate of [steer, a.turn, 0, -0.78, 0.78, -1.55, 1.55])
    for (const slope of [climb, 0.55, -0.38]) {
      probe.copy(a.p);
      let yaw = a.yaw,
        bankRate = a.turn,
        lift = a.pitch,
        cost = 0;
      for (let k = 0; k < 12; k++) {
        bankRate += (rate - bankRate) * 0.53;
        lift += (slope - lift) * 0.42;
        yaw += bankRate * 0.11;
        course.set(
          Math.sin(yaw) * Math.cos(lift),
          Math.sin(lift),
          -Math.cos(yaw) * Math.cos(lift),
        );
        probe.addScaledVector(course, (a.speed * 0.11) / pace);
        if (!clear(probe, nearby, 4.6)) {
          cost = 30 * (12 - k);
          break;
        }
        if (k === 4 || k === 9)
          for (const other of m.all)
            if (
              other !== a &&
              other.hp &&
              probe.distanceToSquared(
                delta
                  .copy(other.p)
                  .addScaledVector(other.v, ((k + 1) * 0.11) / pace),
              ) < 196
            )
              cost += 2;
      }
      const score =
        probe.sub(a.p).normalize().dot(desired) * 4 -
        0.22 * Math.abs(rate - a.turn) -
        0.36 * Math.abs(slope - climb) -
        cost;
      if (score > max) {
        max = score;
        turn = rate;
        pitch = slope;
      }
    }
  a.turnGoal = turn;
  a.climb = pitch;
  if (max < -5) a.mode = "avoid";
}
export function flyPilot(
  a: Aircraft,
  m: Match,
  blocks: Solid[],
  trace: Trace,
  dt: number,
  random = Math.random,
) {
  a.patrolTime += dt;
  a.evade -= dt;
  a.extend -= dt;
  a.wait -= dt;
  if ((a.think -= dt) <= 0) {
    plan(a, m, blocks, trace);
    a.think = (0.13 + random() * 0.06) / pace;
  }
  const speed =
    a.mode === "break"
      ? 51
      : a.mode === "avoid"
        ? 24
        : a.mode === "pursue"
          ? 33
          : 43 + a.id;
  a.speed += (speed * pace - a.speed) * -Math.expm1(-dt * 2 * pace);
  a.turn += (a.turnGoal - a.turn) * -Math.expm1(-dt * 7 * pace);
  a.yaw += a.turn * dt * pace;
  a.pitch += (a.climb - a.pitch) * -Math.expm1(-dt * 5 * pace);
  a.bank += (-a.turn * 0.68 - a.bank) * -Math.expm1(-dt * 6);
  orient(a);
  a.p.addScaledVector(a.v, dt);
  if (!clear(a.p, blocks, 1.45)) return false;
  return true;
}

export function fireSolution(
  a: Aircraft,
  m: Match,
  trace: Trace,
  dt: number,
  random = Math.random,
) {
  const b = m.all[a.target];
  if (!b?.hp || (!b.id && m.grace > 0) || a.mode === "regroup") {
    a.focus = 0;
    return;
  }
  const offset = b.p.clone().sub(a.p),
    range = offset.length();
  if (
    range > 158 ||
    range < 10 ||
    trace(a.p, offset.clone().normalize(), range)
  ) {
    a.focus = 0;
    return;
  }
  const aim = offset.addScaledVector(b.v, range / 214).normalize();
  if (a.forward.dot(aim) < 0.964) {
    a.focus = 0;
    a.burst = 0;
    return;
  }
  a.focus += dt;
  if (a.wait > 0 || a.focus < 0.15) return;
  if (!b.id) a.patrolTime = 0;
  if (!a.burst) a.burst = 3 + Math.floor(random() * 3);
  a.wait = --a.burst ? 0.115 : 0.95 + random() * 0.7;
  const spread = b.id ? 0.047 : 0.066;
  return aim
    .add(
      new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(
        spread,
      ),
    )
    .normalize();
}

// Find the first aircraft along a swept round, regardless of HUD selection.
export function firstContact(
  p: V,
  dir: V,
  limit: number,
  planes: Aircraft[],
  owner: number,
  radius: number,
) {
  let hit: Aircraft | undefined;
  const offset = new V();
  for (const b of planes) {
    if (!b.hp || b.id === owner) continue;
    offset.subVectors(b.p, p);
    const along = offset.dot(dir),
      d2 = offset.lengthSq() - along * along;
    if (d2 > radius * radius) continue;
    const half = Math.sqrt(radius * radius - d2);
    if (along + half < 0 || along - half > limit) continue;
    limit = Math.max(0, along - half);
    hit = b;
  }
  return hit;
}
