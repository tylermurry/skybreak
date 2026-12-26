import { logoPose } from "./takeoff.ts";
import * as T from "three";
// Original cut-metal display alphabet, in a 100-unit cap grid.
const glyphs: Record<string, string> = {
  S: "M100 0H20L0 18V50L13 61H71V76H0V100H80L100 82V53L86 40H29V24H100Z",
  K: "M0 0H30V39H39L68 0H105L63 49L104 100H66L38 62H30V100H0Z",
  Y: "M-5 0H30L52 35L76 0H110L66 61V100H36V61Z",
  B: "M0 0H83L99 14V38L87 49L100 60V85L83 100H0ZM29 22V40H67L71 36V26L67 22ZM29 60V78H68L72 74V64L68 60Z",
  R: "M0 0H83L100 17V50L82 65H75L104 100H68L42 66H30V100H0ZM30 23V43H67L71 39V27L67 23Z",
  E: "M0 0H100V23H30V39H89V61H30V77H100V100H0Z",
  A: "M-7 100L29 0H72L107 100H77L71 82H30L24 100ZM37 61H64L51 22Z",
};
export function title(stage: T.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 864;
  const c = canvas.getContext("2d")!;
  const titanium = c.createLinearGradient(0, 0, 0, 100);
  titanium.addColorStop(0, "#fffaf1");
  titanium.addColorStop(0.6, "#f4f5f3");
  titanium.addColorStop(1, "#bfcbd6");
  c.save();
  c.translate(292, 238);
  c.transform(1.63, 0, -0.29, 1.94, 0, 0);
  const word = new Path2D();
  Array.from("SKYBREAK").forEach((v, i) =>
    word.addPath(new Path2D(glyphs[v]), new DOMMatrix().translate(i * 116, 0)),
  );
  c.shadowColor = "#101928db";
  c.shadowOffsetY = 9;
  c.shadowBlur = 28;
  c.fillStyle = titanium;
  c.fill(word, "evenodd");
  c.restore();

  c.save();
  c.font = "bold 88px Arial";
  c.textAlign = "center";
  c.fillStyle = "#ffce90";
  c.shadowColor = "#100f1a";
  c.shadowBlur = 17;
  c.shadowOffsetY = 4;
  Array.from("AFTERBURN").forEach((letter, i) =>
    c.fillText(letter, 1024 + (i - 4) * 108, 578),
  );
  for (const side of [-1, 1]) {
    c.save();
    c.translate(1024 + side * 524, 547);
    c.scale(side, 1);
    c.fill(new Path2D("M0 -6H193L230 0L193 6H0Z"));
    c.restore();
  }
  c.restore();
  function panel(canvas: HTMLCanvasElement, w: number, h: number) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    stage.add(mesh);
    return mesh;
  }
  const mark = panel(canvas, 31, 13.08);
  // The jet punches an opening through the lettering as the chase begins.
  const opening = { value: 0 };
  mark.material.onBeforeCompile = (shader) => {
    shader.uniforms.opening = opening;
    shader.fragmentShader =
      "uniform float opening;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
    #include <map_fragment>
    float radius=length((vMapUv-vec2(.5,.42))*vec2(2.36,1.));
    float band=radius-opening;
    diffuseColor.rgb+=vec3(.31,.22,.12)*exp(-75.*abs(band))*smoothstep(0.,.065,opening);
    diffuseColor.a*=smoothstep(-.048,0.,band);
   `,
      );
  };
  const hint = document.createElement("canvas");
  hint.width = 1024;
  hint.height = 128;
  const ctx = hint.getContext("2d")!;
  const action = panel(hint, 17, 2.125);
  let xrLast: boolean | undefined;
  return (t: number, elapsed: number, xr: boolean, aspect: number) => {
    if (xr !== xrLast) {
      xrLast = xr;
      ctx.clearRect(0, 0, 1024, 128);
      ctx.fillStyle = "#0c1522da";
      ctx.strokeStyle = "#ffce90";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(195, 13, 634, 102, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = "bold 40px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "white";
      ctx.letterSpacing = "5px";
      ctx.fillText(xr ? "PRESS  A  TO LAUNCH" : "ENTER   /   LAUNCH", 512, 80);
      action.material.map!.needsUpdate = true;
    }
    const { progress: u, z } = logoPose(elapsed);
    opening.value = 1.1 * T.MathUtils.smoothstep(elapsed, 1.15, 1.97);
    mark.visible = u < 1;
    action.visible = elapsed === 0;
    mark.position.set(
      0,
      (xr ? 8 : 12.68) + 0.16 * Math.sin(t * 1.6) + u * 2,
      z,
    );
    mark.scale.setScalar((xr ? 1 : Math.min(1, aspect * 0.82)) * (1 + u * 1.8));
    mark.material.opacity = 1 - u;
    action.position.set(0, xr ? -0.8 : 3.25, -5);
    action.material.opacity = 0.91 + 0.09 * Math.cos(t * 3);
    action.rotation.x = -0.31;
  };
}
