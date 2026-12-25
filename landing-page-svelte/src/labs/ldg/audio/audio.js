// Cockpit sound (lazy, Web Audio): engines, air, gear, rollout and effects are synthesised; the callouts are short clips.
// The caller creates the AudioContext inside the user's gesture and passes it in.
const clips = /** @type {Record<string, string>} */ (import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' }));
/** Tower frequency (content/atc.js): each clip is downloaded only when its turn is near. */
const radioClips = /** @type {Record<string, string>} */ (import.meta.glob('./radio/*.mp3', { eager: true, query: '?url', import: 'default' }));

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Loudness of every continuous source from the flight state (pure). */
export function mix(s, out) {
  const q = clamp((s.ias / 140) ** 2, 0, 2.5), n = clamp((s.n1 - 18) / 82, 0, 1), roll = s.onGround ? clamp(s.gs / 130, 0, 1.2) : 0;
  out.air = 0.25 * q * (1 + 0.35 * s.gear + 0.08 * s.flaps); out.airHz = 420 + 260 * q;
  out.buffet = 0.35 * s.spoilers * q;
  out.rumble = 0.10 + 0.32 * n; out.fan = 0.012 + 0.05 * n * n; out.fanHz = 60 + 3.4 * s.n1;
  out.reverse = 0.6 * s.rev * clamp(s.gs / 60, 0.25, 1);
  out.roll = 0.6 * roll; out.rollHz = 70 + 130 * roll;
  return out;
}

/** @param {AudioContext} ctx @param {{ clips?: Record<string, string> }} [o] clips: the callouts of another aircraft, address by path */
export function createAudio(ctx, { clips: voices = clips } = {}) {
  const out = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2;
  out.gain.value = 0; out.connect(limit).connect(ctx.destination);

  // Four seconds of noise with a crossfaded seam, shared by every noisy source.
  const len = ctx.sampleRate * 4, fade = 4096, noise = ctx.createBuffer(1, len, ctx.sampleRate), d = noise.getChannelData(0), extra = new Float32Array(fade);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 0; i < fade; i++) extra[i] = Math.random() * 2 - 1;
  for (let i = 0; i < fade; i++) { const a = i / fade; d[i] = d[i] * Math.sqrt(a) + extra[i] * Math.sqrt(1 - a); }
  /** @type {AudioScheduledSourceNode[]} */
  const running = [];
  const filter = (type, hz, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  const layer = (f, offset) => {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = noise; src.loop = true; g.gain.value = 0; src.connect(f).connect(g).connect(out); src.start(0, offset); running.push(src);
    return { f, g };
  };
  const air = layer(filter('bandpass', 600, 0.45), 0), rumble = layer(filter('lowpass', 150), 0.7), buffet = layer(filter('lowpass', 95, 1.2), 1.4);
  const reverse = layer(filter('bandpass', 330, 0.5), 2.1), roll = layer(filter('lowpass', 150, 1), 2.8);
  // Two engines a little out of step, so the hum beats slowly.
  const fanGain = ctx.createGain(), fanTone = filter('lowpass', 900);
  fanGain.gain.value = 0; fanTone.connect(fanGain).connect(out);
  const fans = [1, 1.008, 2.02].map((ratio, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; g.gain.value = i === 2 ? 0.35 : 1; o.connect(g).connect(fanTone); o.start(); running.push(o);
    return { o, ratio };
  });

  // Callouts: decoded once; one at a time, and a late one is dropped instead of piling up.
  /** @type {Record<string, AudioBuffer>} */
  const voice = {};
  const ready = Promise.all(Object.entries(voices).map(async ([path, url]) => {
    try { voice[/([^/]+)\.mp3$/.exec(path)?.[1] ?? path] = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch { /* captions remain */ }
  }));
  const voiceGain = ctx.createGain(); voiceGain.gain.value = 1.15; voiceGain.connect(out);
  let voiceEnd = 0;
  function say(id) {
    const buf = voice[id], now = ctx.currentTime;
    if (!buf || voiceEnd - now > 0.5) return;
    const src = ctx.createBufferSource(), at = Math.max(now, voiceEnd + 0.02);
    src.buffer = buf; src.connect(voiceGain); src.start(at); voiceEnd = at + buf.duration;
    // The aircraft's own voice comes first: the radio steps back while it speaks.
    radioGain.gain.cancelScheduledValues(now); radioGain.gain.setTargetAtTime(RADIO * 0.25, now, 0.02); radioGain.gain.setTargetAtTime(RADIO, voiceEnd, 0.08);
  }

  // Radio: one transmission at a time; a new one, or null, cuts the current one.
  const RADIO = 0.7, radioGain = ctx.createGain(); radioGain.gain.value = RADIO; radioGain.connect(out);
  /** @type {Map<string, Promise<AudioBuffer|null>>} */
  const received = new Map();
  /** @param {string} id */
  function receive(id) {
    let p = received.get(id);
    if (!p) {
      p = fetch(radioClips[`./radio/${id}.mp3`]).then((r) => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => { received.delete(id); return null; });
      received.set(id, p);
    }
    return p;
  }
  let onAir = /** @type {AudioBufferSourceNode|null} */ (null), turn = 0;
  /** @param {string|null} id */
  async function transmit(id) {
    const mine = ++turn, asked = ctx.currentTime;
    if (onAir) { onAir.stop(); onAir = null; }
    if (!id) return;
    const buf = await receive(id);
    // On a slow connection a message that arrives late is dropped, so it does not run into the next one.
    if (!buf || mine !== turn || ctx.currentTime - asked > 1.5) return;
    onAir = ctx.createBufferSource(); onAir.buffer = buf; onAir.connect(radioGain); onAir.start();
  }
  /** A burst of filtered noise. */
  function burst(f, level, attack, decay, delay = 0) {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = noise; src.connect(f).connect(g).connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + attack + decay);
    src.start(t, Math.random() * 3); src.stop(t + attack + decay + 0.05);
  }
  function thump(level, hz, decay) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.45, t + decay);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.05);
  }
  const effects = {
    touchdown: (k) => { thump(0.35 + 0.6 * k, 85, 0.35 + 0.2 * k); burst(filter('lowpass', 260), 0.3 + 0.7 * k, 0.005, 0.3); burst(filter('bandpass', 1500, 2.5), 0.10 + 0.1 * k, 0.01, 0.2); burst(filter('bandpass', 1300, 2.5), 0.08, 0.01, 0.18, 0.07); },
    nose: (k) => { thump(0.45 * k + 0.1, 70, 0.28); burst(filter('lowpass', 320), 0.3, 0.005, 0.2); },
    crash: () => { thump(1, 60, 0.9); burst(filter('lowpass', 700), 1, 0.004, 1.1); burst(filter('bandpass', 2300, 1.5), 0.25, 0.02, 0.8); },
  };

  const m = mix({ ias: 0, n1: 20, gs: 0, gear: 1, flaps: 4, spoilers: 0, rev: 0, onGround: false }, /** @type {any} */ ({}));
  const to = (param, v, tau = 0.08) => param.setTargetAtTime(v, ctx.currentTime, tau);
  let audible = false, playing = false, muted = false, volume = 1;
  const apply = () => {
    const on = playing && !muted;
    if (on === audible) return;
    audible = on; to(out.gain, on ? 0.8 * volume : 0, on ? 0.12 : 0.03);
  };
  return {
    ready,
    /** Whether the browser lets the sound out. */
    blocked: () => ctx.state !== 'running',
    resume: () => ctx.resume().catch(() => {}),
    setMuted(b) { muted = b; apply(); },
    /** @param {number} v 0…1 */
    setVolume(v) { if (v === volume) return; volume = v; if (audible) to(out.gain, 0.8 * v); },
    /** Sound only while the aircraft is flying (or rolling). */
    setPlaying(b) { playing = b; apply(); },
    /** Once per frame. @param {any} s */
    update(s) {
      mix(s, m);
      to(air.g.gain, m.air); to(air.f.frequency, m.airHz); to(rumble.g.gain, m.rumble); to(buffet.g.gain, m.buffet); to(reverse.g.gain, m.reverse);
      to(roll.g.gain, m.roll); to(roll.f.frequency, m.rollHz); to(fanGain.gain, m.fan);
      for (const { o, ratio } of fans) to(o.frequency, m.fanHz * ratio, 0.12);
    },
    event(id, strength = 1) { if (!audible) return; if (effects[id]) effects[id](strength); else say(id); },
    /** Where another module adds its own sounds; they obey the same switch. */ bus: () => ({ ctx, out }),
    transmit,
    /** Downloads clips ahead of their turn. @param {string[]} ids */
    prepare(ids) { for (const id of ids) receive(id); },
    /** For the debug hook: taps the output. */
    tap() { const a = ctx.createAnalyser(); a.fftSize = 8192; limit.connect(a); return a; },
    voices: () => Object.keys(voice),
    dispose() { for (const r of running) r.stop(); ctx.close().catch(() => {}); },
  };
}
