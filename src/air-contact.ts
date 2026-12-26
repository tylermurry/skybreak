import * as T from "three";

// Sweep the visible nose through each moving airframe. Express the previous
// tip in the fighter's current pose so even a crossing wing can intercept it.
export const tipLength = 0.875;
export function airContact(
  start: T.Vector3,
  end: T.Vector3,
  fleet: T.Group[],
  previous: T.Matrix4[],
  limit = 1,
) {
  const ray = new T.Raycaster(),
    origin = new T.Vector3(),
    dir = new T.Vector3(),
    inverse = new T.Matrix4();
  let contact: { index: number; point: T.Vector3 } | undefined;
  for (let i = 0; i < fleet.length; i++) {
    const jet = fleet[i];
    if (!jet.visible) continue;
    jet.updateMatrix();
    origin
      .copy(start)
      .applyMatrix4(inverse.copy(previous[i]).invert())
      .applyMatrix4(jet.matrix);
    dir.subVectors(end, origin);
    const length = dir.length();
    if (length < 1e-7 || origin.distanceTo(jet.position) > length + 8) continue;
    jet.updateWorldMatrix(true, true);
    ray.set(origin, dir.normalize());
    ray.far = length * limit;
    const hit = ray.intersectObjects(jet.userData.surfaces, false)[0];
    if (hit && hit.distance <= ray.far) {
      limit = hit.distance / length;
      contact = { index: i, point: hit.point };
    }
  }
  return contact;
}
