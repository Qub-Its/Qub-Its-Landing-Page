// Sounds of the overhead, synthesised here: which one goes with each move (pure), and the voices (Web Audio).
/** @typedef {'switch'|'detent'|'knob'|'button'|'guard'|'chime'|'ground'|'horn'|'clacker'|'shaker'} Sound */
/** Sounds that last until they are stopped. */
export const LASTING = /** @type {const} */ (['horn', 'clacker', 'shaker']);
/** What pressing a test or a call also sets off, while it is pressed (chime and ground: once). */
const WARNINGS = /** @type {Record<string, Sound>} */ ({ mach1: 'clacker', mach2: 'clacker', stall1: 'shaker', stall2: 'shaker', attend: 'chime', grdCall: 'ground' });
/** Click of a move. @param {import('./panel.js').Item} item @returns {Sound} */
export const clickOf = (item) => (item.kind === 'rotary' ? 'detent' : item.kind === 'dial' ? 'knob' : item.kind === 'button' ? 'button' : 'switch');
/** Warning or call that a move sets off, or null. @param {import('./panel.js').Item} item @param {string|number} to @returns {Sound|null} */
export const warningOf = (item, to) => (to === 'in' ? WARNINGS[item.id] ?? null : null);

/** @param {AudioContext} ctx @param {AudioNode} out */
export function createPanelSound(ctx, out) {
  const bus = ctx.createGain(); bus.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const env = (/** @type {number} */ t, /** @type {number} */ level, /** @type {number} */ decay, /** @type {AudioNode} */ to = bus) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0005, t + decay); g.connect(to); return g; };
  function tick(/** @type {number} */ t, /** @type {number} */ hz, /** @type {number} */ level, /** @type {number} */ decay, /** @type {AudioNode} */ to = bus) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.4; s.buffer = noise; s.connect(f).connect(env(t, level, decay, to)); s.start(t, Math.random() * 0.3); s.stop(t + decay + 0.02); return s;
  }
  function tone(/** @type {number} */ t, /** @type {number} */ hz, /** @type {number} */ level, /** @type {number} */ decay, /** @type {OscillatorType} */ type = 'sine') { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(env(t, level, decay)); o.start(t); o.stop(t + decay + 0.02); }
  const once = {
    switch: (/** @type {number} */ t) => { tick(t, 2600, 0.9, 0.03); tone(t, 190, 0.35, 0.05); tick(t + 0.022, 3800, 0.5, 0.02); },
    detent: (/** @type {number} */ t) => { tick(t, 1700, 0.8, 0.035); tone(t, 140, 0.35, 0.05); },
    knob: (/** @type {number} */ t) => tick(t, 3000, 0.35, 0.015),
    button: (/** @type {number} */ t) => { tick(t, 2000, 0.6, 0.025); tone(t, 240, 0.2, 0.03); },
    guard: (/** @type {number} */ t) => { tick(t, 1100, 0.8, 0.05); tick(t + 0.05, 1900, 0.6, 0.04); },
    chime: (/** @type {number} */ t) => { for (const [at, hz] of [[0, 660], [0.42, 524]]) { tone(t + at, hz, 0.45, 1.1); tone(t + at, hz * 2.01, 0.12, 0.6); } },
    ground: (/** @type {number} */ t) => { for (const hz of [310, 392]) tone(t, hz, 0.12, 0.9, 'square'); },
  };
  /** Next beat of a lasting sound: how long until the following one, s. */
  const beat = {
    horn: (/** @type {number} */ t) => { for (const hz of [415, 520]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.01); g.gain.setValueAtTime(0.13, t + 0.28); g.gain.linearRampToValueAtTime(0, t + 0.3); o.connect(g).connect(lasting); o.start(t); o.stop(t + 0.32); } return 0.6; },
    clacker: (/** @type {number} */ t) => { tick(t, 2300, 1.1, 0.03, lasting); tick(t + 0.03, 1500, 0.8, 0.03, lasting); return 0.085; },
    shaker: (/** @type {number} */ t) => { tick(t, 260, 1.6, 0.045, lasting); tick(t, 900, 0.6, 0.02, lasting); return 0.05; },
  };
  let lasting = ctx.createGain(), playing = /** @type {string|null} */ (null), at = 0; lasting.connect(bus);
  return {
    play(/** @type {Sound} */ id) { if (id in once) once[/** @type {keyof typeof once} */ (id)](ctx.currentTime + 0.002); else { this.stop(); playing = id; at = ctx.currentTime + 0.01; this.tick(); } },
    /** Once per frame: keeps a lasting sound a little ahead of the clock. */
    tick() { if (!playing) return; const t = ctx.currentTime; if (at < t) at = t; while (at < t + 0.15) at += beat[/** @type {keyof typeof beat} */ (playing)](at); },
    stop() { if (!playing) return; playing = null; const old = lasting; old.gain.setTargetAtTime(0, ctx.currentTime, 0.008); setTimeout(() => old.disconnect(), 200); lasting = ctx.createGain(); lasting.connect(bus); },
    playing: () => playing,
  };
}
