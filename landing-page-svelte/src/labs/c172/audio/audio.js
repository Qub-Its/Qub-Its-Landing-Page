// Sound of the C172 (lazy, Web Audio), all of it synthesised: engine and propeller, air, stall horn, flap motor, wheels
// and touchdown. The caller creates the AudioContext inside the visitor's gesture and passes it in.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Loudness and pitch of every continuous source from the flight state (pure). */
export function mix(s, out) {
  const turn = clamp(s.rpm / 2700, 0, 1), q = clamp((s.ias / 110) ** 2, 0, 2.2), load = 0.35 + 0.65 * s.throttle, roll = s.onGround ? clamp(s.gs / 60, 0, 1.2) : 0;
  // Four cylinders and two blades: two beats per turn.
  out.engineHz = s.rpm / 30; out.engine = 0.05 + 0.17 * turn * load; out.toneHz = 220 + 900 * turn * load;
  out.prop = 0.30 * turn ** 3;
  out.air = 0.16 * q * (1 + 0.7 * Math.abs(s.slip) + 0.25 * (s.flaps / 30)); out.airHz = 380 + 240 * q;
  out.roll = 0.45 * roll; out.rollHz = 80 + 90 * roll;
  out.horn = s.stallWarn && !s.onGround ? 0.07 : 0;
  out.flaps = Math.abs(s.flapSel - s.flaps) > 0.3 ? 0.035 : 0;
  return out;
}

/** @param {AudioContext} ctx */
export function createAudio(ctx) {
  const out = ctx.createGain(), flying = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2;
  out.gain.value = 0; flying.gain.value = 0; flying.connect(out).connect(limit).connect(ctx.destination);

  // Four seconds of noise with a crossfaded seam, shared by every noisy source.
  const len = ctx.sampleRate * 4, fade = 4096, noise = ctx.createBuffer(1, len, ctx.sampleRate), d = noise.getChannelData(0), extra = new Float32Array(fade);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 0; i < fade; i++) extra[i] = Math.random() * 2 - 1;
  for (let i = 0; i < fade; i++) { const a = i / fade; d[i] = d[i] * Math.sqrt(a) + extra[i] * Math.sqrt(1 - a); }
  /** @type {AudioScheduledSourceNode[]} */
  const running = [];
  const filter = (/** @type {BiquadFilterType} */ type, hz, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  const level = (/** @type {AudioNode} */ to, v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const hiss = (/** @type {BiquadFilterNode} */ f, offset) => {
    const src = ctx.createBufferSource(), g = level(flying);
    src.buffer = noise; src.loop = true; src.connect(f).connect(g); src.start(0, offset); running.push(src);
    return { f, g };
  };
  const hum = (/** @type {OscillatorType} */ type, hz, /** @type {AudioNode} */ to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(to); o.start(); running.push(o); return o; };

  // Engine: the beat of the cylinders, half of it (they are never equal) and a detuned copy, behind the firewall.
  const engine = level(flying), tone = filter('lowpass', 500, 0.9); tone.connect(engine);
  const beats = [[1, 1], [0.5, 0.5], [2.01, 0.35]].map(([ratio, v]) => ({ ratio, o: hum('sawtooth', 20 * ratio, level(tone, v)) }));
  // Propeller: noise chopped at the same beat.
  const prop = hiss(filter('bandpass', 260, 0.6), 1.3), chop = level(prop.g.gain), chopper = hum('sine', 20, chop);
  const air = hiss(filter('bandpass', 500, 0.45), 0), roll = hiss(filter('lowpass', 120, 1), 2.6);
  const horn = level(flying), reed = filter('bandpass', 1150, 1.4); reed.connect(horn); hum('sawtooth', 505, reed); hum('sawtooth', 511, reed);
  const flaps = level(flying), motor = filter('lowpass', 700); motor.connect(flaps); hum('sawtooth', 182, motor); hum('triangle', 366, motor);

  function burst(/** @type {BiquadFilterNode} */ f, v, attack, decay, delay = 0) {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), g = level(out);
    src.buffer = noise; src.connect(f).connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + attack + decay);
    src.start(t, Math.random() * 3); src.stop(t + attack + decay + 0.05);
  }
  function thump(v, hz, decay) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = level(out);
    o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.45, t + decay);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    o.connect(g); o.start(t); o.stop(t + decay + 0.05);
  }
  const effects = {
    /** k = 0 soft … 1 hard; side = 0…1, how crooked. */
    touchdown: (k, side) => { thump(0.25 + 0.6 * k, 95, 0.25 + 0.2 * k); burst(filter('lowpass', 300), 0.2 + 0.5 * k, 0.005, 0.25); burst(filter('bandpass', 1500, 2.5), 0.07 + 0.25 * side, 0.01, 0.16 + 0.4 * side); burst(filter('bandpass', 1350, 2.5), 0.06, 0.01, 0.15, 0.06); },
    crash: () => { thump(1, 60, 0.9); burst(filter('lowpass', 700), 1, 0.004, 1.1); burst(filter('bandpass', 2300, 1.5), 0.25, 0.02, 0.8); },
  };

  const m = /** @type {any} */ ({});
  const to = (/** @type {AudioParam} */ p, v, tau = 0.06) => p.setTargetAtTime(v, ctx.currentTime, tau);
  return {
    setMuted(/** @type {boolean} */ b) { to(out.gain, b ? 0 : 0.8, b ? 0.03 : 0.1); },
    /** The continuous sources sound only while time runs; the effects always do. */
    setPlaying(/** @type {boolean} */ b) { to(flying.gain, b ? 1 : 0, b ? 0.12 : 0.05); },
    /** @param {any} s */
    update(s) {
      mix(s, m);
      to(engine.gain, m.engine); to(tone.frequency, m.toneHz); for (const b of beats) to(b.o.frequency, m.engineHz * b.ratio);
      to(prop.g.gain, m.prop * 0.6); to(chop.gain, m.prop * 0.5); to(chopper.frequency, m.engineHz);
      to(air.g.gain, m.air); to(air.f.frequency, m.airHz); to(roll.g.gain, m.roll); to(roll.f.frequency, m.rollHz);
      to(horn.gain, m.horn, 0.02); to(flaps.gain, m.flaps, 0.04);
    },
    event(/** @type {'touchdown'|'crash'} */ id, k = 1, side = 0) { effects[id](k, side); },
    /** For the debug hook: taps the output. */
    tap() { const a = ctx.createAnalyser(); a.fftSize = 8192; limit.connect(a); return a; },
    dispose() { for (const r of running) r.stop(); ctx.close().catch(() => {}); },
  };
}
