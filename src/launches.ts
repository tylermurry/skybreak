import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The three channels turn before the seawall and stay clear of the pylons.
// Each rail point represents the center of a boat, with the bow along local -Z.
export function channel(x: number, r: number) {
  const pts: T.Vector3[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const angle = (Math.PI * i) / 12;
      pts.push(
        new T.Vector3(
          x + side * r * Math.cos(angle),
          0,
          (side < 0 ? -78 : 117) + side * r * Math.sin(angle),
        ),
      );
    }
    for (let i = 1; i < 14; i++)
      pts.push(
        new T.Vector3(
          x - side * r,
          0,
          (side < 0 ? -78 : 117) - (side * 195 * i) / 14,
        ),
      );
  }
  const curve = new T.CatmullRomCurve3(pts, true);
  curve.arcLengthDivisions = 1200;
  return curve;
}
export const harborLanes = () => [
  channel(-16, 8),
  channel(15, 9),
  channel(54, 7),
];
export function launches(
  world: T.Scene,
  clock: { value: number },
  noise: T.Texture,
) {
  const pieces: T.BufferGeometry[] = [];
  function add(geo: T.BufferGeometry, tint: number, x = 0, y = 0, z = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const rgb = new T.Color(tint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(g);
  }
  const ivory = 0xf5f1dd,
    glass = 0x20384a,
    steel = 0xa8b1af,
    teak = 0xb7804e;
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
  ) {
    add(new T.BoxGeometry(w, h, d), tint, x, y, z);
  }
  function rod(a: number[], b: number[], radius = 0.025, tint = steel) {
    const start = new T.Vector3().fromArray(a),
      end = new T.Vector3().fromArray(b);
    const delta = end.clone().sub(start);
    const geo = new T.CylinderGeometry(
      radius,
      radius,
      delta.length(),
      6,
      1,
      true,
    );
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        delta.normalize(),
      ),
    );
    const mid = start.lerp(end, 0.5);
    add(geo, tint, mid.x, mid.y, mid.z);
  }
  // Longitudinal stations describe the sheer, flared chine and wraparound glazing.
  function loft(
    stations: number[][],
    y: number,
    h: number,
    bottom: number,
    top: number,
    tint: number,
  ) {
    const v: number[] = [],
      idx: number[] = [];
    for (const [z, w, rise] of stations) {
      const k = v.length / 3;
      v.push(
        -w * bottom,
        y + rise,
        z,
        w * bottom,
        y + rise,
        z,
        w * top,
        y + h + rise,
        z,
        -w * top,
        y + h + rise,
        z,
      );
      if (k)
        for (let j = 0; j < 4; j++) {
          const a = k + j,
            b = k + ((j + 1) % 4);
          idx.push(a - 4, b - 4, b, a - 4, b, a);
        }
    }
    const k = v.length / 3 - 4;
    idx.push(0, 2, 1, 0, 3, 2, k, k + 1, k + 2, k, k + 2, k + 3);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    add(flat, tint);
  }
  const hull = [
    [-5.4, 0.045, 0.36],
    [-4.5, 0.69, 0.22],
    [-3.2, 1.23, 0.1],
    [-1.3, 1.56, 0.035],
    [2, 1.6, 0],
    [4.35, 1.48, 0],
  ];
  loft(hull, -0.43, 1.18, 0.69, 0.98, 0x173149);
  loft(hull, 0.66, 0.09, 0.98, 1, 0xc88042);
  loft(hull, 0.75, 0.29, 1, 1, ivory);
  loft(hull, 1.04, 0.055, 1.01, 1.01, 0x283843);
  loft(hull, 1.095, 0.045, 0.91, 0.91, teak);
  const cabin = [
    [-2.9, 0.53, 0.04],
    [-2.1, 1.06, 0.045],
    [-0.6, 1.32, 0],
    [2.16, 1.19, 0],
  ];
  loft(cabin, 1.14, 0.34, 1, 0.96, ivory);
  loft(cabin.slice(1), 1.48, 0.84, 0.96, 0.79, glass);
  loft(cabin.slice(1), 2.32, 0.135, 0.91, 0.9, ivory);
  box(0, 2.47, 0.18, 1.52, 0.04, 2.42, glass);
  box(0, 1.18, 3.97, 2.73, 0.14, 1.92, teak);
  box(0, 1.36, 2.85, 2.29, 0.44, 0.83, ivory);
  box(0, 1.62, 2.56, 2.25, 0.26, 0.21, 0x946442);
  box(0, 1.18, -3.58, 1.21, 0.12, 1.19, ivory);
  box(0, 2.58, 1.48, 1.48, 0.21, 0.46, ivory);
  rod([0, 2.53, 1.48], [0, 3.38, 1.72], 0.048);
  rod([-0.44, 3.04, 1.63], [0.44, 3.04, 1.63], 0.05, ivory);
  for (const side of [-1, 1]) {
    for (const z of [-0.6, 1.98])
      rod([side * 1.23, 1.43, z], [side * 0.99, 2.35, z + 0.11], 0.047, ivory);
    for (let i = 1; i < hull.length; i++) {
      const [z, w, h] = hull[i],
        [z0, w0, h0] = hull[i - 1];
      rod([side * w, 1.09 + h, z], [side * w, 1.47 + h, z], 0.019);
      rod([side * w0, 1.47 + h0, z0], [side * w, 1.47 + h, z]);
    }
    for (let i = 0; i < 3; i++)
      box(side * 1.58, 1.19, 0.1 + i * 0.57, 0.09, 0.17, 0.36, steel);
    box(side * 0.64, 1.22, 4.68, 0.06, 0.055, 0.53, ivory);
  }
  const lanes = harborLanes();
  const fleet = [
    [0, 7, 4.4, 1.05],
    [0, 87, 4.4, 0.83],
    [0, 272, 4.4, 0.91],
    [0, 384, 4.4, 1.12],
    [1, 42, 5.8, 0.88],
    [1, 165, 5.8, 1.14],
    [1, 337, 5.8, 0.96],
    [2, 10, 3.6, 0.91],
    [2, 212, 3.6, 1.12],
  ];
  const boats = new T.InstancedMesh(
    mergeGeometries(pieces),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 36 }),
    fleet.length,
  );
  boats.frustumCulled = false;
  boats.receiveShadow = true;
  // A single strip mesh follows the vessel paths, including the U-turns.
  const steps = 16,
    strip = new T.BufferGeometry();
  const position = new T.BufferAttribute(
    new Float32Array(fleet.length * 2 * (steps + 1) * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < fleet.length; i++)
    for (let j = 0; j <= steps; j++) {
      const k = (i * (steps + 1) + j) * 2;
      uv.push(0, 1 - j / steps, 1, 1 - j / steps);
      if (j) indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  strip.setAttribute("position", position);
  strip.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  strip.setIndex(indices);
  const wake = new T.Mesh(
    strip,
    new T.ShaderMaterial({
      uniforms: { clock, grain: { value: noise } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D grain;uniform float clock;
   void main(){
    vec2 p=vec2((v.x-.5)*14.,(1.-v.y)*28.);
    float x=abs(p.x),t=p.y;
    float f=texture2D(grain,p*.007+vec2(0.,-.023*clock)).r;
    float n=texture2D(grain,p*.023-vec2(.001,.042)*clock).g;
    float choppy=(f-.5)*.52+(n-.5)*.24;
    float d=abs(x-.22*t-.38-choppy);
    float waves=1.-smoothstep(.03,.19+.033*t,d);
    float prop=(1.-smoothstep(.2,1.4+.064*t,x+choppy))*smoothstep(8.,11.,t);
    float foam=(waves+prop*.86)*smoothstep(0.,4.,t)*(1.-smoothstep(9.,28.,t))*(.19+.56*n+.27*f);
    float shadow=(1.-smoothstep(.95,2.4,length(vec2(x,(t-5.)*.33))));
    gl_FragColor=vec4(mix(vec3(.005,.032,.046),vec3(.64,.88,.87),smoothstep(.05,.5,foam)),clamp(foam+shadow*.78,0.,.93));
    #include <colorspace_fragment>
   }`,
    }),
  );
  wake.frustumCulled = false;
  const group = new T.Group();
  group.add(boats, wake);
  world.add(group);
  const obj = new T.Object3D(),
    p = new T.Vector3(),
    forward = new T.Vector3();
  const lengths = lanes.map((l) => l.getLength());
  // Precompute the sample positions and transverse vectors once, at 25 cm spacing.
  const samples = lanes.map((lane, i) => {
    const count = Math.ceil(lengths[i] * 4);
    return Array.from({ length: count }, (_, j) => {
      const point = lane.getPointAt(j / count),
        dir = lane.getTangentAt(j / count);
      return new T.Vector4(point.x, point.z, -dir.z, dir.x);
    });
  });
  const pathPoint = new T.Vector4();
  return (t: number, here: T.Vector3) => {
    group.visible = here.x < 258 && here.x > -230 && here.z > -308;
    if (!group.visible) return;
    fleet.forEach(([lane, start, speed, scale], i) => {
      const u = ((start + speed * t) / lengths[lane]) % 1;
      lanes[lane].getPointAt(u, p);
      lanes[lane].getTangentAt(u, forward);
      const yaw = Math.atan2(-forward.x, -forward.z);
      obj.rotation.set(
        0.016 * Math.sin(t * 1.82 + i),
        yaw,
        0.029 * Math.sin(t * 1.41 + i * 3),
        "YXZ",
      );
      obj.position.set(p.x, 0.056 * Math.sin(t * 2.2 + i), p.z);
      obj.scale.setScalar(scale);
      obj.updateMatrix();
      boats.setMatrixAt(i, obj.matrix);
      const path = samples[lane];
      for (let j = 0; j <= steps; j++) {
        const distance = 5 - (28 * j) / steps;
        const offset =
          ((1 + u + (distance * scale) / lengths[lane]) % 1) * path.length;
        const index = Math.floor(offset);
        pathPoint.lerpVectors(
          path[index],
          path[(index + 1) % path.length],
          offset - index,
        );
        const k = (i * (steps + 1) + j) * 2;
        const width = 7 * scale;
        position.setXYZ(
          k,
          pathPoint.x - width * pathPoint.z,
          0.046,
          pathPoint.y - width * pathPoint.w,
        );
        position.setXYZ(
          k + 1,
          pathPoint.x + width * pathPoint.z,
          0.046,
          pathPoint.y + width * pathPoint.w,
        );
      }
    });
    boats.instanceMatrix.needsUpdate = position.needsUpdate = true;
  };
}
