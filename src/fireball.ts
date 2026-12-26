import * as T from "three";

// Tileable turbulence with a baked lighting gradient. Baking the octaves keeps
// the per-eye march to two filtered samples per step on the headset.
function cloudField() {
  const n = 64,
    size = n ** 3,
    f = new Float32Array(size);
  let seed = 771;
  for (let k = 4; k <= n; k *= 2) {
    const lattice = Float32Array.from(
      { length: k ** 3 },
      () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5,
    );
    const sample = (x: number, y: number, z: number) =>
      lattice[(x % k) + k * ((y % k) + k * (z % k))];
    const ease = (x: number) => x * x * (3 - 2 * x);
    const weight = 0.64 * Math.pow(4 / k, 0.65);
    for (let i = 0; i < size; i++) {
      const a = ((i % n) * k) / n,
        b = ((Math.floor(i / n) % n) * k) / n,
        c = (Math.floor(i / n / n) * k) / n;
      const x = Math.floor(a),
        y = Math.floor(b),
        z = Math.floor(c);
      const u = ease(a - x),
        v = ease(b - y),
        w = ease(c - z);
      let t = 0;
      for (let j = 0; j < 8; j++) {
        const dx = j & 1,
          dy = (j >> 1) & 1,
          dz = j >> 2;
        t +=
          sample(x + dx, y + dy, z + dz) *
          (dx ? u : 1 - u) *
          (dy ? v : 1 - v) *
          (dz ? w : 1 - w);
      }
      f[i] += t * weight;
    }
  }
  const data = new Uint8Array(size * 2);
  for (let i = 0; i < size; i++) {
    const x = i % n,
      y = Math.floor(i / n) % n,
      z = Math.floor(i / n / n);
    const lit = f[((x + n - 2) % n) + n * (((y + 3) % n) + n * ((z + 2) % n))];
    data[2 * i] = 255 * T.MathUtils.clamp(0.5 + f[i], 0, 1);
    data[2 * i + 1] = 255 * T.MathUtils.clamp(0.47 + 2.7 * (f[i] - lit), 0, 1);
  }
  const map = new T.Data3DTexture(data, n, n, n);
  map.format = T.RGFormat;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
const fragment = `
precision highp sampler3D;
uniform sampler3D field;
uniform float age;
uniform vec3 center;
uniform float radius;
varying vec3 surface;
void main(){
 vec3 eye=(cameraPosition-center)/radius;
 vec3 dir=normalize(surface-eye);
 float axis=-dot(eye,dir);
 vec3 mid=eye+axis*dir;
 float chord=sqrt(max(0.,1.-dot(mid,mid)));
 float entry=max(0.,axis-chord);
 float stepSize=(axis+chord-entry)/24.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 pos=eye+dir*(entry+stepSize*(.30+.40*jitter));
 vec4 sum=vec4(0.);
 float burn=1.-smoothstep(.025,1.16,age);
 float flash=exp(-age*24.);
 float rise=1.-exp(-age*5.);
 float cloud=1.-smoothstep(2.9,5.6,age);
 vec3 drift=vec3(-.036,-.175,.024)*age;
 for(int i=0;i<24;i++){
   vec3 q=pos;
   q.y+=rise*(.39*length(q.xz)-.13);
   vec3 uv=q*.66+drift+center*.013;
   vec2 base=texture(field,uv).rg;
   vec2 fine=texture(field,uv*3.52+drift*1.51+base.x*.38).rg;
   float noise=base.x*.68+fine.x*.32;
   float radial=length(q);
   float lobes=min(length(q-vec3(-.32,.17,.07)),length(q-vec3(.29,.13,-.12)));
   lobes=min(lobes,length(q-vec3(.12,-.19,.28)));
   float depth=max(.49-radial,.34-lobes)+(noise-.5)*.88;
   float density=smoothstep(-.095,.16,depth)*(7.+11.*noise);
   float opacity=1.-exp(-density*stepSize*cloud);
   float heat=burn*1.17-.84+depth*1.55+(fine.x-.5)*1.36-(base.x-.5)*1.48-q.y*.44+flash*.68;
   float light=clamp(.56*base.y+.32*fine.y+.58*q.y-.23*q.x+.07,0.,1.);
   vec3 smoke=mix(vec3(.009,.008,.011),vec3(.27,.217,.178),light*light*light);
   smoke+=vec3(.22,.032,.003)*burn*max(0.,.8-radial);
   vec3 fire=mix(vec3(.53,.029,.002),vec3(1.52,.27,.008),smoothstep(.29,.78,heat));
   fire=mix(fire,vec3(1.95,1.49,.74),smoothstep(.74,1.26,heat));
   vec3 color=mix(smoke,fire,smoothstep(.19,.58,heat));
   sum+=(1.-sum.a)*opacity*vec4(color,1.);
   if(sum.a>.985)break;
   pos+=dir*stepSize;
 }
 gl_FragColor=vec4(sum.rgb/max(sum.a,.001),sum.a*cloud*smoothstep(.92,1.58,length(eye)));
 #include <colorspace_fragment>
}`;
export function fireballs(world: T.Scene) {
  const field = cloudField(),
    geometry = new T.SphereGeometry(1, 24, 16);
  const volumes = Array.from({ length: 3 }, () => {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        field: { value: field },
        center: { value: new T.Vector3() },
        radius: { value: 1 },
        age: { value: 0 },
      },
      vertexShader: `varying vec3 surface;
 void main(){surface=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: fragment,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = "Afterburn fire volume";
    mesh.visible = false;
    mesh.renderOrder = 1;
    world.add(mesh);
    return { mesh, origin: new T.Vector3(), push: new T.Vector3(), age: 0 };
  });
  let next = 0;
  return {
    field,
    ignite(p: T.Vector3, n: T.Vector3) {
      const b = volumes[next++ % volumes.length];
      b.age = 0;
      b.mesh.visible = true;
      b.origin.copy(p);
      b.push.copy(n);
    },
    tick(dt: number) {
      for (const b of volumes) {
        if (!b.mesh.visible) continue;
        const t = (b.age += dt);
        if (t >= 5.6) {
          b.mesh.visible = false;
          continue;
        }
        const radius = 1.32 + 7.3 * (1 - Math.exp(-t * 10.8)) + t * 1.53;
        const m = b.mesh;
        m.position.copy(b.origin).addScaledVector(b.push, Math.min(3.6, t * 6));
        m.position.y += t * (1.5 + t * 0.54);
        m.position.x += t * t * 0.43;
        m.scale.setScalar(radius);
        const u = m.material.uniforms;
        u.center.value.copy(m.position);
        u.age.value = t;
        u.radius.value = radius;
      }
    },
    reset() {
      for (const v of volumes) v.mesh.visible = false;
    },
  };
}
