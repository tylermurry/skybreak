import { startTrick, trickKeys, type Trick } from "./tricks.ts";
import { approach } from "./takeoff.ts";
import { streetStart } from "./street.ts";
import {
  boostMax,
  maxThrottle,
  freeFlight,
  fly,
  spanX,
  spanY,
} from "./free.ts";
import { downtownStart } from "./downtown.ts";
import { World, createSystem } from "@iwsdk/core";
import * as T from "three";
import { battle, updateBattle, hullMax } from "./combat.ts";
import { barriers } from "./encounters.ts";
import { advance, length } from "./flight.ts";
import { freeKeyboard, keyboard, keys, Controller } from "./input.ts";
import { buildScene } from "./scene.ts";

const el = (id: string) => document.getElementById(id)!;
const status = el("status"),
  vr = el("vr") as HTMLButtonElement;
async function start() {
  const world = await World.create(el("scene"), {
    xr: { offer: "none" },
    render: { near: 0.025, far: 800, fov: 54 },
    input: { canvasPointerEvents: false },
  });
  const { camera, renderer, scene } = world;
  const query = new URLSearchParams(location.search);
  // Keep local Flight Lab routes available, including ?harbor on Pages.
  const dogfight =
    query.has("dogfight") ||
    query.has("afterburn") ||
    (import.meta.env.MODE === "pages" &&
      ![
        "harbor",
        "street",
        "diorama",
        "downtown",
        "free",
        "block",
        "sunset",
      ].some((key) => query.has(key)));
  const framed = query.has("diorama");
  document.body.classList.toggle("diorama", framed);
  const downtown = query.has("downtown");
  const street = query.get("street");
  const free =
    dogfight || street !== null || framed || downtown || query.has("free");
  function takeoff() {
    const f = freeFlight();
    if (downtown) Object.assign(f, downtownStart);
    if (street !== null) Object.assign(f, streetStart(street));
    if (dogfight) Object.assign(f, approach);
    return f;
  }
  let flight = takeoff();
  const block = !free && query.has("block");
  const visual = free || block || query.has("sunset");
  const labels = ["Off", "Subtle", "Cinematic"];
  let focus = 0,
    stress = false,
    notice = "",
    noticeEnd = 0;
  const view = buildScene(
    scene,
    renderer,
    camera,
    visual,
    free,
    framed,
    dogfight,
  );
  if (visual) {
    document.querySelector(".tag")!.innerHTML =
      "<i></i> VISUAL TEST &nbsp; / &nbsp; 03";
    document.querySelector("h1")!.textContent = block
      ? "Seran Quay"
      : street !== null
        ? "Amber Bay Streets"
        : downtown
          ? "Meridian Heights"
          : "Amber Bay";
    document.querySelector("footer")!.innerHTML =
      "<span><kbd>WASD</kbd> Fly</span><span><kbd>F</kbd> Focus</span><span><kbd>T</kbd> Combat</span><span><kbd>G</kbd> Stats</span><span><kbd>Space</kbd> Pause</span>";
  }
  if (free) {
    document.querySelector(".tag")!.innerHTML = framed
      ? "<i></i> DIORAMA &nbsp; / &nbsp; EXPERIMENT"
      : "<i></i> FREE FLIGHT &nbsp; / &nbsp; EXPERIMENT";
    document.querySelector("footer")!.innerHTML =
      "<span><kbd>WASD</kbd> Move</span><span><kbd>Arrows</kbd> Tilt</span><span><kbd>Shift</kbd> Boost</span><span><kbd>E / Q</kbd> Throttle</span><span><kbd>R</kbd> Reset</span>";
  }
  const hunt = view.hunt;
  let trick: Trick | undefined;
  let cannon = false,
    launch = false;
  function action() {
    if (!hunt) return;
    if (flight.hit) {
      cannon = launch = false;
      hunt.redeploy(flight);
      pause(false);
    } else if (hunt.phase === "title") {
      pause(false);
      hunt.start();
    } else pause(!paused);
  }
  if (hunt) {
    document.title = "Skybreak: Afterburn";
    document.body.classList.add("afterburn");
    document.querySelector("footer")!.innerHTML =
      "<span>WASD &nbsp; MOVE</span><span>ARROWS &nbsp; STEER</span><span>F &nbsp; CANNON</span><span>B &nbsp; MISSILE</span><span>SHIFT &nbsp; BOOST</span><span>Q / E &nbsp; SPEED</span>";
    el("scene").onpointerdown = () => {
      if (hunt.phase === "title" || flight.hit) action();
      else cannon = true;
    };
    window.addEventListener("pointerup", () => (cannon = false));
  }
  function switchView(load: boolean) {
    if (free) return;
    if (load) {
      stress = !stress;
      restart();
    } else focus = (focus + 1) % 3;
    notice = load
      ? stress
        ? "Combat on"
        : "Scenic flight"
      : "Focus · " + labels[focus];
    noticeEnd = performance.now() + 1800;
  }
  let game = battle(),
    fire = false,
    paused = false,
    debug = false,
    anchored = false,
    missing = false;
  if (block) game.player.distance = 92;
  if (!free && visual && query.has("at")) {
    game.player.distance = T.MathUtils.clamp(
      Number(query.get("at")) || 0,
      0,
      length,
    );
    paused = true;
  }
  const samples: object[] = [];
  const diagnostic = el("stats");
  let controller = new Controller();
  function desktop() {
    view.stage.rotation.set(0, 0, 0);
    view.scale(1);
    view.stage.position.set(0, 0, 0);
    camera.position.set(0, 12, Math.max(23, (free ? 34 : 24) / camera.aspect));
    if (framed) {
      const distance = Math.max(24, 34 / camera.aspect);
      camera.position.set(
        0,
        3 + distance * Math.sin(0.405),
        5.5 + distance * Math.cos(0.405),
      );
      camera.rotation.set(-0.405, 0, 0);
      return;
    }
    camera.rotation.set(-Math.atan2(12, camera.position.z) + 0.11, 0, 0);
  }
  desktop();
  window.addEventListener("resize", () => {
    if (!renderer.xr.isPresenting) desktop();
  });
  function pause(value: boolean) {
    paused = value;
    fire = false;
    status.textContent = paused ? "Paused  ·  Space to resume" : "";
    el("pause").setAttribute("aria-label", paused ? "Resume" : "Pause");
    el("icon").setAttribute(
      "d",
      paused ? "M7 5L18 12 7 19Z" : "M8 5v14M16 5v14",
    );
  }
  function restart() {
    hunt?.reset();
    cannon = launch = false;
    game = battle();
    flight = takeoff();
    if (block && !stress) game.player.distance = 92;
    fire = false;
    pause(false);
  }
  el("reset").onclick = restart;
  el("pause").onclick = () => pause(!paused);
  window.addEventListener("keydown", (e) => {
    if (renderer.xr.isPresenting || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (hunt && !paused && trickKeys[e.code]) trick = trickKeys[e.code];
    if (hunt && e.code === "Enter") action();
    if (hunt && e.code === "KeyB" && !paused) launch = true;
    if (visual && e.code === "KeyF") switchView(false);
    else if ((e.code === "KeyF" || e.code === "KeyM") && !paused) fire = true;
    if (visual && e.code === "KeyT") switchView(true);
    if (e.code === "Space" && !game.end) hunt ? action() : pause(!paused);
    if (e.code === "KeyR") restart();
    if (e.code === "KeyG") debug = !debug;
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    cannon = false;
    if (!renderer.xr.isPresenting && hunt?.phase !== "title") pause(true);
  });
  vr.onclick = () => {
    hunt?.unlock();
    world.launchXR();
  };
  vr.disabled = !(await navigator.xr
    ?.isSessionSupported("immersive-vr")
    .catch(() => false));
  vr.title = vr.disabled
    ? "Open on Quest over HTTPS to enter VR"
    : hunt
      ? "A launch / pause · Trigger cannon · B missile · Grip boost"
      : free
        ? "Grip to boost · Stick down to center · A pause · B restart"
        : "Grip to center hand · A pause · B restart";
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 128;
  const ctx = panel.getContext("2d")!,
    texture = new T.CanvasTexture(panel);
  texture.colorSpace = T.SRGBColorSpace;
  const hud = new T.Mesh(
    new T.PlaneGeometry(1, 0.125),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      fog: false,
    }),
  );
  hud.renderOrder = 100;
  hud.visible = false;
  scene.add(hud);
  let previousLabel = "";
  function label(message: string) {
    hud.visible = !!message;
    if (!message || message === previousLabel) return;
    previousLabel = message;
    ctx.fillStyle = "#102538";
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "bold 38px monospace";
    ctx.fillText(message, 512, 78, 980);
    texture.needsUpdate = true;
  }
  renderer.xr.addEventListener("sessionstart", () => {
    keys.clear();
    controller = new Controller();
    anchored = false;
    samples.length = 0;
    last = 0;
    frames = 0;
    since = performance.now();
    worst = 0;
    view.scale(0.055);
    restart();
    const session = renderer.xr.getSession()!;
    session.addEventListener("visibilitychange", () => {
      if (session.visibilityState !== "visible") pause(true);
    });
  });
  renderer.xr.addEventListener("sessionend", () => {
    if (samples.length)
      try {
        localStorage.setItem("amber-bay-last-session", JSON.stringify(samples));
      } catch {}
    hud.visible = false;
    missing = false;
    desktop();
    pause(true);
  });
  const bar = document.querySelector<HTMLElement>("#track div")!;
  let last = 0,
    frames = 0,
    worst = 0,
    since = 0,
    metrics = "",
    hintUntil = 0;
  class FlightSystem extends createSystem({}) {
    update(dt: number) {
      const now = performance.now(),
        xr = renderer.xr.isPresenting;
      let { stick, tilt } = freeKeyboard();
      if (!free) stick = keyboard();
      let bankAxis = Number(keys.has("KeyL")) - Number(keys.has("KeyJ"));
      let boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
      let throttle = Number(keys.has("KeyE")) - Number(keys.has("KeyQ"));
      if (xr) {
        const frame = world.xrFrame,
          space = world.xrReferenceSpace;
        if (!frame || !space || frame.session.visibilityState !== "visible")
          return;
        if (!anchored) {
          const pose = frame.getViewerPose(space);
          if (!pose) return;
          const { x, y, z } = pose.transform.position;
          // Capture yaw once, keeping the world fixed as the player looks around.
          const orientation = pose.transform.orientation;
          const yaw = new T.Euler().setFromQuaternion(
            new T.Quaternion(
              orientation.x,
              orientation.y,
              orientation.z,
              orientation.w,
            ),
            "YXZ",
          ).y;
          view.stage.rotation.y = hud.rotation.y = yaw;
          view.stage.position.set(x, y - 0.66, z);
          view.stage.translateZ(-1.32);
          hud.position.set(x, y - (framed ? 1.42 : 1.16), z);
          hud.translateZ(-1.4);
          anchored = true;
          hintUntil = now + 2600;
        }
        const input = controller.read(
          frame,
          space,
          view.stage.rotation.y,
          free,
          dogfight,
        );
        if (!input) {
          missing = true;
          pause(true);
        } else {
          if (missing) hintUntil = now + 5000;
          missing = false;
          stick = input.stick;
          tilt = input.tilt;
          throttle = input.throttle;
          boost = input.boost;
          trick = input.trick;
          bankAxis = input.bankAxis;
          if (
            free &&
            !flight.ready &&
            !tilt.x &&
            !tilt.y &&
            Math.hypot(stick.x, stick.y) < 0.12
          )
            stick = { x: 0, y: 0 };
          if (visual && input.focus) switchView(false);
          if (visual && input.load) switchView(true);
          fire = !!input.fire;
          if (input.pause) hunt ? action() : pause(!paused);
          if (input.restart) {
            if (hunt) launch = true;
            else restart();
          }
          if (!free && input.debug) debug = !debug;
        }
      }
      if (!paused) {
        if (free) {
          const step = Math.min(dt, 0.1);
          game.time += step * (hunt?.shot.scale ?? 1);
          if (
            hunt?.phase === "chase" &&
            !hunt.shot.active &&
            trick &&
            startTrick(flight, trick)
          )
            hunt.maneuver(trick);
          if (!hunt || (hunt.phase === "chase" && !hunt.shot.active))
            fly(
              flight,
              stick,
              throttle,
              step,
              view.solids,
              tilt,
              boost,
              bankAxis,
            );
          game.player.x = flight.offsetX * spanX + flight.arcX;
          game.player.y = flight.offsetY * spanY;
        } else if (visual && !stress) {
          game.time += Math.min(dt, 0.1);
          const previous = game.player.distance;
          advance(game.player, stick, Math.min(dt, 0.1));
          if (block)
            game.player.distance =
              previous +
              Math.min(dt, 0.1) *
                Math.min(1.85, Math.max(0, (110 - previous) * 0.36));
        } else updateBattle(game, stick, Math.min(dt, 0.1), fire);
      }
      trick = undefined;
      const firing = fire || (!xr && (cannon || keys.has("KeyF")));
      fire = false;
      const state = game.player;
      const obstacle = barriers.find(
        (b) => b.at > state.distance && b.at - state.distance < 54,
      );
      const prompt = hunt
        ? ""
        : flight.hit
          ? flight.hit + (xr ? " · B/Y retry" : " · R retry")
          : !flight.ready
            ? xr
              ? "Grip boosts · Stick down centers"
              : "WASD to move · Arrows to steer"
            : "";
      const cue = free
        ? prompt
        : visual && !stress
          ? ""
          : (obstacle?.cue ?? (game.immune > 1 ? "Hull hit" : ""));
      const missile =
        game.cooldown > 0
          ? (Math.ceil(game.cooldown * 10) / 10).toFixed(1) + "s"
          : game.enemies.some((e) => e.depth > 4)
            ? "Locked"
            : "Ready";
      const readout =
        "Hull " +
        game.hull +
        "/" +
        hullMax +
        "   Missile " +
        missile +
        "   Kills " +
        game.kills;
      const foreground = renderer.info.render.calls;
      const phaseBeforeDraw = hunt?.phase;
      const stats = view.draw(
        game,
        debug,
        focus,
        stress,
        block && !stress,
        free ? flight : undefined,
        [
          paused ? 0 : Math.min(dt, 0.1),
          firing,
          launch,
          xr,
          paused,
          controller.source?.gamepad,
        ],
      );
      if (xr && phaseBeforeDraw === "launch" && hunt?.phase === "chase")
        controller.beginFlight();
      launch = false;
      if (hunt && document.body.dataset.phase !== hunt.phase)
        document.body.dataset.phase = hunt.phase;

      const boostLabel =
        flight.glow > 0
          ? "BOOST " + (1 + (boostMax - 1) * flight.glow).toFixed(1) + "×  ·  "
          : "";
      const info = free
        ? Math.round(flight.y) +
          " M ALT   ·   " +
          (((Math.round((flight.yaw * 180) / Math.PI) % 360) + 360) % 360) +
          "°"
        : visual && !stress
          ? "Focus · " + labels[focus]
          : readout;
      if (last) worst = Math.max(worst, now - last);
      last = now;
      frames++;
      if (now - since >= 500) {
        const rate = (
          world.session as (XRSession & { frameRate?: number }) | undefined
        )?.frameRate;
        metrics =
          Math.round((frames * 1000) / (now - since)) +
          " fps  " +
          worst.toFixed(1) +
          " ms max  " +
          ((stats?.calls ?? 0) + foreground) +
          " calls" +
          (rate ? "  " + rate + " Hz" : "");
        if (stats) {
          const report = {
            xr,
            paused,
            stress,
            focus: labels[focus],
            distance: Math.round(state.distance),
            ...(free ? { flight: { ...flight } } : {}),
            hunt: hunt?.report(),
            metrics,
            ...stats,
          };
          diagnostic.dataset.sample = JSON.stringify(report);
          if (xr && !paused) {
            samples.push(report);
            if (samples.length > 600) samples.shift();
          }
        }
        since = now;
        frames = 0;
        worst = 0;
      }
      if (xr) {
        label(
          missing
            ? "Connect a motion controller"
            : game.end
              ? game.end + " · " + game.kills + " kills · B/Y retry"
              : paused
                ? "Paused  ·  A / X to resume"
                : hunt
                  ? prompt
                  : free
                    ? prompt ||
                      (boostLabel
                        ? boostLabel + Math.round(flight.speed) + " m/s"
                        : throttle
                          ? Math.round(flight.speed) + " m/s"
                          : "")
                    : visual && now < noticeEnd
                      ? notice
                      : cue
                        ? cue + "   ·   Hull " + game.hull + "/" + hullMax
                        : debug
                          ? metrics
                          : now < hintUntil
                            ? visual
                              ? "Move hand to fly · Grip to center · ↑ combat"
                              : "Move hand to fly · Grip to center · Trigger fires"
                            : visual && !stress
                              ? ""
                              : readout,
        );
      } else {
        el("combat").textContent = info;
        el("cue").textContent = paused || game.end ? "" : cue;
        status.textContent = game.end
          ? game.end + " · " + game.kills + " kills · R to retry"
          : paused
            ? "Paused · Space to resume"
            : "";
        if (free) {
          bar.style.width =
            (flight.speed / (boostMax * maxThrottle)) * 100 + "%";
          bar.style.background = boostLabel ? "#66edff" : "";
          el("progress").textContent =
            boostLabel + Math.round(flight.speed) + " M/S";
        } else {
          bar.style.width = (state.distance / length) * 100 + "%";
          el("progress").textContent =
            String(Math.floor(state.distance)).padStart(3, "0") +
            " / " +
            Math.round(length) +
            " M";
        }
        el("stats").textContent = debug
          ? metrics +
            "\nX " +
            state.x.toFixed(2) +
            "   Y " +
            state.y.toFixed(2) +
            "\nInput " +
            stick.x +
            " / " +
            stick.y
          : "";
      }
    }
  }
  world.registerSystem(FlightSystem);
  status.textContent = "";
}
start().catch((error) => {
  status.textContent = "Could not start flight. See browser console.";
  console.error(error);
});
