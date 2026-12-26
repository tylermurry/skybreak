import { test } from "node:test";
import assert from "node:assert/strict";
import { battle, blocked, updateBattle, hullMax, tick } from "../src/combat.ts";
import { barriers, waves } from "../src/encounters.ts";
import { length, course } from "../src/flight.ts";
const neutral = { x: 0, y: 0 };
test("auto fire clears the center, guided fire acquires a moving wing and respects cooldown", () => {
  const s = battle();
  updateBattle(s, neutral, 0, true);
  assert.equal(s.cooldown, 0);
  updateBattle(s, neutral, 3.3);
  assert.equal(s.kills, 1);
  updateBattle(s, neutral, 0.05, true);
  assert.equal(s.shots.filter((a) => a.kind === "missile").length, 1);
  updateBattle(s, neutral, 0.6, true);
  assert.equal(s.kills, 2);
  updateBattle(s, neutral, 1.85);
  assert.equal(s.cooldown, 0);
});
test("crossing attacks commit to old position and a full volley costs at most one early hit", () => {
  const s = battle();
  updateBattle(s, neutral, 4.5);
  const shots = s.shots.filter((a) => a.aim);
  assert.equal(shots.length, 2);
  assert.ok(shots.some((a) => Math.abs(a.x) > 1));
  const dodge = structuredClone(s);
  updateBattle(s, neutral, 1.7);
  updateBattle(dodge, { x: 1, y: 0 }, 1.7);
  assert.equal(s.hull, hullMax - 1);
  assert.equal(dodge.hull, hullMax);
});
test("each obstacle blocks a real lane, leaves an opening and applies damage once", () => {
  for (const b of barriers) {
    const safe = { x: -b.x, y: -b.y };
    assert.ok(!blocked(safe, b));
    for (const position of [safe, { x: 0, y: 0 }]) {
      const s = battle();
      s.wave = waves.length;
      Object.assign(s.player, position, { distance: b.at - 0.5 });
      updateBattle(s, neutral, 0.2);
      assert.equal(s.hull, position === safe ? hullMax : hullMax - 1);
    }
  }
});
test("defeat freezes combat and a new run has no old entities, timers or damage", () => {
  const s = battle();
  updateBattle(s, neutral, 45);
  assert.equal(s.end, "Hull lost");
  const copy = structuredClone(s);
  updateBattle(s, neutral, 1, true);
  assert.deepEqual(s, copy);
  const next = battle();
  assert.equal(next.hull, hullMax);
  assert.equal(next.time, 0);
  assert.equal(next.shots.length + next.enemies.length + next.bursts.length, 0);
});
test("a moving pilot can complete the full circuit at multiple refresh rates", () => {
  for (const hz of [30, 72, 90, 120]) {
    const s = battle();
    for (let i = 0; i < 45 * hz && !s.end; i++) {
      const t = i / hz;
      updateBattle(
        s,
        { x: Math.sign(Math.cos(t * 2.6)), y: Math.sign(Math.sin(t * 2.1)) },
        1 / hz,
        i % (hz / 2) === 0,
      );
    }
    assert.equal(s.end, "Circuit clear");
    assert.equal(s.wave, waves.length);
    assert.ok(s.hull > 0 && s.kills > 5);
    assert.ok(Math.abs(s.time - length / course.speed) < tick);
  }
});
import { aimGuide } from "../src/combat.ts";
test("entering the marked zone puts a cannon round on a moving target through a bend", () => {
  const s = battle();
  assert.equal(aimGuide(s), undefined);
  updateBattle(s, neutral, 4.1);
  const hint = aimGuide(s);
  assert.equal(hint.aligned, false);
  Object.assign(s.player, { x: hint.point.x, y: hint.point.y });
  assert.equal(aimGuide(s).aligned, true);
  s.gun = 0;
  s.shots = [];
  const hp = () => s.enemies.reduce((sum, e) => sum + e.hp, 0);
  const before = hp();
  updateBattle(s, neutral, 0.24);
  assert.ok(hp() < before);
});

import { zone } from "../src/combat.ts";
test("all nine zones include their outer edges and split on the debug grid", () => {
  const w = course.halfWidth,
    h = course.halfHeight;
  const points = [-h, -h / 3, h / 3, h].map((y) =>
    [-w, -w / 3, w / 3, w].map((x) => zone({ x, y })),
  );
  assert.deepEqual(points, [
    [0, 1, 2, 2],
    [3, 4, 5, 5],
    [6, 7, 8, 8],
    [6, 7, 8, 8],
  ]);
});
test("opposite corners of a shared zone lock one cannon hit even after both planes change zones", () => {
  const s = battle();
  s.wave = waves.length;
  Object.assign(s.player, { x: -2.6, y: -1.45 });
  const enemy = {
    home: { x: 2.5, y: 1.4 - 0.85 * Math.sin(2.5) },
    age: 0,
    hp: 3,
    next: 10,
    flash: 0,
    x: 2.5,
    y: 1.4,
    depth: 43,
  };
  s.enemies.push(enemy);
  updateBattle(s, neutral, tick);
  assert.equal(s.shots[0].target, enemy);
  s.gun = 1;
  updateBattle(s, { x: -1, y: 0 }, 0.42);
  assert.notEqual(zone(s.player), zone(enemy));
  assert.equal(enemy.hp, 2);
});
test("same zone takes priority over a closer plane across the boundary", () => {
  const s = battle();
  s.player.x = 2.65;
  const other = { x: 2.7, y: 0, depth: 20, hp: 3 };
  const same = { ...other, x: -2 };
  s.enemies = [other, same];
  assert.equal(aimGuide(s).point, same);
  s.enemies.pop();
  assert.equal(aimGuide(s).aligned, false);
});
