import { livery, unwrap, type Skin } from "./livery.ts";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function missile() {
  const m = new T.Group();
  const paint = new T.MeshPhongMaterial({ color: 0xcad2d9 });
  function part(g: T.BufferGeometry, z: number, mat: T.Material = paint) {
    const o = new T.Mesh(g, mat);
    o.position.z = z;
    m.add(o);
    return o;
  }
  part(new T.CylinderGeometry(0.053, 0.053, 1.33, 10).rotateX(-Math.PI / 2), 0);
  part(
    new T.ConeGeometry(0.053, 0.21, 10).rotateX(-Math.PI / 2),
    -0.77,
    new T.MeshPhongMaterial({ color: 0x394756 }),
  );
  for (const z of [-0.49, 0.51])
    for (const a of [0, Math.PI / 2])
      part(new T.BoxGeometry(0.014, z > 0 ? 0.33 : 0.21, 0.166).rotateZ(a), z);
  part(
    new T.CylinderGeometry(0.055, 0.055, 0.061, 10).rotateX(-Math.PI / 2),
    -0.22,
    new T.MeshBasicMaterial({ color: 0xffb12d }),
  );
  // Collapse the body, seeker and fins to one draw for each carried missile.
  const pieces = m.children.map((obj) => {
    const part = obj as T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>;
    const g = part.geometry.toNonIndexed().translate(0, 0, part.position.z);
    const data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3)
      part.material.color.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    return g;
  });
  m.clear();
  m.add(
    new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshPhongMaterial({ vertexColors: true }),
    ),
  );
  return m;
}
export function viper(hostile = false) {
  const jet = new T.Group(),
    pieces: T.BufferGeometry[] = [];
  const steel = hostile ? 0xffe343 : 0x6d7987,
    grey = hostile ? 0xffcc08 : 0x8895a1,
    accent = hostile ? 0x0a1021 : 0x33414d,
    dark = 0x192333;
  const mat = new T.MeshPhongMaterial({
    map: livery(),
    vertexColors: true,
    shininess: 31,
    specular: 0x414852,
    side: T.DoubleSide,
  });
  // Keep the high-visibility yellow readable in tower shadows. Preserve
  // the panel texture, dark recognition stripes, canopy and exhaust.
  if (hostile)
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*.68*step(.5,vColor.r)*step(vColor.b,.16);
    `,
      );
    };
  function part(
    g: T.BufferGeometry,
    c: number,
    x = 0,
    y = 0,
    z = 0,
    skin: Skin = "plain",
  ) {
    const a = g.index ? g.toNonIndexed() : g;
    a.deleteAttribute("uv");
    a.translate(x, y, z);
    unwrap(a, skin);
    const colors = new Float32Array(a.attributes.position.count * 3),
      color = new T.Color(c);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    a.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(a);
  }
  function rings(c: number, sections: number[][]) {
    const p: number[] = [],
      ix: number[] = [];
    for (const [z, w, h, y] of sections) {
      const k = p.length / 3;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        p.push(Math.cos(a) * w, y + Math.sin(a) * h, z);
        const u = k + i,
          v = k + ((i + 1) % 24);
        if (k) ix.push(u - 24, v - 24, u, u, v - 24, v);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    part(g, c, 0, 0, 0, "body");
  }
  rings(0x526073, [
    [-4.29, 0.012, 0.012, -0.1],
    [-3.85, 0.156, 0.17, -0.072],
    [-3.16, 0.332, 0.33, -0.04],
  ]);
  rings(steel, [
    [-3.16, 0.333, 0.331, -0.04],
    [-2.5, 0.41, 0.43, 0],
    [-1.48, 0.47, 0.5, 0],
    [-0.44, 0.54, 0.51, 0.01],
    [1.8, 0.564, 0.47, 0],
    [2.68, 0.45, 0.42, 0],
    [3.01, 0.38, 0.38, 0],
  ]);
  rings(grey, [
    [-2.34, 0.35, 0.12, -0.05],
    [-0.89, 0.83, 0.22, -0.04],
    [1.57, 0.92, 0.22, -0.04],
    [2.64, 0.61, 0.13, 0],
    [2.94, 0.368, 0.125, 0],
  ]);
  rings(grey, [
    [-1.78, 0.367, 0.205, -0.407],
    [-1.61, 0.425, 0.25, -0.411],
    [-0.15, 0.524, 0.327, -0.31],
    [1.78, 0.43, 0.27, -0.16],
  ]);
  part(
    new T.SphereGeometry(1, 16, 10).scale(0.35, 0.186, 0.051),
    dark,
    0,
    -0.41,
    -1.78,
  );
  const ball = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => part(new T.SphereGeometry(1, 16, 10).scale(w, h, d), c, x, y, z);
  ball(0, 0.54, -1.83, 0.238, 0.25, 0.395, dark);
  ball(0, 0.718, -1.94, 0.146, 0.149, 0.15, grey);
  ball(0, 0.735, -2.02, 0.139, 0.086, 0.109, dark);
  const canopy = new T.Mesh(
    new T.SphereGeometry(1, 32, 16).scale(0.362, 0.475, 1.098),
    new T.MeshPhongMaterial({
      color: 0x213052,
      transparent: true,
      opacity: 0.63,
      shininess: 110,
      specular: 0xffceb1,
      envMap: new T.CubeTextureLoader().load(
        Array.from(
          { length: 6 },
          (_, i) => import.meta.env.BASE_URL + "street/" + i + ".jpg",
        ),
      ),
      reflectivity: 0.46,
      combine: T.MixOperation,
    }),
  );
  canopy.position.set(0, 0.398, -1.745);
  jet.add(canopy);
  part(
    new T.TorusGeometry(0.34, 0.023, 6, 32).scale(1, 1.31, 1),
    dark,
    0,
    0.398,
    -1.443,
  );
  function plate(p: number[][], thickness = 0.052) {
    const path = new T.Shape(p.map(([x, z]) => new T.Vector2(x, z)));
    return new T.ExtrudeGeometry(path, {
      depth: thickness,
      bevelEnabled: false,
    }).rotateX(Math.PI / 2);
  }
  const flaps: T.Mesh[] = [],
    stores: T.Group[] = [];
  for (const s of [-1, 1]) {
    const wing = (points: number[][], y: number, c: number) =>
      part(plate(points.map(([x, z]) => [s * x, z])), c, 0, y, 0, "wing");
    wing(
      [
        [0.42, -1.54],
        [0.84, -0.95],
        [2.83, 0.89],
        [2.83, 1.49],
        [0.52, 1.7],
      ],
      0.058,
      grey,
    );
    wing(
      [
        [0.81, -0.91],
        [2.81, 0.92],
        [2.81, 1.05],
        [0.83, -0.72],
      ],
      0.063,
      steel,
    );
    wing(
      [
        [2.26, 0.42],
        [2.5, 0.64],
        [2.5, 1.49],
        [2.26, 1.51],
      ],
      0.068,
      accent,
    );
    wing(
      [
        [2.12, 0.291],
        [2.16, 0.33],
        [2.16, 1.517],
        [2.12, 1.52],
      ],
      0.067,
      accent,
    );
    wing(
      [
        [0.81, 1.26],
        [2.805, 1.166],
        [2.805, 1.195],
        [0.81, 1.3],
      ],
      0.067,
      dark,
    );
    const flap = new T.Mesh(
      plate([
        [s * 0.424, 0],
        [s * 0.89, -0.18],
        [s * 1.84, 0.655],
        [s * 1.78, 1.041],
        [s * 0.58, 1.216],
      ]),
      mat,
    );
    unwrap(flap.geometry, "wing", 1.87);
    const tint = new T.Color(grey),
      colors = new Float32Array(flap.geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    flap.geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    flap.position.set(0, -0.061, 1.87);
    flaps.push(flap);
    jet.add(flap);
    part(new T.BoxGeometry(0.094, 0.093, 1.18), steel, s * 2.8, 0.047, 1.11);
    part(new T.BoxGeometry(0.083, 0.24, 0.78), dark, s * 1.87, -0.102, 0.739);
    const m = missile();
    m.position.set(s * 1.87, -0.246, 0.67);
    jet.add(m);
    stores.push(m);
    const nav = new T.Mesh(
      new T.SphereGeometry(0.052, 8, 6),
      new T.MeshBasicMaterial({ color: s < 0 ? 0xff2539 : 0x45ffcb }),
    );
    nav.position.set(s * 2.817, 0.081, 1.22);
    jet.add(nav);
    for (let j = 0; j < 6; j++)
      part(
        new T.BoxGeometry(0.009, 0.008, 0.25),
        steel,
        s * (1.06 + 0.189 * j),
        0.061,
        1.36,
      );
    if (s === 1)
      for (const z of [-0.3, 0.2, 1.9, 2.41])
        part(
          new T.TorusGeometry(z > 2 ? 0.476 : 0.526, 0.009, 4, 24),
          dark,
          0,
          0,
          z,
        );
  }
  for (const s of hostile ? [-1, 1] : [0]) {
    function fin(points: number[][], c: number, off = 0) {
      part(
        plate(points, 0.063).rotateZ(Math.PI / 2 + s * 0.29),
        c,
        s * 0.48 - 0.03 + off,
        0.25,
        0,
        "fin",
      );
    }
    fin(
      [
        [0, 0.06],
        [0.31, 0.89],
        [1.536, 2.23],
        [1.523, 2.73],
        [0.18, 2.58],
        [0, 2.87],
      ],
      steel,
    );
    fin(
      [
        [1.25, 1.934],
        [1.54, 2.23],
        [1.53, 2.74],
        [1.25, 2.71],
      ],
      accent,
      0.005,
    );
    fin(
      [
        [1.25, 1.934],
        [1.54, 2.23],
        [1.53, 2.74],
        [1.25, 2.71],
      ],
      accent,
      -0.005,
    );
  }
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * i) / 9;
    part(
      new T.BoxGeometry(0.142, 0.045, 0.529)
        .rotateX(0.109)
        .translate(0, 0.365, 0)
        .rotateZ(a),
      i % 2 ? 0x464955 : 0x292b35,
      0,
      0,
      3.045,
    );
  }
  const hull = new T.Mesh(mergeGeometries(pieces), mat);
  hull.name = "Airframe";
  jet.add(hull);
  const halo = document.createElement("canvas");
  halo.width = halo.height = 128;
  const context = halo.getContext("2d")!,
    ramp = context.createRadialGradient(64, 64, 1, 64, 64, 64);
  ramp.addColorStop(0, "#fffffc");
  ramp.addColorStop(0.18, "#ffe9aaee");
  ramp.addColorStop(0.3, "#ff5a21bc");
  ramp.addColorStop(0.55, "#ff2c3828");
  ramp.addColorStop(1, "#ff010000");
  context.fillStyle = ramp;
  context.fillRect(0, 0, 128, 128);
  const haloMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(halo),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const fire = new T.Mesh(new T.PlaneGeometry(2.34, 2.34), haloMat);
  fire.position.z = 3.36;
  jet.add(fire);
  const core = new T.Mesh(
    new T.CircleGeometry(0.328, 32),
    new T.MeshBasicMaterial({ color: 0xffbd7e }),
  );
  core.position.z = 3.299;
  jet.add(core);
  // The luminous halo and translucent exhaust are not solid surfaces.
  if (hostile)
    jet.userData.surfaces = [
      hull,
      core,
      canopy,
      ...flaps,
      ...stores.map((s) => s.children[0]),
    ];
  const plume = new T.Mesh(
    new T.ConeGeometry(0.315, 1, 24, 1, true).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({
      color: hostile ? 0xff6320 : 0xff8546,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  plume.material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying float axial;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\naxial=position.z+.5;",
      );
    s.fragmentShader =
      "varying float axial;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      diffuseColor.a*=pow(max(0.,1.-axial),2.)*(.65+.35*cos(axial*18.));
      #include <opaque_fragment>`,
      );
  };
  plume.position.z = 3.8;
  jet.add(plume);
  jet.userData.actuate = (
    bank: number,
    lift: number,
    glow: number,
    side: number,
  ) => {
    flaps.forEach((m, i) => {
      m.rotation.x = 0.24 * lift + (i ? 1 : -1) * 0.33 * bank;
      stores[i].visible = side !== i;
    });
    haloMat.opacity = 0.91 - glow * 0.81;
    plume.scale.z = 0.78 + glow * 1.78;
    plume.position.z = 3.3 + plume.scale.z * 0.5;
  };
  if (hostile) jet.scale.setScalar(1.46);
  return jet;
}

