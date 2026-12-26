import * as T from "three";

// One shared airframe atlas. The wing plan, unrolled fuselage and fin each
// occupy a separate strip so markings stay aligned as the elevators pivot.
const N = 2048,
  scale = 226;
export type Skin = "wing" | "fin" | "body" | "plain";
export function unwrap(g: T.BufferGeometry, skin: Skin, zOffset = 0) {
  const p = g.attributes.position,
    uv = new Float32Array(2 * p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i) + zOffset;
    let u = 5,
      v = 5;
    if (skin === "wing") {
      u = 706 + x * scale;
      v = 694 + z * scale;
    }
    if (skin === "fin") {
      u = 65 + z * scale;
      v = 483 - y * scale;
      if (g.attributes.normal.getX(i) > 0.9) v += 1500;
    }
    if (skin === "body") {
      const a = Math.atan2(x, y);
      u = 1718 + 96 * a;
      v = 1060 + z * scale;
    }
    uv[i * 2] = u / N;
    uv[i * 2 + 1] = 1 - v / N;
  }
  // Triangles crossing the unwrap seam use the same side of the belly.
  if (skin === "body")
    for (let i = 0; i < uv.length; i += 6) {
      if (
        Math.max(uv[i], uv[i + 2], uv[i + 4]) -
          Math.min(uv[i], uv[i + 2], uv[i + 4]) >
        0.22
      )
        for (let j = i; j < i + 6; j += 2)
          if (uv[j] < 0.84) uv[j] += (Math.PI * 192) / N;
    }
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
}
let cached: T.CanvasTexture | undefined;
export function livery() {
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const c = canvas.getContext("2d")!;
  let seed = 189;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#dee0df";
  c.fillRect(0, 0, N, N);
  // Mottled paint, grime carried aft by the airflow, and fresh touch-ups.
  for (let i = 0; i < 7500; i++) {
    const x = r() * N,
      y = r() * N;
    c.fillStyle = i % 3 ? "#38312509" : "#fcfafa23";
    c.beginPath();
    c.ellipse(x, y, 1 + r() * 20, 5 + r() * 49, 0, 0, 6.284);
    c.fill();
  }
  function seam(x: number, y: number, X: number, Y: number, w = 1.7) {
    const len = Math.hypot(X - x, Y - y);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(Y - y, X - x));
    c.fillStyle = "#2c34412b";
    c.fillRect(0, -w * 2, len, w * 4);
    c.fillStyle = "#f4f4ec";
    c.fillRect(0, w * 0.6, len, 1.1);
    c.fillStyle = "#3b454bbb";
    c.fillRect(0, -w * 0.5, len, w);
    for (let i = 5; i < len; i += 7) {
      c.fillStyle = "#41474ab0";
      c.fillRect(i, 3, 1.65, 1.65);
      c.fillStyle = "#fcfff6bd";
      c.fillRect(i, 4.6, 1.65, 0.87);
    }
    c.restore();
  }
  function hatch(x: number, y: number, w: number, h: number, vents = 0) {
    c.beginPath();
    c.roundRect(x, y, w, h, Math.min(6, w * 0.18));
    c.fillStyle = r() > 0.55 ? "#36445121" : "#f8f7f21c";
    c.fill();
    c.lineWidth = 1.45;
    c.strokeStyle = "#343e4ab7";
    c.stroke();
    for (const a of [x + 4, x + w - 5])
      for (let j = y + 5; j < y + h - 2; j += 10) {
        c.fillStyle = "#373b43";
        c.fillRect(a, j, 1.8, 1.8);
      }
    for (let j = 0; j < vents; j++) {
      const t = y + 5 + (j * (h - 9)) / vents;
      c.fillStyle = "#303844";
      c.fillRect(x + 7, t, w - 14, 2.8);
      c.fillStyle = "#edf3fc";
      c.fillRect(x + 7, t + 3, w - 14, 1.25);
    }
  }
  function stencil(s: string, x: number, y: number, size = 8) {
    c.fillStyle = "#303b49";
    c.font = "bold " + size + "px monospace";
    c.fillText(s, x, y);
  }
  function port(x: number, y: number, radius: number) {
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.lineWidth = 2;
    c.strokeStyle = "#48515d";
    c.stroke();
    c.fillStyle = "#575f6b51";
    c.fill();
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      c.fillStyle = "#2c3445";
      c.fillRect(
        x + Math.cos(a) * (radius - 3),
        y + Math.sin(a) * (radius - 3),
        2,
        2,
      );
    }
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(706, 694);
    c.scale(side, 1);
    c.fillStyle = "#48556435";
    c.fillRect(0, -330, 216, 1040);
    seam(154, -135, 621, 284, 3);
    seam(165, -86, 565, 276);
    seam(153, 244, 622, 227, 3);
    seam(202, 265, 623, 248);
    for (const x of [203, 248, 349, 465, 583]) {
      seam(x, x * 0.913 - 355, x, 249);
      seam(x, 275, x, 367);
    }
    seam(195, 86, 386, 86);
    seam(165, 185, 516, 185);
    hatch(220, 100, 64, 58);
    hatch(291, 100, 40, 59);
    hatch(228, 194, 44, 36, 5);
    for (let j = 0; j < 4; j++) port(306 + j * 39, 213, 10);
    for (let j = 0; j < 3; j++) hatch(365 + j * 23, 290, 16, 32);
    c.strokeStyle = "#202f3b";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(191, -180);
    c.lineTo(334, -46);
    c.lineTo(334, 173);
    c.lineTo(194, 173);
    c.stroke();
    for (const x of [224, 319, 486]) {
      c.fillStyle = "#202a3499";
      c.fillRect(x, 251, 22, 10);
      for (let j = 0; j < 36; j++) {
        c.fillStyle = "#34271c0b";
        c.fillRect(x + r() * 22, 260, 1, 10 + r() * 77);
      }
    }
    // Low-visibility wing insignia.
    c.save();
    c.translate(403, 129);
    c.fillStyle = "#323f4d";
    c.fillRect(-54, -9, 108, 18);
    c.beginPath();
    c.arc(0, 0, 27, 0, 6.284);
    c.fill();
    c.fillStyle = "#cbd1d3";
    c.fillRect(-51, -5, 22, 10);
    c.fillRect(29, -5, 22, 10);
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5 - Math.PI / 2;
      const d = j % 2 ? 9 : 23;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.fill();
    c.restore();
    // Stabilizer spar, hinge, abrasion strip.
    seam(108, 441, 392, 645, 4);
    seam(172, 484, 178, 693);
    seam(179, 545, 323, 653);
    seam(316, 593, 316, 667);
    seam(107, 647, 401, 623);
    hatch(189, 563, 41, 50);
    port(262, 604, 10);
    c.fillStyle = "#1b273759";
    c.fillRect(358, 530, 60, 175);
    c.restore();
  }
  for (const x of [401, 963]) {
    stencil("NO STEP", x, 778, 10);
    stencil("WALKWAY", x, 832);
    stencil("NO STEP", x, 1328, 10);
  }
  // Fin panel lines and painted squadron identification.
  seam(290, 374, 618, 372);
  seam(521, 150, 559, 409, 3);
  seam(414, 255, 642, 256);
  hatch(365, 332, 91, 24);
  port(505, 347, 8);
  stencil("AB", 410, 246, 77);
  stencil("AF", 435, 288, 15);
  stencil("86", 435, 305, 15);
  stencil("016", 459, 305, 40);
  c.fillStyle = "#e7c56b";
  c.fillRect(481, 137, 206, 8);
  c.fillStyle = "#d2d3c7";
  c.font = "bold 16px monospace";
  c.fillText("SKYBREAK", 573, 115);
  // Fuselage, radome, cockpit warnings, refuelling door and hot section.
  for (const y of [
    349, 467, 553, 758, 872, 974, 1088, 1252, 1436, 1530, 1655, 1695,
  ])
    seam(1414, y, 2024, y, 2.2);
  for (const s of [-1, 1]) {
    const x = 1718 + s * 93;
    seam(x, 473, x, 1645);
    seam(x + s * 79, 552, x + s * 79, 1558);
    for (let j = 0; j < 6; j++) {
      hatch(x - 28, 881 + j * 91, 56, 76, j === 4 ? 11 : 0);
      port(x + s * 53, 920 + j * 91, 11);
    }
    hatch(x - 24, 756, 48, 84, 9);
    port(x, 486, 16);
    c.save();
    c.translate(x, 599);
    c.rotate((s * Math.PI) / 2);
    c.fillStyle = "#edb73e";
    c.fillRect(-31, -8, 62, 16);
    stencil("RESCUE", -27, 4, 12);
    c.fillStyle = "#a92d22";
    c.beginPath();
    c.moveTo(-17, 16);
    c.lineTo(17, 16);
    c.lineTo(0, 46);
    c.fill();
    c.fillStyle = "#eee";
    c.fillRect(-8, 21, 16, 3);
    c.restore();
  }
  hatch(1671, 892, 94, 134);
  hatch(1680, 903, 76, 105);
  port(1718, 956, 25);
  c.strokeStyle = "#f3d689";
  c.lineWidth = 5;
  c.strokeRect(1678, 900, 80, 110);
  for (let j = 0; j < 11; j++) hatch(1422 + j * 54, 1542, 44, 98, 9);
  const exhaust = c.createLinearGradient(0, 1470, 0, 1830);
  exhaust.addColorStop(0, "#43362e00");
  exhaust.addColorStop(0.55, "#35291f64");
  exhaust.addColorStop(1, "#131925e9");
  c.fillStyle = exhaust;
  c.fillRect(1405, 1470, 640, 366);
  c.drawImage(canvas, 0, 0, 738, 480, 0, 1500, 738, 480);
  // Mirror the lettering on the starboard UV island, keeping the rudder seam aligned.
  for (const [x, y, w, h] of [
    [406, 175, 102, 77],
    [425, 262, 108, 49],
    [566, 95, 96, 26],
  ]) {
    c.save();
    c.translate(2 * x + w, 1500);
    c.scale(-1, 1);
    c.drawImage(canvas, x, y, w, h, x, y, w, h);
    c.restore();
  }
  const image = c.getImageData(0, 0, N, N);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 17 * (r() - 0.5);
    for (let j = 0; j < 3; j++) image.data[i + j] += v;
  }
  c.putImageData(image, 0, 0);
  c.fillStyle = "white";
  c.fillRect(0, 0, 20, 20);
  cached = new T.CanvasTexture(canvas);
  cached.colorSpace = T.SRGBColorSpace;
  cached.anisotropy = 4;
  return cached;
}
