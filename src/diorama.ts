import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Dimensions in stage units. The stage is anchored once, independently of yaw
// changes during flight. The opening is about 1.4 m wide at Quest scale.
export const windowSize = { width: 25.6, height: 15.2, radius: 0.84 };
function outline(pad: number) {
  const x = windowSize.width / 2 + pad,
    y = windowSize.height / 2 + pad,
    r = windowSize.radius + pad;
  const path = new T.Shape();
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y);
  path.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  path.lineTo(x, y - r);
  path.absarc(x - r, y - r, r, 0, Math.PI / 2);
  path.lineTo(-x + r, y);
  path.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  path.lineTo(-x, -y + r);
  path.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return path;
}

export function diorama(stage: T.Group) {
  const frame = new T.Group();
  frame.position.set(0, 3, 5.5);
  frame.rotation.x = -0.405;
  stage.add(frame);
  // All trim is unlit so turning the city sun never moves highlights in the room.
  const trim: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, hex: number) {
    const geo = g.index ? g.toNonIndexed() : g;
    const c = new T.Color(hex),
      count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    trim.push(geo);
  }
  function band(inner: number, outer: number, z: number, color: number) {
    const border = outline(outer);
    border.holes.push(outline(inner));
    add(new T.ShapeGeometry(border).translate(0, 0, z), color);
  }
  const body = outline(0.63);
  body.holes.push(outline(0));
  add(
    new T.ExtrudeGeometry(body, { depth: 0.66, bevelEnabled: false }).translate(
      0,
      0,
      -0.66,
    ),
    0x101e2b,
  );
  band(0, 0.055, 0.006, 0x9bc8c8);
  band(0.105, 0.53, 0.014, 0x263c50);
  band(0.53, 0.56, 0.018, 0x65819a);
  for (const sign of [-1, 1]) {
    for (let i = -22; i <= 22; i++)
      add(
        new T.PlaneGeometry(
          i === 0 ? 0.19 : 0.042,
          i % 5 === 0 ? 0.245 : 0.115,
        ).translate(i * 0.51, sign * 7.91, 0.024),
        i === 0 ? 0xff984b : 0x839baa,
      );
    for (let i = -12; i <= 12; i++)
      add(
        new T.PlaneGeometry(i % 4 === 0 ? 0.22 : 0.11, 0.041).translate(
          sign * 13.1,
          i * 0.5,
          0.024,
        ),
        0x9aafbd,
      );
    for (const side of [-1, 1])
      add(
        new T.PlaneGeometry(0.13, 0.75).translate(
          side * 13.1,
          sign * 6.7,
          0.03,
        ),
        0xff803f,
      );
    add(
      new T.PlaneGeometry(0.36, 0.095).translate(sign * 13.1, 0, 0.031),
      0xffb36a,
    );
  }
  frame.add(
    new T.Mesh(
      mergeGeometries(trim),
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        fog: false,
      }),
    ),
  );

  // A stationary blue studio with a gridded floor and a distant horizon.
  const room = new T.Mesh(
    new T.SphereGeometry(110, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 point; void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}`,
      uniforms: { toStage: { value: new T.Matrix4() } },
      fragmentShader: `varying vec3 point;uniform mat4 toStage;
    void main(){
      vec3 ray=normalize(mat3(toStage)*(point-cameraPosition));
      vec3 origin=(toStage*vec4(cameraPosition,1.)).xyz;
      float h=abs(ray.y);
      vec3 col=mix(vec3(.006,.013,.032),vec3(.048,.112,.185),exp(-h*4.8));
      col+=vec3(.07,.115,.13)*exp(-h*260.);
      if(ray.y<-.001){
        vec2 p=(origin.xz+ray.xz*(-16.-origin.y)/ray.y)/5.;
        vec2 d=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.0001));
        float grid=1.-smoothstep(.0,1.05,min(d.x,d.y));
        col+=vec3(.025,.062,.086)*grid*smoothstep(.12,.65,h);
        col+=vec3(.006,.03,.052)*exp(-length(p)*.3);
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  room.onBeforeRender = () => {
    room.material.uniforms.toStage.value.copy(stage.matrixWorld).invert();
  };
  stage.add(room);
  const aircraft = new T.Scene();
  const sun = new T.DirectionalLight(0xffc490, 2.45);
  aircraft.add(new T.HemisphereLight(0xfffaff, 0x91b4d6, 1.8), sun, sun.target);
  return { frame, opening: new T.ShapeGeometry(outline(0)), aircraft, sun };
}
