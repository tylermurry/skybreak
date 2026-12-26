import * as T from "three";

// Seamless height profiles of the far shore. One sample supplies three
// ridgelines and the silhouettes of the neighborhoods beyond the map.
export function farShore() {
  const width = 4096;
  const data = new Uint8Array(width * 4);
  let seed = 611;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let lot = 0,
    roof = 0;
  for (let i = 0; i < width; i++) {
    const a = (i / width) * 2 * Math.PI;
    for (let k = 0; k < 3; k++) {
      let h = 0;
      for (let j = 0; j < 9; j++)
        h +=
          Math.sin(a * (5 + k * 2 + (1 << j) * 3) + k * 12 + j * j) *
          Math.pow(0.67, j);
      data[4 * i + k] = Math.max(0, Math.min(255, 156 - k * 47 + 36 * h));
    }
    if (i >= lot) {
      lot = i + Math.floor(4 + rand() * 13);
      roof = 8 + rand() ** 2 * 62;
    }
    data[4 * i + 3] = roof;
  }
  const t = new T.DataTexture(data, width, 1);
  t.wrapS = T.RepeatWrapping;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export const horizonShader = `
 varying vec3 ray;uniform vec3 sun;uniform sampler2D ridge;
 void main(){
   vec3 d=normalize(ray);
   float h=max(0.,d.y);
   vec3 haze=vec3(.766,.413,.238);
   vec3 c=mix(vec3(1.,.54,.286),vec3(.085,.205,.373),smoothstep(.0,.38,h));
   float g=max(0.,dot(d,sun));
   c+=vec3(1.,.51,.21)*(pow(g,12.)*.45+pow(g,135.)*.9+pow(g,2400.)*2.);
   vec4 shape=texture2D(ridge,vec2(atan(d.x,d.z)*.15915494+.5,.5));
   float angle=d.y+cameraPosition.y*.0014;
   float land=smoothstep(-.7,.15,-d.z+d.x*.35);
   float elevation=angle*4.2;
   vec4 silhouette=1.-smoothstep(shape-.009,shape+.009,vec4(elevation));
   c=mix(c,vec3(.89,.49,.264),land*silhouette.r);
   c=mix(c,vec3(.74,.403,.256),land*silhouette.g);
   c=mix(c,vec3(.587,.326,.236),land*silhouette.b);
   c=mix(c,vec3(.46,.292,.235),land*silhouette.a);
   c=mix(haze,c,smoothstep(-.015,.10,angle));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`;
export const dusk = `
 varying vec3 ray;uniform sampler2D ridge;
 void main(){
 vec3 d=normalize(ray);
 float a=d.y+cameraPosition.y*.0006;
 vec3 c=mix(vec3(1.,.32,.106),vec3(.305,.081,.19),smoothstep(-.04,.18,a));
 c=mix(c,vec3(.033,.046,.17),smoothstep(.1,.4,a));
 c=mix(c,vec3(.005,.004,.054),smoothstep(.38,.75,a));
 vec3 sun=normalize(vec3(.425,.173,-1.));
 float r=length(d-sun);
 c+=vec3(1.,.22,.04)*exp(-6.*r)+vec3(.86,.18,.07)*exp(-abs(d.y-.112)*55.)*exp(-3.*r);
 vec3 disk=mix(vec3(1.,.15,.028),vec3(1.,.93,.48),smoothstep(.035,.273,d.y));
 c=mix(c,disk,1.-smoothstep(.122,.125,r));
 vec2 uv=vec2(atan(d.x,d.z)*.15915494+.5,.5);
 vec4 silhouette=1.-smoothstep(texture2D(ridge,uv)-.004,texture2D(ridge,uv)+.004,vec4(a*6.3));
 c=mix(c,vec3(.413,.15,.16),silhouette.r);
 c=mix(c,vec3(.15,.076,.135),silhouette.g);
 c=mix(c,vec3(.082,.059,.132),silhouette.b);
 c=mix(c,vec3(.072,.028,.125),silhouette.a);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`;
