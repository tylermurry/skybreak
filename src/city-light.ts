import * as T from "three";

// One texel per metre. Red stores roof height, green stores street-level
// ambient visibility. Bake once using the same footprints as the geometry.
export function cityLight() {
  const size = 768,
    ox = 272,
    oz = 464;
  const data = new Uint8Array(size * size * 2);
  const map = new T.DataTexture(data, size, size, T.RGFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  function footprint(
    x: number,
    z: number,
    w: number,
    d: number,
    height: number,
  ) {
    const left = Math.max(0, Math.round(x + ox - w / 2)),
      right = Math.min(size, Math.round(x + ox + w / 2));
    const front = Math.max(0, Math.round(z + oz - d / 2)),
      back = Math.min(size, Math.round(z + oz + d / 2));
    for (let j = front; j < back; j++)
      for (let i = left; i < right; i++) {
        const k = 2 * (j * size + i);
        data[k] = Math.max(data[k], Math.min(255, Math.round(height * 1.8)));
      }
  }
  function bake() {
    const rays = [1, -1, size, -size, size + 1, size - 1, 1 - size, -size - 1];
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const k = 2 * (j * size + i);
        let occlusion = 0;
        if (!data[k] && i > 18 && i < size - 18 && j > 18 && j < size - 18) {
          for (const dir of rays) {
            const u = 2 * dir;
            occlusion += Math.max(
              Math.min(1, data[k + u] / 6),
              Math.min(0.8, data[k + u * 3] / 16),
              Math.min(0.57, data[k + u * 7] / 34),
              Math.min(0.35, data[k + u * 16] / 64),
            );
          }
        }
        data[k + 1] = Math.round(255 * (1 - occlusion * 0.107));
      }
    map.needsUpdate = true;
  }
  const shader = `
 uniform sampler2D cityMap;
 vec2 cityUV(vec2 p){return (p+vec2(${ox}.,${oz}.))/${size}.;}
 float skyline(vec3 p,vec3 r){
   float coverage=0.;
   for(int i=0;i<7;i++){
     float t=9.+float(i)*9.;
     vec3 q=p+r*t;
     float h=texture2D(cityMap,cityUV(q.xz)).r*141.67;
     coverage=max(coverage,smoothstep(0.,2.,h-q.y)*(1.-t*.006));
   }
   return coverage;
 }`;
  return { footprint, bake, shader, map };
}
