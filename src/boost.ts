import * as T from "three";
import type { Flight } from "./free.ts";

// Sample wingtip paths in city space. Reproject the wake into the current
// flight frame so the ribbons stay behind when the jet rolls or dodges.
function wake(jet: T.Group, city: T.Group) {
  const count = 32,
    positions = new T.BufferAttribute(
      new Float32Array(count * 4 * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry(),
    uv: number[] = [],
    indices: number[] = [];
  const paths = [-1, 1].map((side, n) => {
    for (let i = 0; i < count; i++) {
      const k = (n * count + i) * 2;
      uv.push(-1, i / (count - 1), 1, i / (count - 1));
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    return {
      side,
      points: Array.from({ length: count }, () => new T.Vector3()),
    };
  });
  geometry.setIndex(indices);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const strength = { value: 0 };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { strength },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      forceSinglePass: true,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; uniform float strength;
    void main(){
      float x=abs(v.x),t=v.y;
      float core=exp(-45.*x*x);
      vec3 c=mix(vec3(.018,.31,1.),vec3(.9,1.,1.),core);
      gl_FragColor=vec4(min(c,vec3(.7)),strength*(.55*core+.24*exp(-5.*x*x))*pow(max(0.,1.-t),1.7));
      #include <colorspace_fragment>
    }`,
    }),
  );
  mesh.frustumCulled = false;
  jet.parent!.add(mesh);
  const inv = new T.Matrix4(),
    p = new T.Vector3(),
    tip = new T.Vector3(),
    lastTip = new T.Vector3(),
    tangent = new T.Vector3(),
    width = new T.Vector3(),
    eye = new T.Vector3();
  let last = -1;
  return (time: number, flight: Flight) => {
    const mist = jet.userData.actuate
      ? Math.max(0, Math.abs(flight.bank) - 0.35) * 0.81
      : 0;
    mesh.visible =
      jet.visible && Math.max(mist, flight.glow, flight.trail) > 0.001;
    if (!mesh.visible) {
      last = -1;
      return;
    }
    if (last === time) return;
    jet.updateMatrix();
    city.updateMatrix();
    inv.copy(city.matrix).invert().multiply(jet.matrix);
    strength.value = Math.max(mist, flight.glow, flight.trail);
    const elapsed = time - last;
    const shift = Math.max(
      1,
      Math.round(
        elapsed * (flight.trick ? 72 : Math.max(66, flight.speed) * 2.6),
      ),
    );
    for (const { side, points } of paths) {
      tip
        .set(
          side * (jet.userData.actuate ? 2.8 : 3.74),
          0.06,
          jet.userData.actuate ? 1.22 : 1.69,
        )
        .applyMatrix4(inv);
      lastTip.copy(points[0]);
      if (last < 0 || elapsed < 0 || shift >= count)
        for (const point of points) point.copy(tip);
      else
        for (let i = count - 1; i >= 0; i--) {
          if (i >= shift) points[i].copy(points[i - shift]);
          else points[i].lerpVectors(tip, lastTip, i / shift);
        }
      for (let i = 0; i < count; i++) {
        p.copy(points[i]).applyMatrix4(city.matrix);
        const k = (side < 0 ? 0 : count * 2) + 2 * i,
          w = 0.12 + i * 0.009;
        // The trail can be horizontal on screen at the apex or in a hard turn.
        // Keep its width perpendicular to the projected flight path.
        if (flight.trick) {
          tangent
            .subVectors(
              points[Math.min(count - 1, i + 1)],
              points[Math.max(0, i - 1)],
            )
            .applyQuaternion(city.quaternion);
          eye.set(0, 12, 24).sub(p);
          width
            .crossVectors(tangent, eye)
            .normalize()
            .multiplyScalar(0.23 + i * 0.013);
        } else width.set(w, 0, 0);
        positions.setXYZ(k, p.x - width.x, p.y - width.y, p.z - width.z);
        positions.setXYZ(k + 1, p.x + width.x, p.y + width.y, p.z + width.z);
      }
    }
    positions.needsUpdate = true;
    last = time;
  };
}

// A short condensation sheet expands aft as the engines spool up.
function condensation(jet: T.Group) {
  const phase = { value: 0 };
  const cone = new T.Mesh(
    new T.CylinderGeometry(0.12, 1, 1, 64, 1, true).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { phase },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.NormalBlending,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float phase;
    void main(){
      float a=v.x*6.283185;
      float t=v.y+.018*sin(12.*a+phase*6.)+.012*sin(29.*a-10.*phase);
      float edge=exp(-1400.*(t-.14)*(t-.14));
      float mist=exp(-18.*(t-.26)*(t-.26))*(.82+.18*sin(41.*a+t*6.));
      gl_FragColor=vec4(.38,.58,.7,(.18*edge+.09*mist)*sin(phase*3.14159)*smoothstep(.0,.13,v.y));
      #include <colorspace_fragment>
    }`,
    }),
  );
  jet.add(cone);
  return (f: Flight) => {
    cone.visible = f.boosting && f.boostPhase > 0 && f.boostPhase < 1;
    phase.value = f.boostPhase;
    const radius = 1.2 + phase.value * 5.6;
    cone.scale.set(radius, radius * 0.75, 2 + phase.value * 3);
    cone.position.z = -2 + phase.value * 6;
  };
}

