import { fractureShader } from "./fracture.ts";
import * as T from "three";
import type { cityLight } from "./city-light.ts";

// Each cell contains a furnished suite three panes wide. The facade shader
// samples this interior behind a separate, fixed layer of framing and glass.
function suites() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  let seed = 5187;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 16; row++) {
    const office = rand() > 0.47;
    for (let col = 0; col < 16; col++) {
      c.save();
      c.translate(col * 128, row * 64);
      c.beginPath();
      c.rect(0, 0, 128, 64);
      c.clip();
      const lit = rand() < (office ? 0.28 : 0.19);
      const warm = rand() > 0.22;
      const grad = c.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, lit ? (warm ? "#b47c50" : "#8c9fa5") : "#26313e");
      grad.addColorStop(0.31, lit ? (warm ? "#ffdb99" : "#dae5e8") : "#475363");
      grad.addColorStop(1, lit ? "#5b4235" : "#151e2a");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 64);
      const rect = (
        color: string,
        x: number,
        y: number,
        w: number,
        h: number,
      ) => {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
      };
      rect("#0004", 0, 0, 128, 9);
      rect("#0b101d88", 0, 53, 128, 11);
      rect("#142434b5", rand() * 85, 12, 4, 42);
      if (office) {
        for (let i = 0; i < 3; i++) {
          const x = i * 44 + rand() * 5;
          rect(lit ? "#fffbe3" : "#70818c", x, 8, 34, 2);
          rect("#201e24cc", x, 38, 38, 3);
          rect("#201e24cc", x + 5, 41, 2, 14);
          rect("#182332", x + 14, 29, 16, 9);
          rect("#232634", x + 1, 34, 10, 14);
        }
      } else {
        rect("#372e30", rand() * 60, 38, 64, 15);
        rect("#675446", rand() * 60 + 4, 39, 42, 5);
        const lamp = 12 + rand() * 100;
        rect("#30272b", lamp, 24, 2, 26);
        rect(lit ? "#fff1c1" : "#51606b", lamp - 6, 21, 14, 9);
        rect("#141c29aa", 84, 14, 23, 16);
        for (const side of [0, 1]) {
          const w = rand() * 39;
          for (let x = 0; x < w; x += 3)
            rect(
              x % 2 ? "#534940aa" : "#b6aa9399",
              side ? 125 - x : x,
              0,
              3,
              59,
            );
        }
      }
      const blind = rand() > 0.54 ? rand() * 51 : 0;
      if (blind) {
        rect(lit ? "#b18059" : "#495262", 0, 0, 128, blind);
        for (let y = 1; y < blind; y += 3) rect("#151c252f", 0, y, 128, 1);
      }
      rect("#141820", 0, 0, 4, 64);
      c.restore();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// One material for flat, chamfered, curved and setback facades. Instance
