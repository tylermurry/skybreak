// WebXR pulses replace the current pulse. Overlap short bursts to tolerate
// missed frames, and let a crash or missile override the gun briefly.
export function recoil() {
  let until = 0,
    active = false,
    pad: Gamepad | undefined;
  function send(strength: number, ms: number) {
    const actuator = pad?.hapticActuators?.[0] as unknown as {
      pulse?: (strength: number, ms: number) => Promise<boolean>;
    };
    actuator?.pulse?.(strength, ms)?.catch(() => {});
  }
  function pulse(strength: number, ms: number) {
    if ((active || until > 0) && strength < 0.9) return;
    send(strength, ms);
    if (strength >= 0.9) {
      until = ms / 1000;
      active = false;
    }
  }
  function update(
    controller: Gamepad | undefined,
    firing: boolean,
    dt: number,
  ) {
    if (controller !== pad) {
      if (active) send(0, 1);
      pad = controller;
      active = false;
      until = 0;
    }
    until -= dt;
    if (!firing) {
      if (active) {
        send(0, 1);
        until = 0;
      }
      active = false;
      return;
    }
    if (until <= 0) {
      send(1, 84);
      active = true;
      until = 0.047;
    }
  }
  return { pulse, update };
}
