import { CatmullRomCurve3, MathUtils, Vector3, Matrix4 } from "three";

// The interceptor hugs the avenues between the 32 m tower blocks, breaking
// sight at intersections. Both escape lines meet back over the harbor.
function escapeRoute(west: boolean) {
  const points = [
    [0, 18, 0],
    [0, 18, -60],
    [0, 19, -88],
    [0, 20, -109],
    [1, 21, -131],
    [8, 21, -150],
    [16, 20, -171],
    [16, 14, -201],
    [16, 25, -231],
    ...(west
      ? [
          [16, 21, -257],
          [13, 20, -270],
          [1, 18, -272],
          [-34, 16, -272],
          [-47, 21, -270],
          [-48, 25, -253],
          [-48, 34, -197],
          [-48, 22, -145],
          [-48, 16, -96],
          [-48, 29, -51],
          [-26, 32, -14],
          [-12, 22, 33],
        ]
      : [
          [16, 20, -259],
          [17, 17, -271],
          [31, 14, -272],
          [45, 18, -275],
          [48, 22, -289],
          [50, 25, -302],
          [65, 28, -304],
          [112, 17, -304],
          [131, 20, -304],
          [142, 24, -302],
          [144, 29, -286],
          [144, 35, -251],
          [157, 20, -221],
          [174, 17, -204],
          [176, 24, -176],
          [176, 16, -118],
          [173, 25, -86],
          [157, 32, -80],
          [146, 37, -76],
          [144, 31, -54],
          [144, 22, -21],
          [144, 17, 4],
          [138, 18, 15],
          [110, 21, 16],
          [83, 21, 16],
          [56, 16, 36],
        ]),
    [7, 19, 69],
    [0, 18, 43],
  ];
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
    true,
  );
  curve.arcLengthDivisions = 6000;
  // Round the joins once at load time and reparameterize by arc length.
  const count = Math.ceil(curve.getLength() / 2);
  const smooth = Array.from({ length: count }, (_, i) => {
    const point = new Vector3();
    for (let j = -5; j <= 5; j++)
      point.addScaledVector(
        curve.getPointAt(((i + j + count) % count) / count),
        6 - Math.abs(j),
      );
    return point.multiplyScalar(1 / 36);
  });
  const path = new CatmullRomCurve3(smooth, true);
  path.arcLengthDivisions = 6000;
  path.getLength();
  return path;
}
export const routes = [escapeRoute(false), escapeRoute(true)];
const up = new Vector3(0, 1, 0);
export function rivalPose(distance: number, route = routes[0]) {
  const length = route.getLength();
  const point = (s: number) =>
    route.getPointAt((((s % length) + length) % length) / length);
  const position = point(distance);
  const heading = (s: number) =>
    point(s + 6)
      .sub(point(s - 6))
      .normalize();
  const forward = heading(distance);
  const bend = heading(distance - 6).cross(heading(distance + 12)).y;
  const turn = heading(distance + 3).angleTo(heading(distance + 28));
  return {
    position,
    forward,
    basis: new Matrix4().lookAt(position, position.clone().add(forward), up),
    bank: Math.atan(1.65 * bend),
    speed: 46 - 17 * MathUtils.smoothstep(turn, 0.12, 1.3),
  };
}
