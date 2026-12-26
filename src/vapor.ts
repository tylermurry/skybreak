import * as T from "three";

// A continuous strip follows the actual path. Each eye expands the strip
// around its tangent, with the same world-space density and wind in both eyes.
export function vapor(world: T.Scene, field: T.Data3DTexture) {
  const count = 1280, // Covers a full boosted shot plus a final 100 ms frame.
    step = 0.48;
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 6), 3);
  const tangent = new T.BufferAttribute(new Float32Array(count * 6), 3);
  const info = new T.BufferAttribute(new Float32Array(count * 6), 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("along", tangent);
  geometry.setAttribute("strand", info);
  const indices = [];
  for (let i = 0; i < count * 2 - 2; i += 2)
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  geometry.setIndex(indices);
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: { clock, field: { value: field } },
    vertexShader: `
   attribute vec3 along,strand;
   uniform float clock;
   varying vec3 path;
   varying float edge,age,lightSide;
   void main(){
     edge=strand.x; age=max(0.,clock-strand.y);
     float d=strand.z;
     vec3 p=position;
     p+=age*vec3(.86+.27*sin(d*1.39),.7+.21*sin(d*2.2),.13*cos(d));
     vec3 view=cameraPosition-p;
     vec3 side=cross(along,normalize(view));
     side/=max(length(side),.001);
     lightSide=dot(side,vec3(-.46,.82,-.34));
     float width=(.195+1.73*age+.105*(1.-exp(-age*26.)))*(1.+.075*sin(6.*d)+.09*sin(2.5*d));
     path=position+side*width*edge;
     gl_Position=projectionMatrix*viewMatrix*vec4(p+side*width*edge,1.);
   }`,
    fragmentShader: `
   precision highp sampler3D;
   uniform sampler3D field;
   varying vec3 path;
   varying float edge,age,lightSide;
   void main(){
     vec3 uv=path*.29-vec3(.09,.21,.07)*age;
     vec2 billow=texture(field,uv).rg;
     vec2 curl=texture(field,uv*3.2+billow.x*.32-age*.46).rg;
     float n=billow.x*.56+curl.x*.44;
     float x=edge+.24*(billow.x-.5);
     float body=1.-smoothstep(.06,.98,abs(x)+(.5-n)*.76);
     float density=body*(.48+n)*exp(-age*2.7)*smoothstep(0.,.005,age);
     float sun=clamp(.32+.32*billow.y+.18*curl.y+edge*lightSide*.68,0.,1.);
     vec3 color=mix(vec3(.12,.132,.16),vec3(.94,.79,.62),sun*sun);
     color+=vec3(.68,.21,.046)*exp(-age*125.);
     gl_FragColor=vec4(color,clamp(density,0.,.83)*(1.-smoothstep(.65,1.2,age)));
     #include <colorspace_fragment>
   }`,
  });
  const strip = new T.Mesh(geometry, material);
  strip.name = "Missile wake";
  strip.frustumCulled = false;
  strip.visible = false;
  world.add(strip);
  let used = 0,
    travel = 0,
    next = 0,
    last = 0;
  function reset() {
    strip.visible = false;
    used = travel = next = last = 0;
  }
  function append(p: T.Vector3, dir: T.Vector3, ds: number, dt: number) {
    if (ds <= 0) return;
    // Sample by distance so low frame rates can't open gaps in the wake.
    while (next <= travel + ds && used < count) {
      const offset = next - travel;
      for (const sign of [-1, 1]) {
        const i = used * 2 + (sign + 1) / 2;
        position.setXYZ(
          i,
          p.x + dir.x * offset,
          p.y + dir.y * offset,
          p.z + dir.z * offset,
        );
        tangent.setXYZ(i, dir.x, dir.y, dir.z);
        info.setXYZ(i, sign, clock.value + (dt * offset) / ds, next);
      }
      used++;
      next += step;
    }
    travel += ds;
    last = clock.value + dt;
    geometry.setDrawRange(0, Math.max(0, used - 1) * 6);
    position.needsUpdate = tangent.needsUpdate = info.needsUpdate = true;
    strip.visible = used > 1;
  }
  function update(dt: number) {
    clock.value += dt;
    if (clock.value - last > 1.2) strip.visible = false;
  }
  return { append, reset, update };
}
