import * as T from "three";

// Split once at load. Each section reuses the original airframe's vertex
// buffers, markings and normals and rotates around its own centre of mass.
export function breakup(world: T.Scene, jet: T.Group) {
  const source = jet.getObjectByName("Airframe") as T.Mesh<
    T.BufferGeometry,
    T.MeshPhongMaterial
  >;
  const attrib = source.geometry.attributes;
  const position = attrib.position;
  const bins = Array.from({ length: 6 }, () => [] as number[]);
  for (let i = 0; i < position.count; i += 3) {
    const x =
      (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const y =
      (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z =
      (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const bin =
      Math.abs(x) > 0.93
        ? x < 0
          ? 0
          : 1
        : y > 0.55 && z > 0
          ? 2
          : z < -0.84
            ? 3
            : z > 1.85
              ? 4
              : 5;
    bins[bin].push(i, i + 1, i + 2);
  }
  const material = source.material.clone();
  const parts = bins.map((indices) => {
    const g = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(attrib))
      g.setAttribute(name, attr);
    g.setIndex(indices);
    const box = new T.Box3(),
      temp = new T.Vector3();
    for (const k of indices)
      box.expandByPoint(temp.fromBufferAttribute(position, k));
    const pivot = box.getCenter(new T.Vector3());
    const piece = new T.Mesh(g, material);
    piece.name = "Afterburn wreckage";
    piece.position.copy(pivot).negate();
    const body = new T.Group();
    body.add(piece);
    body.visible = false;
    world.add(body);
    return {
      body,
      pivot,
      v: new T.Vector3(),
      spin: new T.Vector3(),
    };
  });
  let age = 3;
  function reset() {
    age = 3;
    for (const p of parts) {
      p.body.visible = false;
    }
  }
  function start(plane: T.Group, hit: T.Vector3, velocity: T.Vector3) {
    reset();
    age = 0;
    parts.forEach(({ body, pivot, v, spin }, i) => {
      body.position.copy(pivot).applyMatrix4(plane.matrix);
      body.quaternion.copy(plane.quaternion);
      body.scale.copy(plane.scale);
      body.visible = true;
      v.subVectors(body.position, hit)
        .normalize()
        .multiplyScalar(10 + Math.random() * 9)
        .addScaledVector(velocity, 0.28);
      v.add(
        new T.Vector3(
          i === 0 ? -26 : i === 1 ? 26 : 0,
          i === 2 ? 22 : (Math.random() - 0.48) * 23,
          8,
        ).applyQuaternion(plane.quaternion),
      );
      spin.randomDirection().multiplyScalar(6 + Math.random() * 7);
    });
  }
  function update(dt: number) {
    if (age >= 2.6 || !dt) return;
    age += dt;
    material.color.setScalar(0.13 + 0.87 * Math.exp(-age * 9));
    material.emissive
      .setRGB(1, 0.115, 0.012)
      .multiplyScalar(0.65 * Math.exp(-age * 5));
    for (const { body, v, spin } of parts) {
      if (body.visible) {
        v.y -= dt * 14;
        v.multiplyScalar(Math.exp(-dt * 1.36));
        body.position.addScaledVector(v, dt);
        body.rotateX(spin.x * dt);
        body.rotateY(spin.y * dt);
        body.rotateZ(spin.z * dt);
        if (body.position.y < 0 || age >= 2.6) body.visible = false;
      }
    }
  }
  return { start, update, reset };
}
