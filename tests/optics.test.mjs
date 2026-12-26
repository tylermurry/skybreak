import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { lens } from "../src/optics.ts";
import { Controller } from "../src/input.ts";

test("a scaled turning city projects to its native foreground position for each eye", () => {
  const scene = new T.Scene(),
    stage = new T.Group(),
    city = new T.Group();
  stage.scale.setScalar(0.055);
  stage.position.set(0.12, 0.94, -1.32);
  stage.rotation.y = 0.2;
  city.rotation.set(0.12, -0.31, 0);
  city.position.set(-4, -1, 3);
  scene.add(stage);
  stage.add(city);
  scene.updateMatrixWorld(true);
  const eyes = [-0.032, 0.032].map((x) => {
    const c = new T.PerspectiveCamera(80, 1, 0.025, 800);
    c.position.set(x, 1.6, 0);
    c.rotation.x = -0.24;
    c.updateMatrixWorld();
    c.viewport = new T.Vector4(0, 0, 1500, 1600);
    return c;
  });
  const xr = {
    enabled: true,
    isPresenting: true,
    updateCamera() {},
    getCamera: () => ({ cameras: eyes }),
  };
  let target = "headset",
    count = 0;
  const railPoint = new T.Vector3(1.2, 2, -14);
  const native = railPoint.clone().applyMatrix4(stage.matrixWorld);
  const world = native.clone().applyMatrix4(city.matrixWorld.clone().invert());
  const renderer = {
    xr,
    shadowMap: {},
    info: { render: { calls: 1, triangles: 20 } },
    getRenderTarget: () => target,
    getDrawingBufferSize() {},
    setRenderTarget(t) {
      target = t;
    },
    render(_, eye) {
      assert.equal(xr.enabled, false);
      eye.updateMatrixWorld(true);
      const projected = world.clone().project(eye);
      assert.ok(
        projected.distanceTo(native.clone().project(eyes[count])) < 1e-8,
      );
      const uniform =
        scene.children.at(-1).material.uniforms[
          count ? "rightRail" : "leftRail"
        ];
      assert.ok(
        projected.applyMatrix4(uniform.value).distanceTo(railPoint) < 1e-8,
      );
      count++;
    },
  };
  const render = lens(scene, renderer, eyes[0], new T.Scene());
  const stats = render(city, 2);
  assert.equal(count, 2);
  assert.equal(target, "headset");
  assert.equal(xr.enabled, true);
  assert.equal(stats.height, 1152);
  count = 0;
  const nativeSize = render(city, 0);
  assert.equal(nativeSize.width, 1500);
  assert.equal(nativeSize.height, 1600);
  assert.equal(scene.children.at(-1).material.uniforms.power.value, 0);
  assert.equal(
    scene.children.at(-1).material.uniforms.left.value.generateMipmaps,
    false,
  );
});
test("thumbstick focus and stress changes fire once per deflection", () => {
  const c = new Controller(),
    axes = [0, 0, 0, 0];
  const source = { gripSpace: {}, gamepad: { buttons: [], axes } };
  const read = () =>
    c.read(
      {
        session: { inputSources: [source] },
        getPose: () => ({ transform: { position: new T.Vector3() } }),
      },
      {},
    );
  read();
  axes[2] = -1;
  assert.equal(read().focus, true);
  assert.equal(read().focus, false);
  axes[2] = 0;
  read();
  axes[3] = -1;
  assert.equal(read().load, true);
  assert.equal(read().load, false);
});

test("diorama keeps both eyes aligned through a fixed aperture during a lean and turn", async () => {
  const { diorama } = await import("../src/diorama.ts");
  const scene = new T.Scene(),
    stage = new T.Group(),
    city = new T.Group(),
    world = new T.Scene();
  scene.add(stage);
  stage.add(city);
  stage.scale.setScalar(0.055);
  stage.position.set(0, 0.94, -1.32);
  const portal = diorama(stage);
  scene.updateMatrixWorld(true);
  const anchor = portal.frame.matrixWorld.clone();
  const eyes = [-0.032, 0.032].map((x) => {
    const eye = new T.PerspectiveCamera(90, 1, 0.025, 800);
    eye.position.set(x + 0.18, 1.65, 0.05);
    eye.rotation.set(-0.38, -0.09, 0);
    eye.updateMatrixWorld();
    eye.viewport = new T.Vector4(0, 0, 1200, 1200);
    return eye;
  });
  const point = new T.Vector3(2, 1, -3);
  const expected = point.clone().applyMatrix4(stage.matrixWorld);
  const planes = [];
  let passes = 0;
  const renderer = {
    autoClear: true,
    clippingPlanes: planes,
    shadowMap: {},
    xr: {
      enabled: true,
      isPresenting: true,
      updateCamera() {},
      getCamera: () => ({ cameras: eyes }),
    },
    info: { render: { calls: 1, triangles: 1 } },
    getRenderTarget() {
      return null;
    },
    setRenderTarget() {},
    getDrawingBufferSize() {},
    clearDepth() {},
    render(subject, eye) {
      const isCity = subject === world;
      assert.equal(isCity, passes % 2 === 0);
      const native = eyes[Math.floor(passes / 2) % 2];
      const local = point.clone();
      if (isCity) {
        const inverse = city.matrix.clone().invert();
        local.applyMatrix4(inverse);
        assert.ok(this.clippingPlanes[0].distanceToPoint(local) > 0);
        assert.ok(
          this.clippingPlanes[0].distanceToPoint(
            new T.Vector3(0, 12, 24).applyMatrix4(inverse),
          ) < 0,
        );
      } else {
        assert.equal(subject, portal.aircraft);
        assert.equal(this.clippingPlanes, planes);
        assert.equal(this.autoClear, false);
      }
      eye.updateMatrixWorld(true);
      assert.ok(
        local.project(eye).distanceTo(expected.clone().project(native)) < 1e-7,
      );
      passes++;
    },
  };
  const draw = lens(scene, renderer, eyes[0], world, portal);
  for (const angle of [0, 1.2]) {
    city.rotation.y = angle;
    city.position.set(12, -13, 45);
    draw(city, 0);
    assert.ok(portal.frame.matrixWorld.equals(anchor));
    assert.equal(renderer.autoClear, true);
    assert.equal(renderer.clippingPlanes, planes);
  }
  assert.equal(passes, 8);
});
