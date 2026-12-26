import { sightline } from "./sightline.ts";
import { avenue, sprays, planting } from "./avenue.ts";
import { farShore, horizonShader, dusk } from "./horizon.ts";
import { curtainWall } from "./facade.ts";
import { district } from "./downtown.ts";
import { launches } from "./launches.ts";
import { bridgeBounds, crossing } from "./crossing.ts";
import { promenade } from "./promenade.ts";
import { frontage } from "./frontage.ts";
import { quay } from "./quay.ts";
import { cityLight } from "./city-light.ts";
import * as T from "three";
import { sample, length } from "./flight.ts";
export const sunVector = new T.Vector3(-0.82, 0.53, 0.7).normalize();
function pattern(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function sunset(free = false, night = false) {
  const solids: import("./free.ts").Solid[] = [];
  function solid(
    x: number,
    z: number,
    w: number,
    d: number,
    top: number,
    bottom = 0,
  ) {
    solids.push({ x, z, w, d, top, bottom });
  }
  if (free) {
    solid(0, -131.4, 76, 19.1, 6.6);
    solid(-24.9, -131.6, 17.1, 15.6, 32);
    solid(24.9, -131.6, 17.1, 15.6, 23);
    solids.push(...bridgeBounds());
  }
  let seed = 94;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const world = new T.Scene();
  const lighting = cityLight();
  world.background = new T.Color(0xffbd82);
  const haze = new T.FogExp2(0xe3ac86, 0.0031);
  world.fog = haze;
  const sun = new T.DirectionalLight(0xffb462, 5.55);
  sun.target.position.set(105, 0, -95);
  sun.position.copy(sun.target.position).addScaledVector(sunVector, 440);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -260,
    right: 260,
    top: 210,
    bottom: -210,
    near: 10,
    far: 910,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.22;
  sun.shadow.bias = -0.00018;
  world.add(
    sun,
    sun.target,
    new T.HemisphereLight(
      night ? 0xaac7fe : 0xadcdfc,
      night ? 0x352e44 : 0x392446,
      night ? 1.02 : 1.28,
    ),
  );
  if (night) {
    haze.color.setHex(0x957e95);
    sun.color.setHex(0xffab73);
    sun.intensity = 3.85;
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(600, 40, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: sunVector }, ridge: { value: farShore() } },
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}",
      fragmentShader: night ? dusk : horizonShader,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -3;
  world.add(sky);
  const noise = pattern(512, (c) => {
    const pixels = c.createImageData(512, 512);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = rand() * 255;
      pixels.data[i + 1] = rand() * 255;
      pixels.data[i + 2] = rand() * 255;
      pixels.data[i + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
  });
  noise.colorSpace = T.NoColorSpace;
  const clock = { value: 0 };
  const visibility = night ? sightline(solids) : undefined;
  const glass = curtainWall(lighting, noise, night);
  if (night) world.userData.fractures = glass.userData.fractures;
  const hotel = quay(clock, undefined, world.userData.fractures);
  if (visibility)
    hotel.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent)
        visibility.register(o.material);
    });
  world.add(hotel);
  const traffic = frontage(world);
  const walkers = promenade(world);
  lighting.footprint(0, -131, 76, 19, 6.4);
  for (const side of [-1, 1])
    lighting.footprint(side * 24.9, -132, 16, 13, side < 0 ? 31 : 22);
  const ocean = new T.MeshLambertMaterial({ color: 0x246376 });
  ocean.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.uniforms.cityMap = { value: lighting.map };
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "varying vec3 shore;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n shore=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      lighting.shader +
      "varying vec3 shore;uniform float clock;uniform sampler2D grain;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec2 p=shore.xz;
 // Broad swells shear the finer capillary ripples across the channel.
 vec2 swell=texture2D(grain,p*vec2(.00062,.0015)+clock*vec2(.00041,-.00032)).rg-.5;
 vec2 chop=texture2D(grain,p*vec2(.0021,.006)+swell*.0016-clock*.0012).gb-.5;
 vec2 n=texture2D(grain,p*vec2(.006,.024)+chop*.002+clock*.0031).rg-.5;
 n=n*.58+chop*.83+swell*.46;
 vec3 V=normalize(cameraPosition-shore);
 vec3 N=normalize(vec3(n.x*.18,1.,n.y*.32));
 vec3 R=reflect(-V,N);
 float g=max(0.,dot(R,normalize(vec3(-.82,.53,.7))));
 float fres=pow(1.-clamp(dot(V,N),0.,1.),4.);
 float lit=clamp(outgoingLight.g*5.,.12,1.);
 float reflection=skyline(shore,R);
 float horizon=pow(1.-clamp(R.y,0.,1.),2.6);
 vec3 sky=mix(vec3(.19,.38,.55),vec3(.97,.54,.28),horizon);
 vec3 reflected=mix(sky,vec3(.061,.092,.13)+vec3(.23,.1,.036)*horizon,reflection);
 // Intersect the reflected ray with the crossing deck and the near pylon faces.
 float reach=6.48/max(R.y,.012);
 vec2 deck=p+R.xz*reach;
 float across=abs(deck.y+63.);
 float mirror=(1.-smoothstep(4.5,6.2,across))*step(abs(deck.x-16.),80.)*step(.01,R.y);
 float face=(-63.+sign(p.y+63.)*4.7-p.y)/(abs(R.z)<.001?.001:R.z);
 vec2 pier=shore.xy+R.xy*face;
 float u=pier.x-.16*max(0.,pier.y-6.);
 float column=min(min(abs(u+31.),abs(u-36.)),abs(u-75.));
 float structure=(1.-smoothstep(.46,1.18,column))*step(0.,face)*step(0.,pier.y)*step(pier.y,31.);
 reflected=mix(reflected,vec3(.024,.047,.069),mirror);
 reflected=mix(reflected,vec3(.41,.27,.16),structure*.78);
 float ribbon=(1.-smoothstep(.015,.125,abs(pier.y-6.68)))*step(abs(pier.x-16.),80.)*step(0.,face);
 reflected+=vec3(1.,.37,.084)*ribbon;
 vec3 deep=vec3(.009,.074,.092)*(.83+.46*swell.x+.3*chop.y);
 float glitter=pow(g,32.)*.45+pow(g,350.)*2.7;
 outgoingLight=deep*(.55+.45*lit)+mix(.18,.89,fres)*reflected*(.74+.26*lit)
   +vec3(1.,.56,.25)*glitter*lit*(1.-max(reflection,mirror));
 ${night ? `outgoingLight=outgoingLight*vec3(.36,.59,.78)+vec3(.005,.013,.047)+vec3(1.,.335,.12)*pow(max(0.,dot(R,normalize(vec3(.425,.173,-1.)))),52.)*(1.-reflection)+vec3(.085,.019,.049)*horizon;` : ""}
 #include <opaque_fragment>`,
      );
  };
  const water = new T.Mesh(new T.PlaneGeometry(1400, 1400), ocean);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  world.add(water);
  // Advance the original glazing seed to keep the lot and tree layout stable.
  for (let i = 0; i < 512; i++) {
    rand();
    rand();
    if (rand() < 0.5) rand();
  }

  const concrete = new T.MeshLambertMaterial();
  // Material breakup, joints and darkened parapet edges on broad roof slabs.
  concrete.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: noise };
    s.vertexShader =
      "varying vec4 slab;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    vec2 extent=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
    slab=vec4((instanceMatrix*vec4(position,1.)).xz,position.xz);
    if(normal.y<.9||min(extent.x,extent.y)<4.)slab.z=2.;
    `,
      );
    s.fragmentShader =
      "varying vec4 slab;uniform sampler2D grain;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      if(slab.z<1.){
        vec2 tile=fract(slab.xy*.54);
        float edge=max(abs(slab.z),abs(slab.w));
        float weather=texture2D(grain,slab.xy*.0025).g;
        float grit=texture2D(grain,slab.xy*.031).r;
        float joint=smoothstep(.477,.5,max(abs(tile.x-.5),abs(tile.y-.5)));
        outgoingLight*=.66+.18*weather+.16*grit-.145*joint-.23*smoothstep(.39,.49,edge);
      }
      #include <opaque_fragment>
    `,
      );
  };
  const paving = new T.MeshLambertMaterial();
  paving.onBeforeCompile = (s) => {
    s.uniforms.cityMap = { value: lighting.map };
    s.uniforms.stone = { value: noise };
    s.vertexShader =
      "varying vec3 walkway;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n walkway=(instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      lighting.shader +
      "uniform sampler2D stone; varying vec3 walkway;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec2 cell=abs(fract(walkway.xz*.82)-.5);
 float joint=smoothstep(.448,.5,max(cell.x,cell.y));
 float ao=texture2D(cityMap,cityUV(walkway.xz)).g;
 float rough=texture2D(stone,walkway.xz*.039).g;
 outgoingLight*=ao*(.85+.24*rough-.31*joint);
 #include <opaque_fragment>`,
      );
  };
  // Paint individually lit leaf clusters into a reusable canopy texture.
  const leaves = pattern(512, sprays);
  const foliage = new T.MeshLambertMaterial({
    map: leaves,
    side: T.DoubleSide,
    alphaTest: 0.44,
  });
  foliage.onBeforeCompile = (s) => {
    s.uniforms.windTime = clock;
    s.vertexShader =
      "uniform float windTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      transformed.x+=.012*uv.y*sin(1.72*windTime+instanceMatrix[3].x+position.y*3.);
    `,
      );
  };
  const asphalt = new T.MeshLambertMaterial();
  asphalt.onBeforeCompile = (s) => {
    s.uniforms.cityMap = { value: lighting.map };
    s.uniforms.grain = { value: noise };
    s.vertexShader =
      "varying vec3 pavement;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n pavement=(instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      lighting.shader +
      "varying vec3 pavement;uniform sampler2D grain;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec2 surface=pavement.xz;
 vec2 lane=abs(mod(surface,32.)-16.);
 float v=min(lane.x,lane.y);
 float wear=smoothstep(0.,.32,abs(abs(v-1.6)-.65));
 vec3 grainy=texture2D(grain,surface*.024).rgb;
 float ao=texture2D(cityMap,cityUV(surface)).g;
 float stripe=step(3.28,v)*step(v,3.37);
 float crack=step(.475,abs(fract(surface.x*.137)-.5))*step(.45,grainy.g);
 outgoingLight*=ao*(.66+grainy.r*.34+wear*.25-crack*.14);
 outgoingLight+=vec3(.35,.29,.185)*stripe*ao;
 #include <opaque_fragment>`,
      );
  };
  const cube = new T.BoxGeometry(),
    roundTower = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    disc = new T.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2),
    crown = new T.PlaneGeometry(1, 1);
  const uv = roundTower.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.PI);
  const dummy = new T.Object3D();
  type Item = { matrix: T.Matrix4; color: number };
  const groups = new Map<
    string,
    { material: T.Material; geometry: T.BufferGeometry; items: Item[] }
  >();
  // Still consume the seeded lot generator at the four new landings so
  // unrelated buildings and collision shapes keep their original locations.
  let reserved = false;
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    mat: T.Material = concrete,
    rot = 0,
    lean = 0,
    round = false,
  ) {
    if (reserved) return;
    if (free && mat === glass)
      solids.push({
        x,
        z,
        w,
        d,
        top: y + h / 2 + 0.35,
        bottom: Math.max(0, y - h / 2 - 0.22),
        round,
      });
    if (mat === glass) lighting.footprint(x, z, w, d, y + h / 2);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, rot, lean);
    dummy.updateMatrix();
    const geometry = round
      ? h < 0.08
        ? disc
        : roundTower
      : mat === foliage
        ? crown
        : cube;
    const chunk = round || mat instanceof T.MeshBasicMaterial ? 500 : 125;
    const key =
      geometry.id +
      "-" +
      mat.uuid +
      "-" +
      Math.floor((x + 64) / chunk) +
      "-" +
      Math.floor((z + 64) / chunk);
    if (!groups.has(key))
      groups.set(key, { material: mat, geometry, items: [] });
    groups.get(key)!.items.push({ matrix: dummy.matrix.clone(), color });
  }
  const street = avenue(block, foliage, glass);
  function tree(x: number, z: number, y = 1.1) {
    const h = 2 + rand() * 2,
      w = 3.2 + rand() * 1.95,
      a = rand() * Math.PI;
    if (!reserved) street.tree(x, z, y, h, w, a);
  }
  // Extra layers over the original baked waterfront planters.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = side * (5 + i * 7.15);
      for (let j = 0; j < 18; j++) {
        const angle = j * 2.4 + i;
        block(
          x + Math.cos(angle) * 1.75,
          2.04 + Math.sin(angle * 6) * 0.217,
          -108.82 + Math.sin(angle) * 0.51,
          1.29,
          1.45,
          1,
          j % 3 === 0 ? 0xbfce76 : 0xacc998,
          foliage,
          angle,
          0.15,
        );
      }
    }
  const buildings = district(
    block,
    glass,
    (x, z, y, size) => {
      for (const angle of [0, Math.PI / 2])
        block(
          x,
          y + 0.49 * size,
          z,
          1.66 * size,
          1.51 * size,
          1,
          0xc1cb94,
          foliage,
          angle,
        );
    },
    free ? solids : undefined,
  );
  const path = Array.from(
    { length: 540 },
    (_, i) => sample((length * i) / 540).position,
  );
  function gap(x: number, z: number) {
    let d = Infinity;
    for (const p of path) d = Math.min(d, (x - p.x) ** 2 + (z - p.z) ** 2);
    return Math.sqrt(d);
  }
  const land = (x: number, z: number) => z < -110 || x >= 96 || x <= -64;
  const lamps = 0xffdf93;

  for (let x = -288; x <= 480; x += 32)
    for (let z = -448; z <= 256; z += 32) {
      if (!land(x, z) || (z === -128 && Math.abs(x) <= 32)) continue;
      const dist = gap(x, z),
        detail = dist < 79;
      if (dist > 213) continue;
      reserved = false;
      block(x, 0.25, z, 32, 1.25, 32, 0x363c47, asphalt);
      reserved = z === -64 && [-96, -64, 96, 128].includes(x);
      if (reserved) {
        reserved = false;
        for (const edge of [-1, 1]) {
          block(x, 1, z + edge * 10, 31, 0.3, 7, 0x687044);
          block(x, 1.1, z + edge * 14, 31, 0.32, 1.8, 0xc7b49a);
        }
        reserved = true;
      }
      block(x, 0.93, z, 24, 0.28, 24, 0xa99f92, paving);
      if (detail) {
        for (let i = -14; i < 16; i += 6) {
          block(x + 15.95, 0.89, z + i, 0.12, 0.025, 3, 0xffd783);
          block(x + i, 0.89, z + 15.95, 3, 0.025, 0.12, 0xffd783);
        }
        for (let i = 0; i < 4; i++) tree(x - 10 + i * 6, z + 11);
        for (let i = 0; i < 4; i++)
          block(x + 13 + i * 1.5, 0.91, z + 11, 0.73, 0.03, 2.2, 0xdad5c7);
      }
      if (detail) {
        for (const side of [-1, 1]) {
          block(x + side * 11.8, 2.88, z - 9, 0.11, 3.75, 0.11, 0x262634);
          block(x + side * 12.4, 4.7, z - 9, 1.35, 0.13, 0.22, 0xffe398);
          block(x + side * 11.4, 2.45, z + 10, 0.27, 2.8, 0.35, 0x2a2826);
          block(
            x + side * 11.4,
            3.82,
            z + 10,
            0.31,
            0.28,
            0.39,
            side === 1 ? 0xff3208 : 0x6ff259,
          );
        }
      }
      const residential = x >= 224 && x <= 320 && (z === -128 || z === -96);
      if (residential) street.apartments(x, z);
      if (dist < 27 || rand() < 0.055) {
        if (residential) {
          if (!(dist < 27 && ((x + 2 * z) / 32) % 3 !== 0))
            for (let i = 0; i < 35; i++) rand();
          continue;
        }
        if (dist < 27 && ((x + 2 * z) / 32) % 3 !== 0) {
          const h = dist < 17 ? 3.8 : 6.5;
          block(x, 1.2, z, 19, 0.4, 16, 0x8d8374);
          block(x, h / 2 + 1.4, z, 18, h, 15, 0xacc2cf, glass);
          block(x, h + 1.5, z, 18.4, 0.35, 15.4, 0xc3bdae);
          for (const sign of [-1, 1]) {
            block(x, h + 1.9, z + sign * 7.45, 18.35, 0.53, 0.18, 0x999896);
            block(x + sign * 8.95, h + 1.9, z, 0.18, 0.52, 15, 0x999896);
          }
          if (!reserved)
            buildings.roof(
              x,
              h + 1.69,
              z,
              18,
              15,
              Math.abs(x + z),
              (x + z) % 64 === 0,
            );

          continue;
        }
        block(x, 1.12, z, 21, 0.16, 20, 0x526140);
        block(x, 1.23, z, 1.5, 0.065, 20, 0xad9a80);
        block(x, 1.24, z, 21, 0.065, 1.5, 0xad9a80);
        for (let i = 0; i < 7; i++)
          tree(x + rand() * 16 - 8, z + rand() * 15 - 8);
        continue;
      }
      const h = (dist < 49 ? 11 : 20) + rand() ** 1.6 * (dist < 49 ? 37 : 96);
      const w = 12 + rand() * 7,
        d = 12 + rand() * 6;
      // Preserve layout RNG across architectural changes.
      rand();
      rand();
      if (detail) {
        rand();
        for (let i = 5; i < h; i += rand() < 0.5 ? 7 : 14) {}
      }
      if (!reserved && !residential) buildings.tower(x, z, w, d, h, detail);
    }
  reserved = false;
  crossing(world, block);
  // Waterfront piers, promenades and moorings
  for (const x of [-48, 80]) {
    block(x, 1, -13, 6, 1.8, 188, 0xaa9981);
    for (let z = -100; z < 80; z += 8) {
      reserved = Math.abs(z + 63) < 7;
      tree(x, z, 1.9);
      reserved = false;
    }
    for (let z = -39; z < 62; z += 20) {
      const side = x < 0 ? 1 : -1;
      block(x + side * 9, 0.74, z, 18, 0.42, 2.08, 0x674735);
      for (let j = 0; j < 32; j++) {
        block(
          x + side * (2.82 + j * 0.48),
          0.99,
          z,
          0.468,
          0.123,
          2.12,
          [0xb48966, 0xa17951, 0xb59175, 0x996944][j % 4],
        );
      }
      for (let j = 0; j < 4; j++)
        for (const face of [-1, 1]) {
          const a = x + side * (4 + j * 4.55),
            b = z + face * 1.06;
          block(a, 0.73, b, 0.26, 1.98, 0.26, 0x49372c);
          block(a, 1.72, b, 0.29, 0.17, 0.29, 0xe2ded6);
          block(a + side * 0.51, 0.94, b, 0.29, 0.6, 0.24, 0x202532);
        }
    }
  }
  planting(world);
  lighting.bake();
  for (const { material, geometry, items } of groups.values()) {
    if (material !== asphalt && material !== paving)
      visibility?.register(material);
    const mesh = new T.InstancedMesh(geometry, material, items.length);
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix);
      mesh.setColorAt(i, new T.Color(item.color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    world.add(mesh);
  }
  const sail = launches(world, clock, noise);
  function update(
    t: number,
    distance: number,
    here = sample(distance).position,
  ) {
    haze.density =
      (night ? 0.00268 : 0.00336) -
      0.00107 * T.MathUtils.smoothstep(here.y, 22, 109);
    for (const obj of world.children)
      if (obj instanceof T.InstancedMesh && obj.frustumCulled) {
        const sphere = obj.boundingSphere!;
        obj.visible =
          t === 0 || sphere.center.distanceTo(here) - sphere.radius < 310;
      }
    hotel.visible = Math.hypot(here.x, here.z + 128) < 240;
    walkers(t, here);
    traffic(t, here);
    clock.value = t;
    sail(t, here);
  }
  return { world, update, solids, visibility };
}
