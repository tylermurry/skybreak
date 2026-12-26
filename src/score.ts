import * as T from "three";
import type { Match } from "./dogfight.ts";

// Only transient threat warnings appear during flight. Scores belong to
// the loss screen, drawn after the city blur so the text stays in focus.
export function scorePanel(stage: T.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.PlaneGeometry(18, 9),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
    }),
  );
  board.visible = false;
  board.renderOrder = 70;
  stage.add(board);
  let previous = "";
  const amber = "#ffcf90",
    white = "#f6f7fa",
    muted = "#a5b9cf";
  function text(s: string, x: number, y: number, size: number, color = white) {
    ctx.font = "bold " + size + "px monospace";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(s, x, y, 850);
  }
  return (
    m: Match,
    active: boolean,
    loss: string,
    xr: boolean,
    direction: string,
    leaving = false,
    opacity = 1,
  ) => {
    const warning = leaving
      ? "TURN BACK"
      : direction
        ? (m.hitTime > 0 ? "HIT" : "UNDER FIRE") + "   /   " + direction
        : "";
    board.visible = active && !!(warning || loss) && opacity > 0;
    if (!board.visible) return;
    board.material.opacity = opacity;
    board.position.set(0, loss ? (xr ? 9 : 2.5) : -9.4, -7);
    const key = [loss, m.lives, m.kills, warning, xr].join("|");
    if (key === previous) return;
    previous = key;
    ctx.clearRect(0, 0, 1024, 512);
    ctx.fillStyle = "#081420ed";
    ctx.beginPath();
    if (!loss) {
      ctx.roundRect(258, 216, 508, 80, 14);
      ctx.fill();
      text(warning, 512, 269, 37, "#ff9479");
    } else {
      ctx.roundRect(48, 16, 928, 480, 24);
      ctx.fill();
      ctx.fillStyle = amber;
      ctx.fillRect(422, 16, 180, 6);
      text(m.lives ? loss.toUpperCase() : "GAME OVER", 512, 101, 59, amber);
      ctx.fillStyle = "#ffffff32";
      ctx.fillRect(113, 145, 798, 2);
      ctx.fillRect(511, 184, 2, 136);
      text(m.lives ? "TOTAL KILLS" : "FINAL KILLS", 312, 221, 32, muted);
      text("PLANES LEFT", 712, 221, 32, muted);
      text(String(m.kills), 312, 322, 96);
      text(String(m.lives), 712, 322, 96);
      ctx.fillStyle = amber;
      ctx.beginPath();
      ctx.roundRect(232, 384, 560, 79, 10);
      ctx.fill();
      text(
        (xr ? "A" : "ENTER") + "   /   " + (m.lives ? "LAUNCH" : "NEW GAME"),
        512,
        438,
        40,
        "#081420",
      );
    }
    map.needsUpdate = true;
  };
}
