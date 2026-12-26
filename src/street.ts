import * as T from "three";
export const starts = {
  waterfront: { x: -28, y: 4.3, z: -114.5, yaw: Math.PI / 2 },
  financial: { x: 78, y: 4.7, z: -144, yaw: Math.PI / 2 },
  residential: { x: 214, y: 4.6, z: -112, yaw: Math.PI / 2 },
};
export function streetStart(name: string) {
  return name === "financial" || name === "residential"
    ? starts[name]
    : starts.waterfront;
}

// Soft footprints for objects excluded from the static sunlight bake.
export function contacts(site: T.Object3D, count: number) {
  const pixels = new Uint8Array(64 * 64 * 4).fill(255);
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels[i * 4 + 3] = 255 * (1 - T.MathUtils.smoothstep(r, 0.19, 1));
  }
  const map = new T.DataTexture(pixels, 64, 64);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const m = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x100d18,
      map,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    count,
  );
  m.frustumCulled = false;
  site.add(m);
  const o = new T.Object3D();
  return {
    reset() {
      m.count = 0;
      m.instanceMatrix.needsUpdate = true;
    },
    put(
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      angle: number,
      slope = 0,
    ) {
      o.position.set(x, y, z);
      o.rotation.set(0, angle, slope, "ZYX");
      o.scale.set(w, 1, d);
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    },
  };
}
