import * as T from "three";
import type { Solid } from "./free.ts";

// The jet and the city have different scene roots. Transform both endpoints
// into city metres and share the same sight line between eyes, even on a lean.
export function sightline(solids: Solid[]) {
  const blockers = Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0));
  const extents = Array.from({ length: 4 }, () => new T.Vector3());
  const origin = new T.Vector3(),
    axis = new T.Vector3(),
    scratch = new T.Vector3();
  const length = { value: 0 };
  const materials = new Set<T.Material>();
  function track(
    eyes: readonly T.Camera[],
    inverse: T.Matrix4,
    jet: T.Object3D,
  ) {
    for (const b of blockers) b.w = 0;
    length.value = 0;
    if ((!jet.visible && !jet.userData.wreck) || !eyes.length) return;
    origin.set(0, 0, 0);
    for (const eye of eyes)
      origin.add(scratch.setFromMatrixPosition(eye.matrixWorld));
    origin.multiplyScalar(1 / eyes.length).applyMatrix4(inverse);
    jet.getWorldPosition(axis).applyMatrix4(inverse).sub(origin);
    length.value = axis.length();
    axis.normalize();
    // Check the sight segment against nearby building sections only. The
    // distance ramp brings back whole facades as the camera clears the corner.
    for (const b of solids) {
      if (b.w < 4 || b.d < 4 || b.top - b.bottom < 3) continue;
      const reach = length.value + 6;
      if (
        Math.abs(b.x - origin.x) > reach + b.w / 2 ||
        Math.abs(b.z - origin.z) > reach + b.d / 2
      )
        continue;
      let gap = Infinity;
      for (let t = 0; t < length.value - 1; t += 1) {
        scratch.copy(origin).addScaledVector(axis, t);
        const dx = Math.abs(scratch.x - b.x),
          dz = Math.abs(scratch.z - b.z);
        const lateral = b.round
          ? (Math.hypot(dx / b.w, dz / b.d) - 0.5) * Math.min(b.w, b.d)
          : Math.max(dx - b.w / 2, dz - b.d / 2);
        gap = Math.min(
          gap,
          Math.max(lateral, scratch.y - b.top, b.bottom - scratch.y),
        );
        if (gap <= 0) break;
      }
      // Restore the impact facade unless it actually crosses the camera ray.
      if (gap >= 4.2 || (jet.userData.wreck && gap > 0)) continue;
      const fade = 1 - T.MathUtils.smoothstep(gap, 0.6, 4.2);
      let slot = 0;
      for (let i = 1; i < blockers.length; i++)
        if (blockers[i].w < blockers[slot].w) slot = i;
      if (blockers[slot].w >= fade) continue;
      blockers[slot].set(b.x, (b.bottom + b.top) / 2, b.z, fade);
      extents[slot].set(
        b.w / 2 + 2.3,
        (b.top - b.bottom) / 2 + 3,
        b.d / 2 + 2.3,
      );
    }
  }
  function register(m: T.Material) {
    if (materials.has(m)) return;
    materials.add(m);
    const compile = m.onBeforeCompile.bind(m),
      key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-sightline";
    m.onBeforeCompile = (s, renderer) => {
      compile(s, renderer);
      s.uniforms.viewOrigin = { value: origin };
      s.uniforms.blockers = { value: blockers };
      s.uniforms.extents = { value: extents };
      s.uniforms.viewAxis = { value: axis };
      s.uniforms.viewLength = length;
      s.vertexShader =
        "varying vec3 viewOffset;uniform vec3 viewOrigin;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `
    vec4 viewPoint=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     viewPoint=instanceMatrix*viewPoint;
    #endif
    viewOffset=(modelMatrix*viewPoint).xyz-viewOrigin;
    #include <project_vertex>`,
        );
      // Screen-door fade retains opaque depth and instancing. Use one threshold
      // across overlapping panes, frames and floors so their opacity won't stack.
      s.fragmentShader =
        "varying vec3 viewOffset;uniform vec3 viewOrigin,viewAxis;uniform vec4 blockers[4];uniform vec3 extents[4];uniform float viewLength;\n" +
        s.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
    #include <clipping_planes_fragment>
    float along=dot(viewOffset,viewAxis);
    if(viewLength>0. && along>0. && along<viewLength){
     float span=along/viewLength;
     float radial=length(viewOffset-viewAxis*along);
     float inner=mix(2.,4.3,span);
     float fade=(1.-smoothstep(inner,inner+3.8,radial))*smoothstep(0.,2.4,viewLength-along);
     for(int i=0;i<4;i++){
      if(blockers[i].w>fade){
       vec3 offset=abs(viewOffset+viewOrigin-blockers[i].xyz)-extents[i];
       float edge=max(offset.x,max(offset.y,offset.z));
       fade=max(fade,blockers[i].w*(1.-smoothstep(0.,1.5,edge)));
      }
     }
     float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
     if(fade>threshold)discard;
    }`,
        );
    };
  }
  return { track, register, origin, axis, length, blockers };
}
