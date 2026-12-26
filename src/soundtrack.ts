import * as T from "three";
export function soundtrack() {
  const ctx = new AudioContext();
  const out = ctx.createDynamicsCompressor(),
    master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(out).connect(ctx.destination);
  const echo = ctx.createDelay(),
    feedback = ctx.createGain(),
    low = ctx.createBiquadFilter();
  echo.delayTime.value = 0.19;
  feedback.gain.value = 0.29;
  low.frequency.value = 2450;
  echo.connect(low).connect(feedback);
  feedback.connect(echo);
  feedback.connect(master);
  const buffers = new Map<string, AudioBuffer>();
  let enabled = false;
  const unlock = () => {
    if (!enabled || ctx.state === "suspended") void ctx.resume();
    enabled = true;
  };
  for (const ev of ["pointerdown", "keydown"])
    window.addEventListener(ev, unlock);
  function play(
    id: string,
    gain: number,
    pan = 0,
    delay = 0,
    rate = 1,
    loop = false,
    start = 0,
  ) {
    const data = buffers.get(id);
    if (!data) return;
    const s = ctx.createBufferSource(),
      v = ctx.createGain(),
      p = ctx.createStereoPanner();
    s.buffer = data;
    s.playbackRate.value = rate;
    s.loop = loop;
    v.gain.value = gain;
    p.pan.value = pan;
    if (id === "cannon" && loop) {
      s.loopStart = 0.27;
      s.loopEnd = 1.32;
    }
    if (id === "jet" && loop) {
      s.loopStart = 0.48;
      s.loopEnd = 7.68;
    }
    s.connect(v).connect(p).connect(master);
    if (id !== "score" && !loop) p.connect(echo);
    s.start(ctx.currentTime + delay, start);
    return { s, v: v.gain, p: p.pan };
  }
  const loops = new Map<string, NonNullable<ReturnType<typeof play>>>();
  let filter = ctx.createBiquadFilter();
  filter.frequency.value = 500;
  filter.connect(master);
  for (const id of [
    "rail",
    "motor",
    "thunder",
    "ignition",
    "jet",
    "score",
    "blast",
    "cannon",
    "glass",
    "launch",
  ]) {
    fetch(import.meta.env.BASE_URL + "afterburn/" + id + ".mp3")
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => {
        buffers.set(id, b);
        if (["jet", "score", "cannon"].includes(id)) {
          const l = play(id, 0, 0, 0, id === "cannon" ? 1.4 : 1, true)!;
          if (id === "score") {
            l.s.disconnect();
            const g = ctx.createGain();
            l.s.connect(g).connect(filter);
            l.v = g.gain;
            l.v.value = 0;
          }
          loops.set(id, l);
          if (id === "jet") loops.set("rival", play(id, 0, 0, 0, 1, true, 2)!);
        }
      })
      .catch((e) => console.error("Audio load", id, e));
  }
  let firing = false,
    wasBoost = false,
    nextTone = 0,
    previousRange = 0;
  function sound(id: string, volume: number, pan = 0, range = 0, pitch = 1) {
    const delay = Math.min(0.8, range / 343);
    play(id, volume / (1 + range / 128), pan, delay, pitch);
    if (id === "launch" && volume > 0.5) {
      const whoosh = play("jet", 0.67, pan, 0.04, 1.82, false, 6.35);
      whoosh?.s.playbackRate.exponentialRampToValueAtTime(
        0.83,
        ctx.currentTime + 1,
      );
      whoosh?.v.exponentialRampToValueAtTime(0.002, ctx.currentTime + 1.26);
    }
  }
  function maneuver(side: number, loop: boolean) {
    const now = ctx.currentTime,
      duration = loop ? 1.55 : side ? 0.55 : 0.72;
    const pass = play(
      "jet",
      0.04,
      -side * 0.34,
      0,
      loop ? 1.22 : 1.64,
      false,
      2.4,
    );
    if (!pass) return;
    pass.v.linearRampToValueAtTime(0.9, now + 0.095);
    pass.v.exponentialRampToValueAtTime(
      loop ? 0.29 : 0.68,
      now + duration * 0.54,
    );
    if (loop) pass.v.linearRampToValueAtTime(0.88, now + duration * 0.87);
    pass.v.exponentialRampToValueAtTime(0.001, now + duration + 0.21);
    pass.p.linearRampToValueAtTime(side * 0.72, now + duration * 0.68);
    pass.s.playbackRate.exponentialRampToValueAtTime(
      0.74,
      now + duration * 0.62,
    );
    if (loop)
      pass.s.playbackRate.exponentialRampToValueAtTime(1.6, now + duration);
    pass.s.stop(now + duration + 0.25);
  }
  function flyby() {
    // Layer the existing turbine take with a lower exhaust pass. Both
    // swell as the fuselage rises and pitch down as the jet clears the logo.
    const t = ctx.currentTime;
    for (const [offset, pitch, level, pan] of [
      [0.85, 1.39, 1.55, -0.34],
      [3.4, 0.8, 1.34, 0.15],
    ]) {
      const pass = play("jet", 0.01, pan, 0, pitch, false, offset);
      if (!pass) continue;
      pass.v.setValueAtTime(0.01, t);
      pass.v.linearRampToValueAtTime(level, t + 0.24);
      pass.v.exponentialRampToValueAtTime(level * 0.76, t + 0.63);
      pass.v.exponentialRampToValueAtTime(0.001, t + 2.3);
      pass.s.playbackRate.setValueAtTime(pitch, t + 0.24);
      pass.s.playbackRate.exponentialRampToValueAtTime(pitch * 0.68, t + 1.32);
      pass.p.linearRampToValueAtTime(0, t + 0.95);
      pass.s.stop(t + 2.32);
    }
  }
  function acquired() {
    tone(1040, 0.17, 0, 0.24);
    tone(1560, 0.54, 0.13, 0.24);
  }
  function tone(freq: number, len: number, delay = 0, level = 0.108) {
    const a = ctx.createOscillator(),
      v = ctx.createGain(),
      t = ctx.currentTime + delay;
    a.type = "triangle";
    a.frequency.value = freq;
    a.connect(v).connect(master);
    v.gain.setValueAtTime(0.001, t);
    v.gain.linearRampToValueAtTime(level, t + 0.007);
    v.gain.exponentialRampToValueAtTime(0.001, t + len);
    a.start(t);
    a.stop(t + len);
  }
  let motor: ReturnType<typeof play>,
    duckUntil = 0;
  function endChase() {
    if (!motor) return;
    motor.v.setTargetAtTime(0, ctx.currentTime, 0.035);
    motor.s.stop(ctx.currentTime + 0.2);
    motor = undefined;
  }
  function cancelShot() {
    endChase();
    duckUntil = 0;
  }
  function release(pan: number, guided: boolean) {
    cancelShot();
    const t = ctx.currentTime;
    play("rail", 1.32, pan, 0, 0.91);
    const delay = guided ? 0.13 : 0.055;
    const roar = play("ignition", 1.38, pan, delay, guided ? 0.84 : 1.04);
    roar?.p.linearRampToValueAtTime(-pan * 0.36, t + 1.08);
    // A fast pressure transient under the slower sweep of the exhaust.
    const kick = play("thunder", 0.57, pan * 0.53, delay, 1.45);
    kick?.v.setTargetAtTime(0.001, t + delay + 0.09, 0.062);
    duckUntil = t + 0.88;
    if (!guided) return;
    motor = play("motor", 0.001, 0, delay, 0.68);
    motor?.s.playbackRate.exponentialRampToValueAtTime(1.21, t + 2.8);
  }
  function detonate() {
    endChase();
    play("thunder", 1.23, 0);
    play("blast", 0.49, -0.14, 0.065, 0.73);
    duckUntil = ctx.currentTime + 0.72;
  }
  function update(
    active: boolean,
    speed: number,
    boost: number,
    gun: boolean,
    lock: number,
    range: number,
    pan: number,
    dt: number,
    paused: boolean,
  ) {
    const t = ctx.currentTime;
    if (enabled && ctx.state === "suspended" && !paused) void ctx.resume();
    const set = (id: string, gain: number, rate: number, tau = 0.085) => {
      const l = loops.get(id);
      if (!l) return;
      l.v.setTargetAtTime(paused ? 0 : gain, t, tau);
      l.s.playbackRate.setTargetAtTime(rate, t, 0.045);
    };
    set(
      "jet",
      active ? 0.24 + 0.23 * boost : 0.046,
      0.7 + Math.min(1, speed / 85) * 0.69,
    );
    motor?.v.setTargetAtTime(paused ? 0 : 0.69, t, 0.085);
    if (motor || t < duckUntil) set("score", 0.065, 1, 0.065);
    else set("score", gun ? 0.24 : active ? 0.48 : 0.32, 1, 0.2);
    filter.frequency.setTargetAtTime(
      active ? (range < 140 ? 18000 : 5400) : 1200,
      t,
      0.22,
    );
    set("cannon", gun ? 0.92 : 0, 1.52, 0.012);
    set(
      "rival",
      active ? 0.47 / (1 + range / 19) : 0,
      1 +
        T.MathUtils.clamp(
          (previousRange - range) / Math.max(0.01, dt) / 160,
          -0.44,
          0.44,
        ),
    );
    loops.get("rival")?.p.setTargetAtTime(pan, t, 0.09);
    previousRange = range;
    if (gun && !firing) {
      const strike = play("cannon", 0.51, -0.16, 0, 1.23);
      strike?.s.stop(t + 0.115);
    }
    if (!gun && firing) play("cannon", 0.68, -0.13, 0, 1, false, 1.47);
    if (active && boost > 0.2 && !wasBoost) play("launch", 0.41, 0, 0, 0.61);
    if (lock > 0 && lock < 1 && t > nextTone) {
      tone(670 + lock * 274, 0.085);
      nextTone = t + 0.22 - lock * 0.13;
    }
    firing = gun;
    wasBoost = boost > 0.2;
  }
  function burst(pan: number, distance: number) {
    const shot = play(
      "cannon",
      0.29 / (1 + distance / 65),
      pan,
      0,
      1.26,
      false,
      0.27,
    );
    if (!shot) return;
    shot.v.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.44);
    shot.s.stop(ctx.currentTime + 0.46);
  }
  return {
    release,
    endChase,
    cancelShot,
    detonate,
    unlock,
    sound,
    update,
    tone,
    maneuver,
    flyby,
    acquired,
    burst,
  };
}