export function afterburner(jet: T.Group, city: T.Group, single = false) {
  const vapor = condensation(jet);
  const updateWake = wake(jet, city);
  const points: number[] = [],
    params: number[] = [],
    uv: number[] = [];
  function quad(
    x: number,
    y: number,
    z: number,
    width: number,
    length: number,
    kind: number,
    seed: number,
  ) {
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      points.push(x, y, z);
      params.push(width, length, kind, seed);
      uv.push(u, v);
    }
  }
  for (const side of single ? [0] : [-1, 1]) {
    quad(side * 0.81, 0, single ? 3.3 : 2.25, 1.18, 9, 0, side);
    quad(side * 0.81, 0, single ? 3.4 : 2.39, 3.6, 1.6, 1, side);
  }
  for (let i = 0; i < 64; i++) {
    const angle = i * 2.39996,
      r = 4.25 + ((i * 1.73) % 7);
    quad(
      Math.cos(angle) * r,
      Math.sin(angle) * r * 0.65,
      0,
      0.027 + 0.016 * (i % 3),
      2 + (i % 5) * 0.95,
      2,
      i * 0.618,
    );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("params", new T.Float32BufferAttribute(params, 4));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const power = { value: 0 },
    time = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { power, time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.NormalBlending,
    vertexShader: `
    attribute vec4 params;
    uniform float power,time;
    varying vec2 coord;
    varying float kind,fade,seed;
    void main(){
      coord=uv;kind=params.z;seed=params.w;fade=power;
      vec3 p=position;
      if(kind>1.5){
        float phase=fract(seed+time*(1.25+.45*fract(seed*17.)));
        p.z+=mix(-18.,9.,phase);
        fade*=sin(phase*3.14159);
      }
      // Billboard widths are specified in jet units. Convert to view units
      // just like the endpoints, including the miniature XR stage scale.
      float unitScale=length(modelViewMatrix[0].xyz);
      vec4 view;
      if(kind==1.){
        view=modelViewMatrix*vec4(p,1.);
        view.xy+=vec2(uv.x,uv.y*2.-1.)*params.xy*unitScale*.7;
      }else{
        p.z+=uv.y*params.y*(.24+.76*power);
        view=modelViewMatrix*vec4(p,1.);
        vec2 axis=modelViewMatrix[2].xy*view.z-modelViewMatrix[2].z*view.xy;
        vec2 across=length(axis)>.001?normalize(vec2(-axis.y,axis.x)):vec2(1.,0.);
        view.xy+=across*uv.x*params.x*unitScale;
      }
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader: `
    uniform float time;
    varying vec2 coord;
    varying float kind,fade,seed;
    void main(){
      float t=coord.y,x=coord.x;
      vec3 c;
      if(kind<.5){
        // Advect turbulent shear along a narrowing plume with shock diamonds.
        float flow=t*31.-time*19.+seed;
        float ripple=sin(flow+sin(flow*.67))+ .55*sin(2.7*flow+8.*x);
        float cell=abs(sin(19.*t-4.*t*t));
        float w=.32*(1.-.72*t)*(1.+.13*ripple+.18*cell);
        float r=abs(x+.021*t*ripple)/w;
        float plasma=exp(-1.5*r*r);
        float core=exp(-r*r*(3.+12.*cell))*(1.-t);
        c=vec3(.032,.07,.92)*exp(-.28*r*r)+vec3(.0,.8,1.)*plasma+
          vec3(1.7,1.65,1.3)*core;
        c*=pow(max(0.,1.-t),1.15);
      }else if(kind<1.5){
        vec2 q=vec2(x*2.25,t*2.-1.);
        float d=length(q);
        c=vec3(.12,.52,1.)*exp(-7.*d)+vec3(.68,.93,1.)*exp(-68.*d*d);
        c+=vec3(.035,.25,.64)*exp(-abs(q.y)*46.-abs(x)*4.);
        c*=(1.-smoothstep(.62,1.,abs(q.y)));
      }else{
        c=mix(vec3(.13,.58,1.),vec3(.85,.95,1.),fract(seed*3.));
        c*=exp(-4.*x*x)*sin(t*3.14159)*.25;
      }
      // Bounded source-over blending prevents overlapping streaks from
      // summing to white. Keep the transparent margins free of dark halos.
      float intensity=max(c.r,max(c.g,c.b));
      float opacity=fade*(1.-smoothstep(.62,1.,abs(x)))*min(1.,intensity);
      vec3 hue=c/max(.001,intensity);
      gl_FragColor=vec4(clamp(hue,0.,1.)*vec3(.48,.65,.75),
        opacity*(kind<.5?.88:kind<1.5?.38:.85));
      #include <colorspace_fragment>
    }`,
  });
  const fx = new T.Mesh(geometry, material);
  fx.frustumCulled = false;
  jet.add(fx);
  return (seconds: number, flight: Flight) => {
    vapor(flight);
    updateWake(seconds, flight);
    fx.visible = flight.glow > 0.001;
    power.value = flight.glow;
    time.value = seconds;
  };
}
