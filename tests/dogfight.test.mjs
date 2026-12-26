import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 as V } from "three";
import {
  sortie,
  deploy,
  damagePlane,
  fireSolution,
  flyPilot,
  firstContact,
  pickTarget,
} from "../src/dogfight.ts";
import { collision } from "../src/impacts.ts";

function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const wall = { x: 0, z: -37, w: 12, d: 8, top: 85, bottom: 0 };
test("three planes per round, no double credit, no rival or crash points", () => {
  let m = sortie();
  const [a, b, c] = m.bots;
  assert.equal(damagePlane(m, a, 0, 11), false);
  assert.equal(damagePlane(m, a, 0, 1), true);
  assert.equal(damagePlane(m, a, 0, 1), false);
  damagePlane(m, b, c.id, 12);
  damagePlane(m, c, -1, 12);
  assert.equal(m.kills, 1);
  for (let left = 2; left >= 0; left--) {
    assert.equal(damagePlane(m, m.player, 3, 12), false);
    m.grace = 0;
    assert.equal(damagePlane(m, m.player, left === 1 ? -1 : 3, 12), true);
    assert.equal(damagePlane(m, m.player, -1, 12), false);
    assert.equal(m.lives, left);
    assert.equal(m.kills, 1);
    m = sortie(m);
    assert.equal(m.player.hp, 12);
    assert.equal(m.lives, left || 3);
    assert.equal(m.kills, left ? 1 : 0);
  }
  assert.equal(sortie().kills, 0);
  assert.equal(sortie().lives, 3);
});
test("enemy spawn points vary and avoid collisions while player spawns stay fixed", () => {
  const positions = new Set();
  for (let seed = 2; seed < 14; seed++) {
    const m = sortie(),
      random = rng(seed);
    m.player.p.y = 20;
    for (const bot of m.bots) bot.hp = 0;
    assert.equal(deploy(m.player, m, [wall], random), false);
    for (const a of m.bots) {
      assert.ok(deploy(a, m, [wall], random));
      for (const other of m.all)
        if (other !== a && other.hp) assert.ok(a.p.distanceTo(other.p) >= 32);
      assert.equal(collision([wall])(a.p, a.forward, 28), undefined);
      assert.ok(
        a.p.clone().sub(m.player.p).angleTo(m.player.forward) >= Math.PI / 6,
      );
      positions.add(a.p.toArray().join(","));
    }
  }
  assert.equal(positions.size, 60);
});
test("pilots lead targets, hold fire behind cover and respect the player shield", () => {
  const m = sortie(),
    [a, b] = m.bots;
  a.p.set(0, 25, 0);
  b.p.set(0, 25, -75);
  b.v.x = 18;
  m.player.p.copy(b.p);
  a.target = b.id;
  assert.equal(fireSolution(a, m, collision([wall]), 0.3), undefined);
  const aim = fireSolution(a, m, collision([]), 0.3, () => 0.5);
  assert.ok(aim.x > 0.06 && aim.z < -0.95);
  a.target = 0;
  a.wait = 0;
  assert.equal(fireSolution(a, m, collision([]), 0.5), undefined);
  m.grace = 0;
  assert.ok(fireSolution(a, m, collision([]), 0.5));
});
test("a round hits the nearest aircraft along its path and stops at a wall", () => {
  const m = sortie(),
    [a, b] = m.bots;
  a.p.set(0, 20, -80);
  b.p.set(0, 20, -42);
  const p = new V(0, 20, 0),
    dir = new V(0, 0, -1);
  assert.equal(firstContact(p, dir, 90, [a, b], 0, 2.25), b);
  assert.equal(firstContact(p, dir, 90, [a, b], b.id, 2.25), a);
  assert.equal(firstContact(p, dir, 33, [a, b], 0, 2.25), undefined);
});
test("targeting favors visible aircraft near the nose and switches after destruction", () => {
  const m = sortie(),
    [a, b] = m.bots;
  for (const other of m.bots.slice(2)) other.hp = 0;
  m.player.p.set(0, 20, 0);
  a.p.set(0, 20, -90);
  b.p.set(24, 20, -44);
  assert.equal(pickTarget(m, collision([]), b), a);
  assert.equal(pickTarget(m, collision([wall]), a), b);
  damagePlane(m, a, 0, 12);
  assert.equal(pickTarget(m, collision([]), a), b);
});
test("pilots fight other aircraft, attack the player, and break after a hit", () => {
  const m = sortie(),
    random = rng(9192),
    trace = collision([]);
  m.player.p.set(0, 20, 0);
  for (const a of m.bots) deploy(a, m, [], random);
  const targets = new Set();
  for (let frame = 0; frame < 1200; frame++) {
    m.grace -= 1 / 60;
    for (const a of m.bots) {
      assert.ok(flyPilot(a, m, [], trace, 1 / 60, random));
      if (fireSolution(a, m, trace, 1 / 60, random)) targets.add(a.target);
    }
  }
  assert.ok(targets.has(0) && targets.size >= 3);
  const bot = m.bots[0];
  bot.p.set(0, 25, -60);
  damagePlane(m, bot, 0, 1);
  flyPilot(bot, m, [], trace, 1 / 60, random);
  assert.equal(bot.mode, "break");
});

test("faster pilots reach intercept speed and accelerate through a break", () => {
  const m = sortie(),
    a = m.bots[0],
    trace = collision([]);
  a.think = 10;
  a.p.set(0, 40, 120);
  a.mode = "intercept";
  for (let i = 0; i < 60; i++) flyPilot(a, m, [], trace, 1 / 60);
  assert.ok(a.speed > 65);
  a.mode = "break";
  for (let i = 0; i < 60; i++) flyPilot(a, m, [], trace, 1 / 60);
  assert.ok(a.speed > 76);
});
