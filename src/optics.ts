import * as T from "three";

// Mip levels are logarithmic. Cap headset softness independently of
// eye resolution so a larger eye buffer never increases the blur.
export function titleBlurLod(height: number, xr: boolean) {
  return xr ? 2.5 : Math.max(2, Math.log2(height / 90));
}

// Only scenery passes through the lens. Cockpit-independent gameplay stays at
// native resolution, with the same projection and head pose as the city.
export function lens(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  city: T.Scene,
  portal?: ReturnType<typeof import("./diorama.ts").diorama>,
  track?: (eyes: readonly T.Camera[], inverse: T.Matrix4) => void,
) {
  const targets = [0, 1].map(
    () =>
      new T.WebGLRenderTarget(1, 1, {
        minFilter: T.LinearMipMapLinearFilter,
        generateMipmaps: true,
        depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
        colorSpace: T.SRGBColorSpace,
      }),
  );
  const eye = new T.PerspectiveCamera();
  eye.matrixAutoUpdate = false;
  const uniforms = {
    left: { value: targets[0].texture },
    right: { value: targets[1].texture },
    ld: { value: targets[0].depthTexture },
    rd: { value: targets[1].depthTexture },
    second: { value: false },
    power: { value: 0 },
    dip: { value: 0 },
    titleBlur: { value: 0 },
    leftRail: { value: new T.Matrix4() },
    rightRail: { value: new T.Matrix4() },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: !!portal,
    depthTest: !!portal,
    // Project onto a physical opening using this eye's clip coordinates.
    // Interpolating homogeneous coordinates preserves parallax at oblique angles.
    vertexShader: portal
      ? `varying vec4 projected;
    void main(){ projected=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=projected; }`
      : `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `${portal ? "varying vec4 projected;" : "varying vec2 v;"}uniform sampler2D left,right,ld,rd;
 uniform float power,titleBlur,dip;uniform bool second;uniform mat4 leftRail,rightRail;
 vec3 citySample(sampler2D tex,vec2 uv,float lod){
   if(titleBlur<=0. || lod<.01)return textureLod(tex,uv,lod).rgb;
   vec2 d=.53*(exp2(lod)-1.)/vec2(textureSize(tex,0));
   return .25*(textureLod(tex,uv+d,lod).rgb+textureLod(tex,uv-d,lod).rgb+
               textureLod(tex,uv+vec2(d.x,-d.y),lod).rgb+textureLod(tex,uv+vec2(-d.x,d.y),lod).rgb);
 }
 void main(){
 ${portal ? "vec2 v=projected.xy/projected.w*.5+.5;" : ""}
 #ifdef VIEW_ID
 bool r=int(VIEW_ID)==1;
 #else
 bool r=second;
 #endif
 float z=r?texture2D(rd,v).r:texture2D(ld,v).r;
 // Reconstruct in the anchored flight frame. Both eyes share the same
 // tilted focal plane even while the pilot turns their head.
 vec4 clip=vec4(v*2.-1.,z*2.-1.,1.);
 vec4 p=r?rightRail*clip:leftRail*clip;
 float defocus=abs(dot(p.xyz/p.w,vec3(0.,.65,-1.))-12.);
 float blur=power*smoothstep(9.,64.,defocus);
 blur=max(blur,titleBlur);
 vec3 c=r?citySample(right,v,blur):citySample(left,v,blur);
 gl_FragColor=vec4(mix(c,vec3(.009,.006,.013),dip),1.);
 #include <colorspace_fragment>
 }`,
  });
  const screen = new T.Mesh(portal?.opening ?? new T.PlaneGeometry(2, 2), mat);
  screen.frustumCulled = false;
  screen.renderOrder = -10000;
  screen.onBeforeRender = (_, __, cam) => {
    uniforms.second.value =
      renderer.xr.isPresenting && cam === renderer.xr.getCamera().cameras[1];
    mat.uniformsNeedUpdate = true;
  };
  (portal?.frame ?? scene).add(screen);
  const aperture = [new T.Plane()];
  const pilotEye = new T.PerspectiveCamera();
  pilotEye.matrixAutoUpdate = false;
  const size = new T.Vector2(),
    inverse = new T.Matrix4();
  const shadow = renderer.shadowMap;
  shadow.enabled = true;
  shadow.type = T.PCFShadowMap;
  shadow.autoUpdate = false;
  let baked = false;
  return (frame: T.Group, level: number, titleBlur = 0, dip = 0) => {
    uniforms.dip.value = dip;
    const xr = renderer.xr,
      active = xr.isPresenting;
    if (active) xr.updateCamera(camera);
    else camera.updateWorldMatrix(true, false);
    const eyes = active ? xr.getCamera().cameras : [camera];
    const target = renderer.getRenderTarget();
    const autoClear = renderer.autoClear,
      enabled = xr.enabled;
    renderer.getDrawingBufferSize(size);
    frame.updateWorldMatrix(true, false);
    inverse.copy(frame.matrixWorld).invert();
    track?.(eyes, inverse);
    const scale = frame.getWorldScale(new T.Vector3()).x;
    uniforms.power.value = [0, 1.65, 3.05][level];
    const mipmaps = level !== 0 || titleBlur > 0;
    const stageInverse = new T.Matrix4()
      .copy(frame.parent!.matrixWorld)
      .invert();
    const originalPlanes = renderer.clippingPlanes;
    if (portal) {
      // Remove buildings between the observer and the opening. The same
      // world-space cut applies to both eyes, including when leaning.
      portal.frame.updateWorldMatrix(true, false);
      aperture[0].normal.set(0, 0, -1);
      aperture[0].constant = 0;
      aperture[0].applyMatrix4(
        new T.Matrix4().multiplyMatrices(inverse, portal.frame.matrixWorld),
      );
    }
    let calls = 0,
      triangles = 0;
    try {
      xr.enabled = false;
      for (let i = 0; i < eyes.length; i++) {
        const cam = eyes[i],
          rt = targets[i];
        const viewport = (cam as T.PerspectiveCamera & { viewport?: T.Vector4 })
          .viewport;
        const w = viewport?.z ?? size.x,
          h = viewport?.w ?? size.y;
        const ratio =
          level === 0
            ? 1
            : Math.min(1, (active ? 1152 : 1728) / Math.max(w, h));
        uniforms.titleBlur.value = titleBlur * titleBlurLod(h, active);
        const samples = active ? 0 : 4;
        if (rt.samples !== samples || rt.texture.generateMipmaps !== mipmaps) {
          rt.samples = samples;
          rt.texture.generateMipmaps = mipmaps;
          rt.texture.minFilter = mipmaps
            ? T.LinearMipmapLinearFilter
            : T.LinearFilter;
          rt.dispose();
        }
        rt.setSize(
          Math.max(1, Math.round(w * ratio)),
          Math.max(1, Math.round(h * ratio)),
        );
        eye.matrix.multiplyMatrices(inverse, cam.matrixWorld);
        eye.matrixWorldNeedsUpdate = true;
        eye.projectionMatrix.copy(cam.projectionMatrix);
        eye.projectionMatrix.elements[14] /= scale;
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
        eye.near = cam.near / scale;
        eye.far = cam.far / scale;
        const toRail =
          i === 0 ? uniforms.leftRail.value : uniforms.rightRail.value;
        toRail
          .multiplyMatrices(stageInverse, cam.matrixWorld)
          .multiply(cam.projectionMatrixInverse);
        renderer.setRenderTarget(rt);
        shadow.needsUpdate = !baked;
        if (portal) renderer.clippingPlanes = aperture;
        renderer.render(city, eye);
        if (portal) renderer.clippingPlanes = originalPlanes;
        baked = true;
        calls += renderer.info.render.calls;
        triangles += renderer.info.render.triangles;
        if (portal) {
          // Composite the native jet into the same eye, keeping the original
          // foreground depth priority without leaking past the window on a lean.
          pilotEye.matrix.multiplyMatrices(stageInverse, cam.matrixWorld);
          pilotEye.matrixWorldNeedsUpdate = true;
          pilotEye.projectionMatrix.copy(eye.projectionMatrix);
          pilotEye.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
          pilotEye.near = eye.near;
          pilotEye.far = eye.far;
          renderer.autoClear = false;
          renderer.clearDepth();
          renderer.render(portal.aircraft, pilotEye);
          renderer.autoClear = autoClear;
          calls += renderer.info.render.calls;
          triangles += renderer.info.render.triangles;
        }
      }
    } finally {
      if (portal) renderer.clippingPlanes = originalPlanes;
      renderer.autoClear = autoClear;
      xr.enabled = enabled;
      renderer.setRenderTarget(target);
    }
    return {
      calls,
      triangles,
      width: targets[0].width,
      height: targets[0].height,
    };
  };
}