// dimensions establish the storey spacing, so ledges land on real floor lines.
export function curtainWall(
  lighting: ReturnType<typeof cityLight>,
  grain: T.Texture,
  night = false,
) {
  const interior = suites();
  const glass = new T.MeshLambertMaterial();
  if (night)
    glass.userData.fractures = Array.from(
      { length: 16 },
      () => new T.Vector4(0, -1000, 0, 0),
    );
  glass.onBeforeCompile = (s) => {
    if (night) s.uniforms.fractures = { value: glass.userData.fractures };
    s.uniforms.cityMap = { value: lighting.map };
    s.uniforms.rooms = { value: interior };
    s.uniforms.grain = { value: grain };
    s.vertexShader =
      "varying vec3 tower;varying vec3 floorGrid;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   tower=(instanceMatrix*vec4(position,1.)).xyz;
   vec3 origin=instanceMatrix[3].xyz;
   float h=length(instanceMatrix[1].xyz);
   float floors=max(1.,floor(h/3.4+.5));
   float seed=dot(floor(origin.xz/16.+.5),vec2(7.,13.));
   float across=uv.x*mix(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz),abs(normal.x));

   floorGrid=vec3(across/(1.46+.18*fract(seed*.348)),(position.y+.5)*floors,seed);
   `,
      );
    s.fragmentShader =
      lighting.shader +
      `
   varying vec3 tower;varying vec3 floorGrid;
   uniform sampler2D rooms,grain;
   ${night ? fractureShader : ""}
   ` +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 V=normalize(cameraPosition-tower);
    vec2 grid=floorGrid.xy;
    vec2 cell=fract(grid);
    vec2 aa=clamp(fwidth(grid)*.6,.002,.45);
    float seed=floorGrid.z;
    vec2 id=floor(grid)+vec2(seed,seed*1.7);
    vec2 variation=texture2D(grain,(id+.5)/512.,-8.).rg-.5;
    vec3 tangent=vec3(N.z,0.,-N.x);
    vec3 R=reflect(-V,normalize(N+.012*(tangent*variation.x+vec3(0.,variation.y,0.))));
    float sky=smoothstep(-.55,.34,R.y);
    float sun=max(0.,dot(R,normalize(vec3(-.82,.53,.7))));
    vec3 reflection=mix(vec3(.026,.063,.112),vec3(.23,.55,.89),sky);
    reflection+=vec3(.32,.205,.127)*pow(max(0.,1.-abs(R.y)),5.);
    reflection+=vec3(1.,.51,.18)*(pow(sun,8.)*.56+pow(sun,160.)*2.3);
    float hit=skyline(tower+N*.98,R);
    vec3 neighbor=mix(vec3(.009,.016,.036),vec3(.123,.122,.16),sky);
    reflection=mix(reflection,neighbor,hit);
    vec2 depth=vec2(dot(V,tangent),V.y)/max(.32,dot(V,N));
    vec2 roomUV=grid/vec2(3.,1.)+vec2(seed,seed*.63)-depth*vec2(.22,.31);
    // Limit vertical parallax to this storey.
    roomUV.y=floor(grid.y)+clamp(cell.y-depth.y*.29,.055,.94)+floor(seed*.63);
    vec3 room=texture2D(rooms,roomUV/16.).rgb;
    float office=step(.032,diffuseColor.b-diffuseColor.r);
    vec3 coat=mix(vec3(.19),diffuseColor.rgb,.71);
    float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
    vec3 window=reflection*coat*(.89+variation.x*.23+fresnel*.71);
    window+=room*vec3(1.34,.92,.62)*(.74-.54*fresnel)*mix(1.,.41,office);
    float trim=1.-smoothstep(.021-aa.x,.021+aa.x,min(cell.x,1.-cell.x));
    float spandrel=1.-smoothstep(.14-aa.y,.14+aa.y,cell.y);
    float sill=1.-smoothstep(.021-aa.y,.021+aa.y,abs(cell.y-.144));
    float top= smoothstep(.95-aa.y,.95+aa.y,cell.y);
    vec3 metal=outgoingLight*.19+vec3(.024,.032,.044);
    window=mix(window,metal*.53+.12*window,max(top,spandrel));
    window=mix(window,metal*.67,trim);
    window+=sill*(.055+outgoingLight*.27);
    window*=.67+.33*smoothstep(1.,15.,tower.y);
    outgoingLight=mix(window,outgoingLight*.44,step(.6,abs(N.y)));
    ${
      night
        ? `float signLight=step(.78,fract(seed*7.9+floor(grid.y)*.137));
    vec3 neon=mix(vec3(.025,.8,1.),vec3(1.,.013,.25),step(.46,fract(seed*3.52)));
    outgoingLight=outgoingLight*vec3(.56,.58,.78)+vec3(.035,.016,.039)*sky+
    room*mix(vec3(.46,.77,1.),vec3(1.,.45,.16),step(0.,variation.y))*step(.04,variation.x)*.88+
    neon*signLight*(sill*.69+.12*exp(-23.*abs(cell.y-.144)));
    if(abs(N.y)<.6)
      outgoingLight=fracturePane(outgoingLight,room,tower,(cell-vec2(.024,.166))/vec2(.952,.78),id);
    outgoingLight+=reflectedLight.directDiffuse*.15;`
        : ""
    }
    #include <opaque_fragment>
   `,
      );
  };
  return glass;
}
