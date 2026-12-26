import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, BoxGeometry, Vector3 as V } from "three";
import { airContact } from "../src/air-contact.ts";

function aircraft(z) {
  const jet = new Group();
  const hull = new Mesh(new BoxGeometry(1, 1, 6));
  const wing = new Mesh(new BoxGeometry(8, 0.05, 1));
  const exhaust = new Mesh(new BoxGeometry(2, 2, 2));
  exhaust.position.z = 4;
  jet.add(hull, wing, exhaust);
  jet.userData.surfaces = [hull, wing];
  jet.position.z = z;
  jet.updateMatrix();
  return jet;
}
test("the missile passes through exhaust glow and empty space inside the old hit sphere", () => {
  const jet = aircraft(-10);
  const cast = (x, y, z) =>
    airContact(new V(x, y, 0), new V(x, y, z), [jet], [jet.matrix]);
  assert.equal(cast(0, 0, -6.99), undefined);
  assert.equal(cast(1, 0.15, -14), undefined);
  assert.equal(cast(0, 0, -14).point.z, -7);
  assert.equal(cast(3, 0, -14).point.z, -9.5);
});
test("moving aircraft can cross the sweep, and the nearest solid surface wins", () => {
  const target = aircraft(-10),
    near = aircraft(-6);
  const start = new V(),
    end = new V(0, 0, -20);
  const planes = [target, near],
    before = planes.map((j) => j.matrix.clone());
  assert.equal(airContact(start, end, planes, before, 0.1), undefined);
  assert.equal(airContact(start, end, planes, before).index, 1);
  near.visible = false;
  target.position.x = 6;
  before[0].makeTranslation(-6, 0, -10);
  const impact = airContact(start, end, planes, before);
  assert.equal(impact.index, 0);
  assert.ok(Math.abs(impact.point.x - 6.5) < 1e-8);
});
