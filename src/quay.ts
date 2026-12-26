import { fractureShader } from "./fracture.ts";
import { atlas, type Patch } from "./bake.ts";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Hotel Seran. Metres relative to the waterfront parcel at (0, 0, -128).
// Pack static geometry by surface rather than issuing draws for each mullion.
export function quay(
  clock: { value: number },
  output?: { patches: Patch[]; triangles: number[] },
  fractures?: T.Vector4[],
) {
  const layout = atlas();
  const site = new T.Group();
  site.position.z = -128;
  let seed = 769;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const loader = new T.TextureLoader();
  function finish(id: string, scale: number, roughness: number) {
    const load = (kind: string) => {
      const t = output
        ? new T.Texture()
        : loader.load(
            import.meta.env.BASE_URL + "block/" + id + "_" + kind + ".jpg",
          );
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      t.repeat.set(1 / scale, 1 / scale);
      return t;
    };
    const map = load("diff");
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshStandardMaterial({
      map,
      normalMap: load("nor_gl"),
      normalScale: new T.Vector2(0.65, 0.65),
      roughness,
      vertexColors: true,
    });
  }
  const cement = finish("concrete_wall_007", 4, 0.84),
    paving = finish("concrete_pavement_02", 3.5, 0.81),
    tile = finish("patio_tiles", 4.6, 0.56),
    wood = finish("oak_wood_planks", 2.3, 0.48),
    road = finish("asphalt_02", 5, 0.94);
  const matte = new T.MeshLambertMaterial({ vertexColors: true });
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.34,
  });
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  const windows = new T.MeshBasicMaterial({ vertexColors: true });
  windows.onBeforeCompile = (s) => {
    if (fractures) s.uniforms.fractures = { value: fractures };
    s.vertexShader =
      "varying vec3 building; varying vec2 pane;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n building=(modelMatrix*vec4(position,1.)).xyz;pane=uv;",
      );
    s.fragmentShader =
      (fractures ? fractureShader : "") +
      "varying vec3 building; varying vec2 pane;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 v=normalize(building-cameraPosition);
 vec3 n=normalize(cross(dFdx(building),dFdy(building)));
 vec3 ray=reflect(v,n);
 float x=building.x+building.z;
 float a=fract(x*.55);
 float blinds=.62+.38*smoothstep(.15,.33,a);
 float drape=.82+.18*sin(x*28.);
 float fresnel=pow(1.-abs(dot(v,n)),3.);
 float skyline=step(ray.y,.09+.21*fract(sin(floor(ray.x*14.))*452.));
 vec3 reflected=mix(vec3(.055,.114,.17),vec3(.57,.41,.26),smoothstep(-.42,.2,ray.y));
 reflected*=1.-.65*skyline;
 float ledge=smoothstep(.0,.18,pane.y)*(1.-smoothstep(.86,1.,pane.y));
 outgoingLight=diffuseColor.rgb*blinds*drape*(.18+.64*ledge)+reflected*(.23+.48*fresnel)*(.24+.76*ledge);
 if(building.y<5.){
   vec2 shop=vec2(building.x+v.x*1.5,building.y+v.y*1.5);
   float shelf=step(.89,fract(shop.y*1.29));
   float item=step(.37,fract(shop.x*3.45))*step(.43,fract(shop.y*1.29));
   float inside=step(.14,pane.y)*step(pane.y,.72);
   outgoingLight*=vec3(.49,.57,.66);
   outgoingLight+=inside*(.08+.29*shelf+.16*item)*vec3(1.,.5,.2);
   outgoingLight+=vec3(1.,.64,.24)*step(.94,fract(shop.x*.55))*step(.79,pane.y);
 }
 ${
   fractures
     ? `
 // Loggia windows sit 2.34 metres inside the balcony collision envelope.
 vec3 contact=building;
 vec2 panel=pane;
 vec2 key=vec2(4.,13.);
 if(building.y>6.4 && abs(building.x)>16.){
   key.y=floor((building.y-6.42)/3.06);
   if(n.z>.9){
     contact.z=-123.8;
     key.x=floor((building.x-sign(building.x)*24.9)/3.12+.5);
     panel.x=fract(panel.x*2.);
   }else if(abs(n.x)>.9){
     contact.x=sign(building.x)*24.9+n.x*8.55;
     key.x=floor(panel.x*6.);
     panel.x=fract(panel.x*6.);
   }
 }
 outgoingLight=fracturePane(outgoingLight,diffuseColor.rgb*.3,contact,panel,key);`
     : ""
 }
 #include <opaque_fragment>`,
      );
  };
  const water = new T.MeshBasicMaterial({ vertexColors: true });
  water.onBeforeCompile = (s) => {
    s.uniforms.t = clock;
    s.vertexShader =
      "varying vec2 pool;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n pool=uv;",
      );
    s.fragmentShader =
      "uniform float t;varying vec2 pool;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec2 q=pool*vec2(21.,7.);vec2 p=q;
 float wave=0.;
 for(int i=0;i<4;i++){p=mat2(.8,-.6,.6,.8)*p*1.45;wave+=sin(p.x*3.+sin(p.y*2.6+t)+t*.8)*cos(p.y*2.-t*.5)*.23;}
 vec2 cell=abs(fract(q*4.+wave*.24)-.5);
 float lines=smoothstep(.44,.5,max(cell.x,cell.y));
 float edge=min(min(q.x,21.-q.x),min(q.y,7.-q.y));
 vec3 c=mix(vec3(.012,.49,.49),vec3(.008,.195,.28),smoothstep(.0,2.6,edge));
 outgoingLight=c*(.88+wave*.24-lines*.095)+vec3(.65,.91,1.)*pow(max(0.,1.-abs(wave)*2.),8.)*.19;
 outgoingLight+=vec3(1.,.9,.6)*smoothstep(.48,.7,wave);
 #include <opaque_fragment>`,
      );
  };
  type Acc = {
    bake: number[];
    p: number[];
    n: number[];
    uv: number[];
    rgb: number[];
    idx: number[];
  };
  const batches = new Map<T.Material, Acc>();
  const unit = new T.BoxGeometry(),
    rod = new T.CylinderGeometry(1, 1, 1, 8),
    plane = new T.PlaneGeometry();
  const matrix = new T.Matrix4(),
    v = new T.Vector3(),
    nm = new T.Matrix3(),
    tint = new T.Color(),
    obj = new T.Object3D();
  function piece(
    mat: T.Material,
    geometry: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!batches.has(mat))
      batches.set(mat, { bake: [], p: [], n: [], uv: [], rgb: [], idx: [] });
    const b = batches.get(mat)!,
      start = b.p.length / 3;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    matrix.copy(obj.matrix);
    nm.getNormalMatrix(matrix);
    tint.set(color);
    const { position, normal, uv } = geometry.attributes;
    const mapped =
      mat === wood ||
      mat === cement ||
      mat === paving ||
      mat === tile ||
      mat === road;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      b.p.push(v.x, v.y, v.z);
      if (mapped) {
        const side = Math.abs(normal.getX(i)) > 0.5,
          top = Math.abs(normal.getY(i)) > 0.5;
        b.uv.push(side ? v.z : v.x, top ? -v.z : v.y);
      } else b.uv.push(uv.getX(i), uv.getY(i));
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm);
      b.n.push(v.x, v.y, v.z);
      const ao =
        mat === glow || mat === windows || mat === water
          ? 1
          : 0.74 + 0.26 * uv.getY(i);
      b.rgb.push(tint.r * ao, tint.g * ao, tint.b * ao);
    }
    if (geometry === unit && mat !== glow) layout.unwrap(b.p, b.bake, start);
    else for (let i = 0; i < position.count; i++) b.bake.push(0.9999, 0.9999);
    if (geometry.index)
      for (const i of geometry.index.array) b.idx.push(start + i);
    else for (let i = 0; i < position.count; i++) b.idx.push(start + i);
  }
  function box(
    mat: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    piece(mat, unit, c, x, y, z, w, h, d, rx, ry, rz);
  }
  function round(
    mat: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    piece(mat, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z);
  }
  function pole(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: T.Material = metal,
    lean = 0,
  ) {
    piece(mat, rod, c, x, y, z, r, h, r, 0, 0, lean);
  }
  const stone = 0xfff4da,
    ivory = 0xfff5df,
    bronze = 0x8d6749,
    dark = 0x283139,
    teak = 0xc78249,
    light = 0xffcb77;
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    if (output) return;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdda3";
    ctx.font = "bold 111px Arial";
    ctx.fillText(text, 512, 83, 970);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const label = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    label.position.set(x, y, z);
    site.add(label);
  }
  // Limestone quay, tidal wall, service road and boardwalk
  box(cement, 0xb6ada4, 0, 0.05, 5, 96, 1.74, 42);
  box(road, 0xcccaca, 0, 0.932, 13, 96, 0.04, 5.9);
  box(paving, 0xe4d4be, 0, 1, 21, 96, 0.18, 10);
  box(paving, 0xe8dac7, 0, 1, -3, 96, 0.18, 26);
  box(wood, teak, 0, 1.1, 24.4, 96, 0.08, 2.65);
  for (const z of [10, 16, 25.89])
    box(cement, stone, 0, 1.05, z, 96, 0.19, 0.24);
  for (let x = -46; x < 48; x += 4) {
    box(matte, 0xefe4c7, x, 0.967, 13, 2, 0.018, 0.09);
    pole(dark, x, 1.59, 25.92, 0.043, 0.95);
    box(metal, 0xa5a098, x, 2.07, 25.92, 4.01, 0.059, 0.066);
    for (let j = 0; j < 2; j++)
      box(metal, dark, x, 1.43 + j * 0.29, 25.92, 4, 0.024, 0.025);
  }
  for (let x of [-16, 16])
    for (let i = 0; i < 8; i++)
      box(matte, ivory, x, 0.971, 10.6 + i * 0.68, 2.4, 0.012, 0.34);
  for (let x = -44; x <= 44; x += 8) {
    pole(dark, x, 3.15, 16.46, 0.055, 4.16);
    box(metal, dark, x, 5.23, 16.05, 0.16, 0.115, 1.0);
    box(glow, light, x, 5.159, 15.8, 0.13, 0.06, 0.53);
    pole(dark, x, 1.46, 9.76, 0.102, 0.8);
    pole(light, x, 1.72, 9.76, 0.11, 0.1, glow);
  }
  // A continuous shopping arcade supports the terrace.
  box(cement, stone, 0, 3.61, -3.4, 76, 5.18, 19.1);
  for (let i = -9; i <= 9; i++) {
    const x = i * 4;
    box(
      windows,
      i % 3 === 0 ? 0xbe713d : 0x624532,
      x,
      3.12,
      6.25,
      3.88,
      4.02,
      0.15,
    );
    for (let j = -1; j <= 1; j++)
      box(metal, dark, x + j * 1.22, 3.1, 6.36, 0.052, 4.06, 0.13);
    box(wood, teak, x + 1.92, 3.5, 6.46, 0.31, 4.8, 0.55);
    box(metal, dark, x, 5.12, 6.44, 4, 0.79, 0.35);
    box(glow, light, x, 4.67, 6.59, 3.5, 0.05, 0.05);
    if (Math.abs(i) > 1) {
      box(
        matte,
        i % 2 ? 0xe8d6ad : 0x285552,
        x,
        4.24,
        7.17,
        3.85,
        0.1,
        1.68,
        0,
        0.26,
      );
      box(matte, i % 2 ? 0xe8d6ad : 0x285552, x, 3.92, 7.95, 3.85, 0.28, 0.08);
    }
  }
  for (const [i, text] of [
    "NOA",
    "M A R E",
    "S O L",
    "S E R A N",
    "V E L A",
    "O N D A",
    "L U M E",
  ].entries())
    sign(text, (i - 3) * 8, 5.13, 6.63, 4.7, 0.68);
  box(wood, teak, 0, 4.35, 8.1, 10.5, 0.25, 3.8);
  box(glow, light, 0, 4.28, 10.025, 10.42, 0.05, 0.04);
  for (const s of [-1, 1]) pole(bronze, s * 4.85, 2.72, 9.56, 0.095, 3.3);
  box(tile, 0xffefdb, 0, 6.21, -3, 76.5, 0.34, 20.5);
  box(matte, ivory, 0, 6.39, 7.15, 76.5, 0.17, 0.2);
  // Hotel wings with individually furnished recessed loggias, glass and fins.
  for (const side of [-1, 1]) {
    const x = side * 24.9,
      floors = side < 0 ? 8 : 5;
    const top = 6.42 + floors * 3.06;
    box(cement, stone, x, (top + 6.4) / 2, -4.6, 15.7, top - 6.4, 12.6);
    for (let j = 0; j < floors; j++) {
      const y = 6.42 + j * 3.06;
      const setback = j === floors - 1 ? 1.1 : 0;
      round(
        matte,
        ivory,
        x,
        y + 0.095,
        -3.6,
        17.1,
        0.24,
        15.6 - setback,
        0.115,
      );
      box(wood, teak, x, y + 0.23, 2.82, 15.7, 0.05, 2.1 - setback);
      for (let room = -2; room <= 2; room++) {
        const a = x + room * 3.12;
        const color =
          random() < 0.23 ? 0xffae64 : random() < 0.47 ? 0x28343d : 0x443c35;
        box(windows, color, a, y + 1.58, 1.79, 3.04, 2.7, 0.14);
        box(metal, dark, a, y + 1.59, 1.89, 0.058, 2.7, 0.09);
        box(wood, teak, a + 1.51, y + 1.6, 2.45, 0.13, 2.92, 1.47);
        if (random() > 0.38) {
          box(matte, 0xe5d5b3, a - 0.63, y + 0.54, 2.61, 0.64, 0.47, 0.65);
          box(matte, 0xe5d5b3, a - 0.63, y + 0.92, 2.34, 0.63, 0.32, 0.12);
          pole(bronze, a + 0.32, y + 0.56, 2.57, 0.055, 0.62);
          pole(stone, a + 0.32, y + 0.88, 2.57, 0.36, 0.06);
        }
      }
      const edge = 3.96 - setback * 0.5;
      box(metal, bronze, x, y + 1.21, edge, 16.7, 0.065, 0.06);
      for (let k = -12; k <= 12; k++)
        box(metal, bronze, x + k * 0.685, y + 0.72, edge, 0.038, 1, 0.04);
      for (const s of [-1, 1]) {
        box(windows, 0x253442, x + s * 7.9, y + 1.6, -4.62, 0.14, 2.62, 12);
        box(metal, bronze, x + s * 8.37, y + 1.2, -3.78, 0.066, 0.066, 14.92);
        for (let k = 0; k < 8; k++)
          box(
            wood,
            teak,
            x + s * 8.19,
            y + 1.55,
            -10.35 + k * 1.79,
            0.61,
            2.99,
            0.16,
          );
      }
      box(glow, 0xffce83, x, y + 0.17, edge + 0.26, 16.4, 0.028, 0.03);
    }
    round(matte, ivory, x, top + 0.18, -3.57, 17.5, 0.44, 15.47, 0.2);
    box(tile, stone, x, top + 0.46, -3.5, 16.8, 0.14, 14.74);
    box(wood, teak, x, top + 1.34, -5.15, 9.8, 1.9, 7.65);
    for (let j = 0; j < 10; j++)
      box(metal, dark, x - 4.6 + j, top + 2.36, -5.15, 0.84, 0.11, 7.6);
    for (let j = 0; j < 5; j++) {
      box(
        wood,
        teak,
        x + side * (5.1 + j * 0.26),
        top / 2 + 3.32,
        4.34,
        0.137,
        top - 6,
        1.1,
      );
    }
  }
  // Infinity pool and wet deck
  box(wood, teak, 0, 6.425, 1.32, 28, 0.12, 11.5);
  box(matte, 0x74bfb2, 0, 6.515, 2.94, 21.6, 0.15, 7.58);
  box(water, 0xffffff, 0, 6.615, 2.94, 21, 0.08, 7);
  box(metal, 0x58d8d7, 0, 6.4, 6.71, 21, 0.5, 0.075);
  for (const z of [-0.75, 6.69])
    box(matte, ivory, 0, 6.6, z, 21.64, 0.13, 0.16);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const z = 5.72 - k * 1.43;
      box(wood, teak, s * 12.2, 6.7, z, 2.24, 0.28, 0.82);
      box(matte, ivory, s * 12.1, 6.91, z, 2.19, 0.16, 0.75);
      box(matte, ivory, s * 12.9, 7.11, z, 0.77, 0.19, 0.73, 0, 0, s * 0.47);
      box(matte, 0x25747d, s * 11.64, 7.01, z, 0.54, 0.06, 0.75);
    }
  }
  const canopy = new T.ConeGeometry(1.48, 0.58, 10);
  for (let i = -4; i <= 4; i++) {
    const x = i * 3.1;
    pole(bronze, x, 7.81, -2.71, 0.034, 2.68);
    piece(matte, canopy, ivory, x, 9.03, -2.71);
    pole(teak, x, 9.35, -2.71, 0.045, 0.13);
    pole(teak, x, 6.9, -2.71, 0.47, 0.82);
    for (let s of [-1, 1]) {
      box(matte, ivory, x + s * 0.84, 6.83, -2.71, 0.48, 0.56, 0.54);
      box(wood, teak, x + s * 1.04, 7.2, -2.71, 0.1, 0.26, 0.54);
    }
  }
  // Pergola, lanterns and lounge
  box(windows, 0x624230, 0, 7.83, -9, 21, 2.85, 5);
  for (const z of [-11.5, -6.2])
    for (let i = -4; i <= 4; i++)
      box(wood, teak, i * 2.7, 8, z, 0.17, 3.23, 0.17);
  for (let i = -23; i <= 23; i++)
    box(wood, teak, i * 0.51, 9.7, -8.84, 0.18, 0.19, 6.5);
  box(glow, light, 0, 9.43, -6.12, 21.6, 0.062, 0.06);
  // Deep green feather palms. Fronds use curved strips with cut leaflets.
  const frondMat = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  const fronds: number[] = [],
    leafColors: number[] = [];
  function palm(x: number, y: number, z: number, height: number) {
    const lean = (random() - 0.5) * 0.17;
    pole(0x76614a, x, y + height / 2, z, 0.12, height, matte, lean);
    const base = new T.Vector3(
      x - (Math.sin(lean) * height) / 2,
      y + height - 0.21,
      z,
    );
    pole(0x655030, base.x, base.y, z, 0.216, 0.69, matte);
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4 + random() * 0.25,
        len = 1.7 + random() * 1.43,
        rise = (j / 14) * 2.4 + 0.4;
      const color = new T.Color(
        [0x4b6326, 0x758238, 0x35553a, 0x49632d][j % 4],
      );
      const dir = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        side = new T.Vector3(-dir.z, 0, dir.x);
      const point = (t: number) =>
        base
          .clone()
          .addScaledVector(dir, t * len)
          .add(new T.Vector3(0, rise * t - 1.85 * t * t, 0));
      function tri(p: T.Vector3, q: T.Vector3, r: T.Vector3) {
        const shade = 0.64 + random() * 0.48;
        for (const pt of [p, q, r]) {
          fronds.push(pt.x, pt.y, pt.z);
          leafColors.push(color.r * shade, color.g * shade, color.b * shade);
        }
      }
      const count = 14;
      for (let k = 0; k < count; k++) {
        const t = k / count,
          p = point(t),
          q = point((k + 1) / count);
        for (const s of [-1, 1]) {
          const tip = q
            .clone()
            .addScaledVector(side, s * (0.11 + 0.35 * Math.sin(t * Math.PI)))
            .addScaledVector(dir, 0.23);
          tip.y -= 0.11 + random() * 0.24;
          tri(p, q, tip);
        }
      }
    }
  }
  const hedge = new T.MeshLambertMaterial({ vertexColors: true });
  hedge.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 leaf;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n leaf=position;",
      );
    s.fragmentShader =
      "varying vec3 leaf;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 cell=floor(leaf*vec3(21.,25.,23.));
 vec3 p=fract(cell*.1031);
 p+=dot(p,p.yzx+33.33);
 float fleck=fract((p.x+p.y)*p.z);
 outgoingLight*=.71+.48*fleck;
 outgoingLight+=vec3(.034,.045,.009)*smoothstep(.88,1.,fleck);
 #include <opaque_fragment>`,
      );
  };
  const bush = new T.IcosahedronGeometry(1, 0);
  function planter(x: number, y: number, z: number, w: number) {
    box(cement, stone, x, y + 0.26, z, w, 0.52, 1.3);
    for (let i = 0; i < w * 2.6; i++) {
      const r = 0.37 + random() * 0.34;
      piece(
        hedge,
        bush,
        random() > 0.5 ? 0x4d652f : 0x273f24,
        x - w * 0.5 + i * 0.38,
        y + 0.6,
        z + random() * 0.6 - 0.3,
        r,
        r,
        r,
        random(),
        random(),
      );
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [5, -1, -7]) {
      planter(s * 14.94, 6.4, z, 2);
      palm(s * 14.94, 6.4, z, 3 + random() * 1.2);
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (5 + i * 7.15);
      planter(x, 1.1, 19.18, 4.4);
      palm(x, 1.1, 19.18, 4.85 + random() * 2.85);
      box(wood, teak, x, 1.6, 20.28, 3.75, 0.14, 0.62);
      for (const dx of [-1.4, 1.4])
        box(metal, dark, x + dx, 1.34, 20.28, 0.11, 0.5, 0.51);
    }
  }
  const foliage = new T.BufferGeometry();
  foliage.setAttribute("position", new T.Float32BufferAttribute(fronds, 3));
  foliage.setAttribute("color", new T.Float32BufferAttribute(leafColors, 3));
  foliage.computeVertexNormals();
  const crowns = new T.Mesh(foliage, frondMat);
  crowns.castShadow = crowns.receiveShadow = true;
  site.add(crowns);
  // Wharf fixtures, mooring ladders and rub strips
  for (let x = -45; x < 46; x += 5) {
    pole(dark, x, 1.24, 25.38, 0.13, 0.29);
    box(metal, dark, x, 1.41, 25.38, 0.47, 0.12, 0.22);
    box(matte, 0x292624, x, 0.45, 26.1, 0.35, 1.33, 0.29);
    if (x % 3 === 0) {
      for (const dx of [-0.32, 0.32])
        pole(0xa9b3ae, x + 2 + dx, 0.78, 26.23, 0.034, 1.9);
      for (let j = 0; j < 5; j++)
        box(metal, 0x9c9990, x + 2, 0.17 + j * 0.28, 26.23, 0.64, 0.05, 0.05);
    }
  }
  if (output) {
    output.patches = layout.patches;
    for (const [m, b] of batches)
      if (m !== glow && m !== water)
        for (const i of b.idx)
          output.triangles.push(b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]);
    for (const i of fronds) output.triangles.push(i);
    return site;
  }
  const baked = loader.load(import.meta.env.BASE_URL + "block/visibility.png");
  baked.flipY = false;
  baked.generateMipmaps = false;
  baked.minFilter = T.LinearFilter;
  // Secondary dressing fits over the structural lightmap.
  const small = new T.BoxGeometry();
  function trim(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material = metal,
  ) {
    piece(mat, small, c, x, y, z, w, h, d);
  }
  for (const s of [-1, 1]) {
    const xc = s * 24.9,
      levels = s < 0 ? 8 : 5,
      roof = 6.42 + levels * 3.06;
    for (let i = 0; i < levels; i++) {
      const y = 6.42 + i * 3.06;
      for (let bay = -2; bay <= 2; bay++) {
        const x = xc + bay * 3.12;
        if ((bay + i * 3 + s) % 3 === 0 || random() < 0.18) {
          trim(0x806748, x, y + 0.48, 3.42, 2.37, 0.47, 0.56, wood);
          for (let j = 0; j < 8; j++)
            piece(
              hedge,
              bush,
              random() > 0.45 ? 0x618133 : 0x2f502b,
              x - 1 + j * 0.29,
              y + 0.72 + random() * 0.19,
              3.6,
              0.32,
              0.32 + random() * 0.3,
              0.33,
              random(),
            );
        }
        trim(bronze, x, y + 2.81, 2.1, 3, 0.15, 0.4);
        trim(0xffd592, x, y + 2.72, 2.17, 1.6, 0.044, 0.1, glow);
      }
    }
    for (let j = 0; j < 5; j++) {
      trim(0xded6bf, xc - 3.45 + 1.75 * j, roof + 2.84, -6.53, 1.43, 0.8, 1.6);
      pole(dark, xc - 3.45 + 1.75 * j, roof + 3.25, -6.53, 0.53, 0.07);
      for (let k = 0; k < 6; k++)
        trim(
          0xb5aba0,
          xc - 3.45 + 1.75 * j,
          roof + 3.31,
          -6.95 + k * 0.16,
          0.92,
          0.03,
          0.039,
        );
    }
    for (const z of [-10.6, 3.38]) {
      trim(0xede4d1, xc, roof + 0.78, z, 16.9, 0.49, 0.17, matte);
      for (let j = 0; j < 30; j++)
        piece(
          hedge,
          bush,
          random() > 0.55 ? 0x446132 : 0x768239,
          xc - 7.6 + j * 0.52,
          roof + 1.01,
          z - Math.sign(z) * 0.48,
          0.48,
          0.3 + random() * 0.4,
          0.48,
          random(),
        );
    }
    sign("S E R A N", xc, roof + 1.5, -1.28, 8.48, 1.13);
    for (let i = 0; i < 6; i++) {
      const a = s * (5 + i * 7.15);
      for (let k = 0; k < 18; k++)
        piece(
          hedge,
          bush,
          random() > 0.5 ? 0x6a8229 : 0x45612c,
          a + random() * 4.2 - 2.1,
          2.16 + random() * 0.19,
          18.7 + random(),
          0.23,
          0.34,
          0.23,
          random(),
        );
    }
    for (let k = 0; k < 16; k++) {
      const x = s * (18 + k * 1.1);
      piece(hedge, bush, 0x4e6723, x, 6.89, 6.24, 0.87, 0.53, 0.66, random());
      trim(0xae865e, x, 6.57, 6.3, 1.14, 0.38, 1.11, wood);
    }
    for (const z of [4.5, 5.1]) {
      const geometry = new T.TorusGeometry(0.31, 0.037, 5, 12, Math.PI);
      piece(metal, geometry, 0xeaefec, s * 10.34, 6.85, z);
      for (const dx of [-0.31, 0.31])
        pole(0xeaefec, s * 10.34 + dx, 6.7, z, 0.036, 0.34);
    }
    for (let k = 0; k < 8; k++) {
      const x = s * (3 + k * 4.2);
      trim(dark, x, 2.21, 6.4, 0.1, 2.12, 0.15);
      trim(0xf1c583, x, 2.13, 6.55, 0.043, 0.64, 0.055);
    }
  }
  // Cafe terraces at the outer ends of the podium
  for (const side of [-1, 1]) {
    const x = side * 35.85;
    for (const z of [-9, -5, -1, 3]) {
      pole(bronze, x, 6.84, z, 0.087, 0.96);
      pole(0xf8e5bd, x, 7.34, z, 0.62, 0.089);
      for (const dx of [-1, 1]) {
        trim(0x145558, x + dx, 6.84, z, 0.59, 0.62, 0.56, matte);
        trim(0xe5ce9a, x + dx * 1.22, 7.17, z, 0.09, 0.46, 0.6, matte);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (6.5 + i * 8);
      for (const dx of [-1, 1]) {
        pole(bronze, x + dx, 2.17, 6.78, 0.045, 2.27);
        pole(0xffd284, x + dx, 3.38, 6.78, 0.14, 0.34, glow);
      }
    }
  }
  // Ground contact shading for trees and street furniture.
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 128;
  const c = shadow.getContext("2d")!,
    gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(24,14,6,.77)");
  gradient.addColorStop(0.56, "rgba(24,14,6,.33)");
  gradient.addColorStop(1, "rgba(24,14,6,0)");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  const ao = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      piece(
        ao,
        plane,
        0xffffff,
        s * (5 + i * 7.15),
        1.102,
        19.4,
        8,
        4,
        1,
        -Math.PI / 2,
      );
  for (let i = -4; i <= 4; i++)
    piece(
      ao,
      plane,
      0xffffff,
      i * 3.1,
      6.51,
      -2.71,
      3.6,
      3.45,
      1,
      -Math.PI / 2,
    );
  for (const [m, b] of batches) {
    const g = new T.BufferGeometry();
    for (const [name, values, n] of [
      ["position", b.p, 3],
      ["normal", b.n, 3],
      ["color", b.rgb, 3],
      ["uv", b.uv, 2],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(values, n));
    g.setIndex(b.idx);
    g.setAttribute("uv1", new T.Float32BufferAttribute(b.bake, 2));
    if (m !== ao && m !== glow && m !== water) {
      const original = m.onBeforeCompile.bind(m);
      const key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + "-visibility";
      m.onBeforeCompile = (shader, renderer) => {
        original(shader, renderer);
        shader.uniforms.visibilityMap = { value: baked };
        shader.vertexShader =
          "attribute vec2 atlasCoord; varying vec2 bakedUV;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n bakedUV=atlasCoord;",
          );
        shader.fragmentShader =
          "uniform sampler2D visibilityMap; varying vec2 bakedUV;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 vec2 indirect=texture2D(visibilityMap,bakedUV).rg;
 outgoingLight*=mix(vec3(.16,.125,.113),vec3(1.13,1.1,1.06),indirect.r);
 outgoingLight+=diffuseColor.rgb*indirect.g*vec3(.36,.16,.056);
 #include <opaque_fragment>`,
          );
      };
      g.setAttribute("atlasCoord", g.getAttribute("uv1"));
    }
    const mesh = new T.Mesh(g, m);
    mesh.castShadow = m !== ao && m !== glow && m !== water;
    mesh.receiveShadow = true;
    site.add(mesh);
  }
  return site;
}
