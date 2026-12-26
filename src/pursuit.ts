import type { Trick } from "./tricks.ts";
import { breakup } from "./breakup.ts";
import { airContact, tipLength } from "./air-contact.ts";
import {
  flightFrame,
  cannonAssist,
  cannonSight,
  missileLock,
  seekExhaust,
  missileMode,
  missileTravel,
} from "./targeting.ts";
import * as T from "three";
import { MissileCamera } from "./missile-camera.ts";
import { scorePanel } from "./score.ts";
import {
  sortie,
  damagePlane,
  deploy,
  flyPilot,
  fireSolution,
  firstContact,
  pickTarget,
  type Aircraft,
} from "./dogfight.ts";
import { freeFlight, cruise, type Flight, type Solid } from "./free.ts";
import { recoil } from "./recoil.ts";
import { collision, impacts, type Hit } from "./impacts.ts";
import { viper, missile, missilePlume } from "./viper.ts";
import { soundtrack } from "./soundtrack.ts";
import { approach, launchPose, launchDuration } from "./takeoff.ts";
import { title } from "./title.ts";

const V = T.Vector3,
  up = new V(0, 1, 0);

export function pursuit(
  stage: T.Group,
  world: T.Scene,
  jet: T.Group,
  solids: Solid[],
  camera: T.PerspectiveCamera,
) {
  const shot = new MissileCamera();
  stage.add(shot.focus);
  const logo = title(stage),
    audio = soundtrack(),
    trace = collision(solids),
    fx = impacts(world);
  let match = sortie(),
    targetPilot = match.bots[0],
    seeker: Aircraft | undefined;
  const fleet = match.bots.map(() => viper(true)),
    score = scorePanel(stage);
  const debris = breakup(world, fleet[0]);
  const previous = fleet.map(() => new T.Matrix4());
  let contact:
    { pilot: Aircraft; point: T.Vector3; remaining: number } | undefined;
  let foe = fleet[0],
    replay = false,
    lossTime = 0;
  const rocket = missile(),
    exhaust = missilePlume();
  rocket.add(exhaust);
  world.add(...fleet, rocket);
  const hud = new T.Group();
  stage.add(hud);
  const material = (c: number) =>
    new T.MeshBasicMaterial({
      color: c,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      fog: false,
    });
  const bracket = new T.Mesh(
      new T.RingGeometry(0.93, 1, 4),
      material(0xff4677),
    ),
    arrow = new T.Mesh(
      new T.ShapeGeometry(
        new T.Shape([
          new T.Vector2(0, 0.83),
          new T.Vector2(-0.64, -0.62),
          new T.Vector2(0, -0.27),
          new T.Vector2(0.64, -0.62),
        ]),
      ),
      material(0xffcc53),
    );
  const capture = new T.Mesh(
    new T.RingGeometry(1.08, 1.18, 4),
    material(0x71ff91),
  );
  bracket.add(capture);
  capture.renderOrder = 40;
  const contacts = fleet.map(() => {
    const marker = new T.Mesh(
      new T.ShapeGeometry(
        new T.Shape([
          new T.Vector2(-0.42, 0.22),
          new T.Vector2(0, -0.19),
          new T.Vector2(0.42, 0.22),
          new T.Vector2(0, 0.025),
        ]),
      ),
      material(0xffa979),
    );
    marker.material.side = T.DoubleSide;
    hud.add(marker);
    return marker;
  });
  const border = new T.Mesh(arrow.geometry, material(0x290f34));
  border.scale.setScalar(1.32);
  border.renderOrder = 39;
  arrow.add(border);
  const reticle = new T.Mesh(
    new T.RingGeometry(0.32, 0.366, 32),
    material(0xc5faff),
  );
  const rim = new T.Mesh(
    new T.RingGeometry(0.283, 0.405, 32),
    material(0x071326),
  );
  rim.renderOrder = 39;
  reticle.add(rim);
  const dot = new T.Mesh(new T.CircleGeometry(0.057, 10), material(0xfffbdb));
  const label = document.createElement("canvas");
  label.width = 768;
  label.height = 160;
  const ctx = label.getContext("2d")!,
    map = new T.CanvasTexture(label);
  map.colorSpace = T.SRGBColorSpace;
  const tag = new T.Mesh(new T.PlaneGeometry(8, 1.67), material(0xffffff));
  tag.material.map = map;
  hud.add(bracket, arrow, reticle, dot, tag);
  hud.children.forEach((o) => (o.renderOrder = 40));
  const flash = new T.Mesh(new T.OctahedronGeometry(0.24), material(0xffe09a));
  flash.position.set(-0.508, 0.197, -1.48);
  jet.add(flash);
  const tracers = new T.InstancedMesh(
    new T.BoxGeometry(0.048, 0.048, 1),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    128,
  );
  tracers.frustumCulled = false;
  world.add(tracers);
  const rounds: { p: T.Vector3; v: T.Vector3; age: number; owner: number }[] =
    [];
  const dummy = new T.Object3D(),
    velocity = new V(),
    own = new V(),
    nose = new V(),
    to = new V(),
    lateral = new V();
  let speed = cruise,
    inherited = 0,
    crashed = false;
  let lastImpact = "";
  let phase = "title",
    elapsed = 0,
    lock = 0,
    cool = 0,
    age = 0,
    side = 0,
    trigger = 0,
    range = 0,
    pan = 0,
    damage = 0,
    confirm = 0,
    prior = "",
    concealed = false;
  let tracking = false,
    lockAge = 0;
  let cameraZ = 23,
    titleBlur = 1,
    firstLaunch = true;
  const haptics = recoil(),
    pulse = haptics.pulse;
  const basis = new T.Matrix4(),
    look = new V(),
    gold = new T.Color(0xffdb83),
    red = new T.Color(0xff5537);
  function renderPilot(bot: Aircraft) {
    const mesh = fleet[bot.id - 1];
    const before = previous[bot.id - 1];
    const spawned = !mesh.visible;
    before.copy(mesh.matrix);
    mesh.visible = bot.hp > 0;
    mesh.position.copy(bot.p);
    mesh.quaternion.setFromRotationMatrix(
      basis.lookAt(bot.p, look.copy(bot.p).add(bot.forward), up),
    );
    mesh.rotateZ(bot.bank);
    mesh.updateMatrix();
    if (spawned) before.copy(mesh.matrix);
    mesh.userData.actuate(
      -bot.bank,
      bot.forward.y,
      Math.min(1, bot.speed / 66),
      -1,
    );
  }
  function clearWeapons() {
    contact = undefined;
    debris.reset();
    shot.reset();
    audio.cancelShot();
    rocket.visible = arrow.visible = flash.visible = false;
    lock = lockAge = cool = trigger = rounds.length = tracers.count = 0;
    tracking = false;
    seeker = undefined;
  }
  function redeploy(f: Flight) {
    Object.assign(f, freeFlight(), approach);
    reset(match);
    start();
  }
  function reset(previous?: typeof match) {
    crashed = jet.userData.wreck = false;
    replay = !!previous;
    lossTime = 0;
    match = sortie(previous);
    targetPilot = match.bots[0];
    foe = fleet[0];
    fleet.forEach((mesh) => (mesh.visible = false));
    clearWeapons();
    score(match, false, "", false, "");
    haptics.update(undefined, false, 0);

    lastImpact = "";
    tracking = false;
    lockAge = 0;
    range = 0;
    // Entering XR resets the title before the first launch. Only consume
    // the opening blur once a flight has actually started.
    if (phase !== "title") firstLaunch = false;
    phase = "title";
    titleBlur = firstLaunch ? 1 : 0;
    elapsed = damage = confirm = 0;
    hud.visible = false;
    fx.reset();
  }
  reset();
  function start() {
    audio.unlock();
    if (phase !== "title") return;
    phase = "launch";
    audio.sound("launch", 0.36);
    audio.tone(512, 0.21);
  }
  function impact(hit: Hit, big: boolean, crash = false) {
    fx.strike(hit, big);
    lastImpact = (crash ? "crash " : big ? "missile " : "cannon ") + hit.kind;
    damage++;
    const dir = hit.point.clone().sub(own),
      d = dir.length(),
      channel = dir.normalize().dot(lateral);
    if (big)
      audio.sound(
        crash ? "blast" : "thunder",
        1.32,
        channel,
        shot.phase === "chase" ? 0 : d,
        0.91 + Math.random() * 0.16,
      );
    if (hit.kind === "glass")
      audio.sound(
        "glass",
        big ? 0.96 : 0.56,
        channel,
        d,
        0.81 + Math.random() * 0.43,
      );
    else if (!big)
      audio.sound("launch", 0.25, channel, d, 1.4 + Math.random() * 0.5);
    if (big || d < 20) pulse(big ? 0.98 : 0.29, big ? 176 : 29);
  }
  function strikePilot(
    a: Aircraft,
    owner: number,
    amount: number,
    locked = false,
    point = a.p,
  ) {
    if (!a.hp || (!a.id && (match.grace > 0 || shot.active))) return;
    const dead = damagePlane(match, a, owner, amount);
    if (owner === 0) confirm = 0.145;
    if (!a.id) {
      pulse(0.79, 120);
      audio.sound("launch", 0.48, 0, 0, 0.63);
      return;
    }
    if (dead) {
      fleet[a.id - 1].visible = false;
      if (a === targetPilot) lock = 0;
      if (a === seeker) tracking = false;
      fx.strike({ point, normal: up, kind: "air" }, true);
      const dir = a.p.clone().sub(own),
        d = dir.length();
      if (locked) {
        debris.start(fleet[a.id - 1], point, a.v);
        shot.finish(point);
        fx.wreck(point, up);
        audio.detonate();
        pulse(1, 290);
      } else audio.sound("blast", 1.2, dir.normalize().dot(lateral), d);
      if (owner === 0 && !locked) {
        audio.tone(1480, 0.27);
        pulse(0.8, 120);
      }
      lastImpact =
        owner === 0
          ? amount > 1
            ? "missile air"
            : "cannon air"
          : "rival down";
    } else if (owner === 0 && amount > 1) {
      impact({ point, normal: up, kind: "air" }, true);
    } else fx.strike({ point, normal: up, kind: "air" }, false);
  }
  function pilots(dt: number) {
    match.grace = Math.max(0, match.grace - dt);
    match.hitTime -= dt;

    const player = match.player;
    player.v
      .subVectors(own, player.p)
      .divideScalar(Math.max(0.001, dt))
      .clampLength(0, 145);
    player.p.copy(own);
    player.forward.copy(nose);
    if (!targetPilot.hp) lock = 0;
    for (const a of match.bots) {
      if (!a.hp) {
        if ((a.respawn -= dt) > 0 || !deploy(a, match, solids)) continue;
      }
      if (!flyPilot(a, match, solids, trace, dt)) {
        strikePilot(a, -1, 12);
        continue;
      }
      renderPilot(a);
      const dir = fireSolution(a, match, trace, dt);
      if (dir) {
        rounds.push({ p: a.p.clone(), v: dir, age: 0, owner: a.id });
        if (!a.burst) {
          const rel = a.p.clone().sub(own),
            range = rel.length();
          if (range < 175) audio.burst(rel.normalize().dot(lateral), range);
        }
      }
    }
    const selection = pickTarget(match, trace, targetPilot);
    if (selection && selection !== targetPilot) {
      targetPilot = selection;
      lock = lockAge = 0;
    }
    foe = fleet[targetPilot.id - 1];
    velocity.copy(targetPilot.v);
    speed = targetPilot.speed;
  }
  function threat() {
    const incoming =
      match.hitTime > 0
        ? match.all[match.attacker]
        : match.bots.find((a) => a.hp && a.target === 0 && a.focus > 0.12);
    if (!incoming || match.grace > 0) return "";
    const v = incoming.p.clone().sub(own).normalize();
    const side = v.dot(lateral);
    return Math.abs(side) > 0.65
      ? side < 0
        ? "LEFT"
        : "RIGHT"
      : v.dot(nose) > 0
        ? "AHEAD"
        : "BEHIND";
  }
  function project(d: T.Vector3) {
    const eyeZ = cameraZ;
    const depth = eyeZ - d.z,
      k = (eyeZ + 7) / Math.max(0.01, depth);
    return new V(d.x * k, 12 + (d.y - 12) * k, depth);
  }
  function aim(f: Flight, xr: boolean) {
    for (const a of match.bots) {
      const marker = contacts[a.id - 1];
      marker.visible = false;
      if (!a.hp || a === targetPilot) continue;
      const delta = a.p.clone().sub(own),
        r = delta.length();
      if (
        r > 170 ||
        r < 8 ||
        delta.normalize().dot(nose) < 0.45 ||
        trace(own, delta, r)
      )
        continue;
      marker.position.copy(flightFrame(a.p, f));
      const k = (cameraZ - marker.position.z) / (cameraZ + 7);
      marker.position.y += 2.8 + 0.47 * k;
      marker.scale.setScalar(k);
      marker.material.color.setHex(a.target === 0 ? 0xff4b39 : 0xffc577);
      marker.visible = true;
    }
    const target = flightFrame(foe.position, f),
      q = project(target),
      edgeX = xr ? 16 : Math.min(19, 13.5 * camera.aspect),
      top = xr ? 9 : 13.9,
      bottom = xr ? -11 : -10;
    const inside =
      q.z > 0 &&
      Math.abs(q.x) < edgeX &&
      q.y < top &&
      q.y > bottom &&
      !concealed;
    bracket.visible = foe.visible && inside;
    arrow.visible = foe.visible && !inside;
    let x = q.x,
      y = q.y;
    if (!inside) {
      x =
        q.z <= 0
          ? q.x < 0
            ? -edgeX
            : edgeX
          : T.MathUtils.clamp(q.x, -edgeX, edgeX);
      y = q.z <= 0 ? 1 : T.MathUtils.clamp(q.y, bottom, top);
      arrow.position.set(x, y, -7);
      arrow.rotation.z = Math.atan2(y - 1, x) - Math.PI / 2;
    }
    const depthScale = q.z / (cameraZ + 7);
    bracket.position.copy(target);
    bracket.scale.setScalar(Math.max(4.45, 0.71 * depthScale));
    const heatLock =
      lock === 1 ||
      (rocket.visible && tracking && seeker === targetPilot && !concealed);
    capture.visible = heatLock;
    capture.scale.setScalar(
      1 + 0.45 * Math.exp(-(rocket.visible ? age : lockAge) * 10),
    );
    bracket.material.color.setHex(
      confirm > 0 ? 0xffffff : heatLock ? 0x55ff83 : 0xff4267,
    );
    const p = cannonSight(target, f, foe.visible);
    reticle.position.copy(p);
    reticle.scale.setScalar((cameraZ - p.z) / (cameraZ + 7));
    dot.position.copy(p);
    dot.scale.copy(reticle.scale);
    const upper = foe.visible
      ? Math.round(range) +
        " M   /   " +
        Math.max(0, (targetPilot.hp * 100) / 12).toFixed(0) +
        "%"
      : "SCANNING";
    const lower = !foe.visible
      ? "REACQUIRING"
      : concealed
        ? "MASKED"
        : rocket.visible && tracking && seeker === targetPilot
          ? "HEAT LOCK  •  AWAY"
          : cool > 0
            ? "MSL   " + cool.toFixed(1)
            : heatLock
              ? "HEAT LOCK   [B] FIRE"
              : lock > 0
                ? "TRACK   " + Math.floor(lock * 100) + "%"
                : "";
    if (prior !== upper + lower) {
      prior = upper + lower;
      ctx.clearRect(0, 0, 768, 160);
      ctx.textAlign = "center";
      ctx.shadowColor = "#080819";
      ctx.shadowBlur = 9;
      ctx.font = "bold 46px monospace";
      ctx.fillStyle = "white";
      ctx.fillText(upper, 384, 54);
      if (heatLock) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#62ff95";
        ctx.fillRect(39, 70, 690, 87);
        ctx.font = "900 54px monospace";
        ctx.fillStyle = "#061b21";
      } else ctx.fillStyle = "#ffe39f";
      ctx.fillText(lower, 384, heatLock ? 132 : 123);
      map.needsUpdate = true;
    }
    const sign = y < bottom + 4 ? 1 : -1;
    if (bracket.visible) {
      tag.position.copy(target);
      const size = heatLock ? 1.24 : 1;
      tag.position.y += sign * size * (bracket.scale.x + 1.06 * depthScale);
      tag.scale.setScalar(depthScale * size);
    } else {
      tag.scale.setScalar(1);
      tag.position.set(
        foe.visible ? T.MathUtils.clamp(x, -edgeX + 2, edgeX - 2) : 0,
        foe.visible ? y + sign * 1.51 : 10,
        -7,
      );
    }
  }
  function update(
    f: Flight,
    t: number,
    dt: number,
    gun: boolean,
    launch: boolean,
    xr: boolean,
    paused: boolean,
    gamepad?: Gamepad,
  ) {
    const real = dt;
    if (contact && !paused) {
      // Preserve the actual touch frame for a few display refreshes.
      if ((contact.remaining -= real) > 0) return;
      strikePilot(contact.pilot, 0, 12, true, contact.point);
      rocket.visible = false;
      contact = undefined;
    }
    shot.advance(real);
    if (shot.active) {
      gun = false;
      launch = false;
    }
    haptics.update(gamepad, phase === "chase" && !paused && !f.hit && gun, dt);
    dt *= shot.scale;
    if (phase !== "title") elapsed += dt;
    const entrance = xr ? 0.65 : 0.88;
    if (phase === "launch" && elapsed >= entrance && elapsed - dt < entrance) {
      audio.flyby();
      pulse(0.47, 98);
    }
    const u = T.MathUtils.smoothstep(elapsed, 0.86, 3.5);
    if (!xr) {
      camera.position.set(0, 12, Math.max(23, 31 / camera.aspect));
      camera.rotation.x = -0.046 - u * 0.274;
    }
    cameraZ = xr ? 24 : camera.position.z;
    logo(t, replay ? launchDuration : elapsed, xr, camera.aspect);
    jet.visible = phase !== "title";
    hud.visible = phase === "chase" && !f.hit && !shot.active;
    if (phase !== "chase") {
      const pose = launchPose(elapsed, xr);
      titleBlur = firstLaunch ? pose.backgroundBlur : 0;
      jet.position.set(pose.xOffset, pose.yOffset, pose.zOffset);
      jet.rotation.set(pose.pitch, 0, pose.roll);
      jet.scale.setScalar(pose.scale);
      f.glow = pose.glow;
      jet.userData.actuate(0.46 * pose.thrust, 0, pose.thrust, -1);
      f.x = approach.x;
      f.z = pose.z;
      f.y = pose.y;
      audio.update(
        pose.clearedLogo,
        pose.engine,
        pose.thrust,
        false,
        0,
        foe.visible ? foe.position.distanceTo(own.set(f.x, f.y, f.z)) : 500,
        0,
        dt,
        paused,
      );
      if (elapsed >= launchDuration) {
        phase = "chase";
        match.player.p.set(f.x, f.y, f.z);
        for (const bot of match.bots) bot.hp = 0;
        for (const bot of match.bots) deploy(bot, match, solids);
        f.ready = true;
        jet.scale.setScalar(1);
      }
      return;
    }
    own.set(f.x, f.y, f.z);
    lateral.set(Math.cos(f.yaw), 0, Math.sin(f.yaw));
    if (f.hit && !paused && !crashed) {
      damagePlane(match, match.player, -1, 12);
      crashed = jet.userData.wreck = true;
      clearWeapons();
      // Sweep toward the actual obstacle so even sideways wing strikes hit the right face.
      const b = f.obstacle;
      const inward = b
        ? new V(
            b.x,
            T.MathUtils.clamp(own.y, b.bottom + 0.01, b.top - 0.01),
            b.z,
          ).sub(own)
        : new V();
      if (b && (own.y >= b.top || own.y <= b.bottom))
        inward.y = (b.bottom + b.top) * 0.5 - own.y;
      const hit =
        b &&
        collision([b])(
          own,
          inward.normalize(),
          Math.max(b.w, b.d, b.top - b.bottom) + 4,
        );
      impact(
        hit ?? { point: own.clone(), normal: new V(0, 1, 0), kind: "air" },
        true,
        true,
      );
      fx.wreck(own, hit?.normal ?? up);
    }
    if (f.hit || paused) {
      jet.visible = !crashed;
      if (crashed && !paused) lossTime += dt;
      const fade = T.MathUtils.smoothstep(lossTime, 0.15, 0.65);
      titleBlur = fade * (xr ? 1.9 : 1.15);
      score(match, crashed, f.hit, xr, "", false, fade);
      audio.update(false, 0, 0, false, 0, 500, 0, dt, paused);
      flash.visible = false;
      if (!paused) fx.update(dt, f.yaw);
      return;
    }
    const looping = f.trick?.kind === "loop";
    if (looping) {
      hud.visible = false;
      nose.set(
        Math.sin(f.yaw) * Math.cos(f.pitch),
        Math.sin(f.pitch),
        -Math.cos(f.yaw) * Math.cos(f.pitch),
      );
    } else
      nose.set(Math.sin(f.yaw), 0.45 * f.lift, -Math.cos(f.yaw)).normalize();
    cool = Math.max(0, cool - dt);
    confirm -= dt;
    pilots(dt);
    to.copy(foe.position).sub(own);
    range = to.length();
    to.normalize();
    pan = to.dot(lateral);
    const cosine = nose.dot(to);
    concealed = !!trace(own, to, range);
    const wasLocked = lock === 1;
    lock =
      !looping &&
      !shot.active &&
      foe.visible &&
      !concealed &&
      !cool &&
      !rocket.visible
        ? missileLock(lock, cosine, range, dt)
        : 0;
    lockAge = lock === 1 ? lockAge + dt : 0;
    if (!wasLocked && lock === 1) {
      audio.acquired();
      pulse(0.55, 72);
    }
    const mode = missileMode(launch, !cool && !rocket.visible, lock);
    if (mode) {
      tracking = mode === "guided";
      seeker = tracking ? targetPilot : undefined;
      side = 1 - side;
      rocket.visible = true;
      rocket.position.set(side ? 1.87 : -1.87, -0.26, 0);
      if (f.trick) rocket.position.applyQuaternion(jet.quaternion);
      rocket.position.applyAxisAngle(up, -f.yaw).add(own);
      rocket.quaternion.setFromUnitVectors(new V(0, 0, -1), nose);
      if (tracking) {
        shot.start(f.yaw, side);

        gun = hud.visible = false;
        dt = real * shot.scale;
      }
      inherited = Math.max(0, f.speed - cruise);
      age = 0;
      cool = 1.65;
      lock = 0;
      fx.trail.reset();
      audio.release(side ? 0.42 : -0.42, tracking);
      pulse(1, 255);
    }
    jet.userData.actuate(f.bank, f.lift, f.glow, cool > 0 ? side : -1);
    if (rocket.visible) {
      age += dt;
      const dir = new V(0, 0, -1).applyQuaternion(rocket.quaternion);
      const tip = rocket.position.clone().addScaledVector(dir, tipLength);
      if (!seeker?.hp) tracking = false;
      if (tracking && seeker && age > 0.045) {
        const trackedMesh = fleet[seeker.id - 1];
        const exhaust = new V(0, 0, 2.55 * trackedMesh.scale.z)
          .applyQuaternion(trackedMesh.quaternion)
          .add(seeker.p);
        seekExhaust(
          dir,
          rocket.position,
          exhaust,
          seeker.v,
          235 + inherited,
          dt *
            (1 +
              4 *
                (1 -
                  T.MathUtils.smoothstep(
                    rocket.position.distanceTo(seeker.p),
                    6,
                    28,
                  ))),
        );
      }
      rocket.quaternion.setFromUnitVectors(new V(0, 0, -1), dir);
      const ds =
        missileTravel(age, inherited) - missileTravel(age - dt, inherited);

      const next = rocket.position.clone().addScaledVector(dir, ds);
      const end = next.clone().addScaledVector(dir, tipLength);
      const sweep = end.clone().sub(tip);
      const travel = sweep.length();
      const hit = trace(tip, sweep.normalize(), travel);
      const surface = airContact(
        tip,
        end,
        fleet,
        previous,
        hit ? hit.point.distanceTo(tip) / travel : 1,
      );
      if (surface) next.copy(surface.point).addScaledVector(dir, -tipLength);
      if (seeker && tracking)
        shot.follow(next, dir, next.distanceTo(seeker.p), real, xr);
      if (surface) {
        const victim = match.bots[surface.index];
        const locked = tracking && victim === seeker;
        rocket.position.copy(next);
        if (locked && shot.phase === "chase") {
          contact = { pilot: victim, point: surface.point, remaining: 0.068 };
          return;
        }
        strikePilot(victim, 0, tracking ? 12 : 6, locked, surface.point);
        rocket.visible = false;
      } else if (hit) {
        impact(hit, true);
        rocket.visible = false;
      } else {
        if (age > 0.032)
          fx.trail.append(
            rocket.position.clone().addScaledVector(dir, -1.38),
            dir,
            ds,
            dt,
          );
        rocket.position.addScaledVector(dir, ds);
        if (age > 1.6) rocket.visible = false;
      }
    }
    if (shot.phase === "chase" && (!rocket.visible || !tracking)) shot.finish();
    if (shot.phase !== "chase") audio.endChase();
    exhaust.material.uniforms.clock.value = t;
    exhaust.scale.z =
      0.001 +
      T.MathUtils.smoothstep(age, 0.019, 0.057) *
        (1 + 0.17 * Math.sin(t * 173));
    exhaust.position.z = 0.66 + 0.925 * exhaust.scale.z;
    flash.visible = gun && Math.sin(t * 165) > -0.26;
    flash.scale.set(1, 1, 1.1 + Math.random() * 2);
    if (gun) {
      const assist =
        foe.visible && !concealed ? cannonAssist(cosine, range) : 0;
      trigger -= dt;
      while (trigger <= 0) {
        trigger += 0.045;
        const p = own
          .clone()
          .addScaledVector(nose, 1.8)
          .addScaledVector(lateral, -0.49);
        p.y += 0.14;
        const dir = nose.clone();
        if (assist > 0) {
          const intercept = foe.position.clone().sub(p);
          const closingSpeed = 305 - velocity.dot(to);
          intercept
            .addScaledVector(velocity, intercept.length() / closingSpeed)
            .normalize();
          dir.lerp(intercept, assist).normalize();
        }
        dir.x += (Math.random() - 0.5) * 0.012;
        dir.y += (Math.random() - 0.5) * 0.012;
        rounds.push({ p, v: dir.normalize(), age: 0, owner: 0 });
      }
    } else trigger = 0;
    tracers.count = 0;
    for (let i = rounds.length - 1; i >= 0; i--) {
      const r = rounds[i],
        ds = dt * (r.owner ? 214 : 305),
        end = r.p.clone().addScaledVector(r.v, ds);
      const hit = trace(r.p, r.v, ds);
      const victim = firstContact(
        r.p,
        r.v,
        hit ? hit.point.distanceTo(r.p) : ds,
        match.all,
        r.owner,
        2.25,
      );
      if (victim || hit || r.age > 0.96) {
        if (victim) strikePilot(victim, r.owner, r.owner ? 2 : 1);
        else if (hit) {
          if (!r.owner) impact(hit, false);
          else if (hit.point.distanceToSquared(own) < 10000)
            fx.strike(hit, false);
        }
        rounds.splice(i, 1);
        if (!match.player.hp) break;
        continue;
      }
      dummy.position.copy(r.p).lerp(end, 0.5);
      dummy.quaternion.setFromUnitVectors(new V(0, 0, 1), r.v);
      dummy.scale.set(1, 1, 4.8);
      dummy.updateMatrix();
      tracers.setColorAt(tracers.count, r.owner ? red : gold);
      tracers.setMatrixAt(tracers.count++, dummy.matrix);
      r.p.copy(end);
      r.age += dt;
    }
    tracers.instanceMatrix.needsUpdate = true;
    if (tracers.instanceColor) tracers.instanceColor.needsUpdate = true;
    if (!match.player.hp) {
      f.hit = "Shot down";
      f.glow = f.speed = f.boostPhase = 0;
      f.boosting = false;
      crashed = jet.userData.wreck = true;
      jet.visible = hud.visible = false;
      clearWeapons();
      impact({ point: own, normal: up, kind: "air" }, true, true);
      fx.wreck(own, up);
    }
    const horizon = own.clone().addScaledVector(nose, f.speed * 2.2);
    const leaving =
      horizon.x < -264 ||
      horizon.x > 456 ||
      horizon.z < -425 ||
      horizon.z > 235;
    score(match, !crashed && !shot.active, "", xr, threat(), leaving);
    audio.update(
      true,
      f.speed,
      f.glow,
      gun,
      lock,
      foe.visible ? range : 500,
      pan,
      dt,
      false,
    );
    debris.update(dt);
    fx.update(dt, f.yaw);
    aim(f, xr);
    const opacity = T.MathUtils.smoothstep(elapsed - launchDuration, 0, 0.36);
    for (const element of [
      ...contacts,
      bracket,
      arrow,
      reticle,
      rim,
      dot,
      tag,
      capture,
      border,
    ])
      element.material.opacity = opacity;
  }
  return {
    warmImpact(draw: () => void) {
      // Exercise the actual instanced colours, wreck indices and volume shader
      // in one offscreen draw before play. No scoring, audio or haptics.
      const point = new V();
      try {
        fx.strike({ point, normal: up, kind: "air" }, true);
        fx.wreck(point, up);
        fx.update(0.08, 0);
        fleet[0].updateMatrix();
        debris.start(fleet[0], point, point);
        draw();
      } finally {
        debris.reset();
        fx.reset();
      }
    },
    maneuver(kind: Trick) {
      const side = kind === "left" ? -1 : kind === "right" ? 1 : 0;
      audio.maneuver(side, kind === "loop");
      pulse(0.86, side ? 125 : 180);
    },
    start,
    redeploy,
    reset,
    update,
    shot,
    unlock: audio.unlock,
    get titleBlur() {
      return titleBlur;
    },
    get phase() {
      return phase;
    },
    report: () => ({
      phase,
      cinematic: contact ? "contact" : shot.phase,
      timeScale: shot.scale,
      crashed,
      foeSpeed: speed,
      rivalVisible: foe.visible,
      replay,
      titleBlur,
      lastImpact,
      hp: targetPilot.hp,
      kills: match.kills,
      lives: match.lives,
      hull: match.player.hp,
      target: targetPilot.id,
      enemies: match.bots.map((a) => [
        a.id,
        a.hp,
        a.mode,
        a.target,
        ...a.p.toArray().map(Math.round),
      ]),
      lock,
      cool,
      range,
      damage,
      rounds: rounds.length,
      missile: rocket.visible,
      seeking: rocket.visible && tracking,
      arrow: arrow.visible,
      concealed,
    }),
  };
}
