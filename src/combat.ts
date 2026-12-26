import {
  advance,
  course,
  fresh,
  length,
  type Stick,
  type FlightInput,
} from "./flight.ts";
import { barriers, waves } from "./encounters.ts";

// All positions share the same curving frame as the player. Depth is positive ahead.
export type Point = Stick & { depth: number };
type Enemy = Point & {
  home: Stick;
  age: number;
  hp: number;
  next: number;
  flash: number;
};
type Shot = Point & {
  kind: "gun" | "missile" | "hostile";
  target?: Enemy;
  aim?: Stick;
};
export const hullMax = 6,
  playerRadius = 0.75,
  enemyRadius = 1.35,
  gunSpeed = 110,
  gunRadius = 0.32,
  tick = 1 / 120;
export function battle() {
  return {
    player: fresh(),
    hull: hullMax,
    immune: 0,
    kills: 0,
    cooldown: 0,
    gun: 0,
    wave: 0,
    time: 0,
    remainder: 0,
    end: "",
    enemies: [] as Enemy[],
    shots: [] as Shot[],
    bursts: [] as (Point & { age: number; big: boolean })[],
  };
}
export type Battle = ReturnType<typeof battle>;
export function blocked(p: Stick, b: (typeof barriers)[number]) {
  const dx = Math.max(0, Math.abs(p.x - b.x) - b.w / 2),
    dy = Math.max(0, Math.abs(p.y - b.y) - b.h / 2);
  return dx * dx + dy * dy <= playerRadius ** 2;
}
const gap = (a: Stick, b: Stick) => Math.hypot(a.x - b.x, a.y - b.y);
function formationPoint(home: Stick, age: number): Point {
  return {
    x: home.x + 1.9 * Math.sin(age * 1.7),
    y: home.y + 0.85 * Math.sin(age * 2 + home.x),
    depth: 43 - 18 * Math.min(1, age / 1.25) - Math.max(0, age - 3.65) * 16,
  };
}
// Boundaries belong to the zone on the right or above. Use rail coordinates
// so turns, banking and perspective cannot change the lock.
export function zone(p: Stick) {
  const column =
    p.x < -course.halfWidth / 3 ? 0 : p.x < course.halfWidth / 3 ? 1 : 2;
  const row =
    p.y < -course.halfHeight / 3 ? 0 : p.y < course.halfHeight / 3 ? 1 : 2;
  return row * 3 + column;
}
export function aimGuide(s: Battle) {
  const current = zone(s.player);
  let best: { point: Enemy; offset: number; aligned: boolean } | undefined;
  for (const point of s.enemies) {
    if (point.depth <= 0 || point.hp <= 0) continue;
    const aligned = zone(point) === current,
      offset = gap(s.player, point);
    if (
      !best ||
      (aligned && !best.aligned) ||
      (aligned === best.aligned && offset < best.offset)
    )
      best = { point, offset, aligned };
  }
  return best;
}
function hit(s: Battle) {
  if (s.immune > 0) return;
  s.immune = 1.4;
  s.hull--;
  s.bursts.push({
    x: s.player.x,
    y: s.player.y,
    depth: 0,
    big: !s.hull,
    age: 0,
  });
  if (!s.hull) s.end = "Hull lost";
}
function step(s: Battle, input: FlightInput) {
  const p = s.player,
    before = p.distance;
  advance(p, input, tick);
  s.time += tick;
  if (p.distance < before) {
    p.distance = length;
    s.end = "Circuit clear";
    return;
  }
  s.cooldown = s.cooldown <= tick + 1e-9 ? 0 : s.cooldown - tick;
  s.immune = Math.max(0, s.immune - tick);
  for (const b of barriers)
    if (before < b.at && p.distance >= b.at && blocked(p, b)) hit(s);
  for (const burst of s.bursts) {
    burst.age += tick;
    burst.depth -= tick * 10;
  }
  s.bursts = s.bursts.filter((b) => b.age < 0.42);
  const wave = waves[s.wave];
  if (wave && p.distance >= wave.at) {
    wave.formation.forEach(([x, y], i) =>
      s.enemies.push({
        x,
        y,
        home: { x, y },
        depth: 43,
        age: 0,
        hp: 3,
        next: 1.5 + i * 0.26,
        flash: 0,
      }),
    );
    s.wave++;
  }
  for (const e of s.enemies) {
    e.age += tick;
    e.flash = Math.max(0, e.flash - tick);
    Object.assign(e, formationPoint(e.home, e.age));
    if (e.age >= e.next && e.depth > 19) {
      e.next += s.wave <= 2 ? 5 : 1.8;
      const aim = { x: p.x, y: p.y };
      s.shots.push({ kind: "hostile", x: e.x, y: e.y, depth: e.depth, aim });
    }
  }
  s.gun -= tick;
  if (s.gun <= 0) {
    s.gun += 1 / 12;
    if (
      !barriers.some(
        (b) => b.at >= p.distance && b.at < p.distance + 2.7 && blocked(p, b),
      )
    ) {
      const sight = aimGuide(s);
      // Commit at firing time, even if either aircraft leaves the zone in flight.
      const target = sight?.aligned ? sight.point : undefined;
      s.shots.push({
        kind: "gun",
        x: p.x,
        y: p.y,
        depth: Math.min(2.7, target?.depth ?? 2.7),
        target,
      });
    }
  }
  s.shots = s.shots.filter((a) => {
    if (a.aim) {
      const fraction = Math.min(1, (20 * tick) / a.depth);
      a.x += (a.aim.x - a.x) * fraction;
      a.y += (a.aim.y - a.y) * fraction;
      a.depth -= 20 * tick;
      if (a.depth <= 0) {
        if (gap(a, p) <= playerRadius + 0.42) hit(s);
        return false;
      }
      return true;
    }
    const missile = a.kind === "missile";
    const speed = missile ? 80 : gunSpeed;
    if (a.target) {
      const f = Math.min(
        1,
        (speed * tick) / Math.max(0.01, a.target.depth - a.depth),
      );
      a.x += (a.target.x - a.x) * f;
      a.y += (a.target.y - a.y) * f;
    }
    const start = before + a.depth;
    a.depth += tick * speed;
    for (const b of barriers) {
      if (
        start < b.at &&
        p.distance + a.depth >= b.at &&
        Math.abs(a.x - b.x) <= b.w / 2 &&
        Math.abs(a.y - b.y) <= b.h / 2
      )
        return false;
    }
    const lock = !missile && a.target && a.target.hp > 0 ? a.target : undefined;
    const enemy = lock
      ? a.depth >= lock.depth
        ? lock
        : undefined
      : s.enemies.find(
          (e) =>
            e.hp > 0 &&
            Math.abs(e.depth - a.depth) < 1.2 &&
            gap(e, a) <= enemyRadius + (a.target ? 0 : gunRadius),
        );
    if (enemy) {
      enemy.hp -= missile ? 3 : 1;
      enemy.flash = 0.09;
      if (enemy.hp <= 0) s.kills++;
      s.bursts.push({
        x: enemy.x,
        y: enemy.y,
        depth: enemy.depth,
        big: enemy.hp <= 0,
        age: 0,
      });
      return false;
    }
    return a.depth < 56;
  });
  s.enemies = s.enemies.filter((e) => {
    if (e.hp <= 0) return false;
    if (e.depth <= 0) {
      if (gap(p, e) < playerRadius + enemyRadius) hit(s);
      return false;
    }
    return true;
  });
}
export function updateBattle(
  s: Battle,
  input: FlightInput,
  dt: number,
  fire = false,
) {
  if (s.end) return;
  if (fire && s.cooldown === 0) {
    const target = s.enemies
      .filter((e) => e.depth > 4)
      .sort((a, b) => gap(a, s.player) - gap(b, s.player))[0];
    if (target) {
      s.shots.push({
        kind: "missile",
        x: s.player.x,
        y: s.player.y,
        depth: 2,
        target,
      });
      s.cooldown = 2.5;
    }
  }
  s.remainder += dt;
  while (s.remainder + 1e-10 >= tick && !s.end) {
    step(s, input);
    s.remainder -= tick;
  }
}