// Keep the hot core inside the exhaust geometry in both eyes. Its brightness
// falls off across the nozzle and along the turbulent end of the plume.
export function missilePlume() {
  const mesh = new T.Mesh(
    new T.ConeGeometry(0.11, 1.85, 16, 24, true).rotateX(Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock: { value: 0 } },
      vertexShader: `uniform float clock;varying vec2 v; varying float rim;
   void main(){
     v=uv;
     vec3 flame=position;
     float axial=uv.y;
     float ripple=.085*sin(axial*28.-clock*27.)+.09*sin(axial*49.+uv.x*25.13-clock*95.);
     flame.xy*=(.47+.68*smoothstep(0.,.19,axial))*(1.+ripple*axial);
     vec4 p=modelViewMatrix*vec4(flame,1.);
     rim=max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
     gl_Position=projectionMatrix*p;
   }`,
      fragmentShader: `varying vec2 v;varying float rim;uniform float clock;
   void main(){
     float t=v.y;
     float heat=clamp(1.28*rim+.35-.94*t+.1*sin(t*34.-clock*13.)+.05*sin(v.x*63.+clock*48.),0.,1.);
     vec3 color=mix(vec3(.99,.085,.008),vec3(1.,.62,.23),smoothstep(.18,.63,heat));
     color=mix(color,vec3(.89,.94,1.),smoothstep(.6,1.,heat));
     gl_FragColor=vec4(color,(1.-smoothstep(.08,1.,t))*smoothstep(.04,.39,rim)*(.8+.2*sin(t*34.-clock*14.)));
     #include <colorspace_fragment>
   }`,
    }),
  );
  mesh.position.z = 1.59;
  return mesh;
}
