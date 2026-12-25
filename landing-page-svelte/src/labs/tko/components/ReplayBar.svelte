<script>
  // Controls of the replay over the 3D picture: values, pilot inputs, timeline with the moments of the takeoff, speed and camera.
  import { jump, lastMark, replay, seek, setCamera, setSpeed, SPEEDS, stepFrames, togglePlay } from '../lib/replay.svelte.js';
  import { REPLAY_CAMERAS } from '../lib/cameras.js';
  import { closeReplay } from '../lib/session.svelte.js';
  import { TEXT } from '../content/debrief.js';
  /** @type {{ lang: 'es'|'en', values: { height: number, vs: number, ias: number, pitch: number, tail: number, yokePitch: number, yokeRoll: number, lever: number, rudder: number, reverse: boolean }, help: string, onhelp: () => void }} */
  let { lang, values: v, help, onhelp } = $props();
  const d = $derived(TEXT[lang]), b = $derived(d.bar);
  const span = $derived(Math.max(0.1, replay.t1 - replay.t0)), zero = $derived(replay.marks.find((m) => m.id === 'liftoff')?.t ?? replay.t1);
  const mark = $derived((void replay.t, lastMark()));
  const num = (/** @type {number} */ x, digits = 0) => (Math.abs(x) < 0.5 / 10 ** digits ? 0 : x).toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  /** Seconds before or after the lift-off. */
  const clock = $derived(`${replay.t < zero - 0.05 ? '−' : '+'}${num(Math.abs(replay.t - zero), 1)} s`);
  const share = (/** @type {number} */ t) => ((t - replay.t0) / span) * 100;
  // After a click the keys must act on the replay again, not on the button.
  const act = (/** @type {() => void} */ fn) => (/** @type {MouseEvent} */ e) => { fn(); if (e.detail > 0) /** @type {HTMLElement} */ (e.currentTarget).blur(); };
  const pick = (/** @type {(v: string) => void} */ fn) => (/** @type {Event & { currentTarget: HTMLSelectElement }} */ e) => { fn(e.currentTarget.value); e.currentTarget.blur(); };
</script>

<section class="values" aria-label={b.values}>
  <dl>
    <div><dt>{b.height}</dt><dd>{num(v.height)} <i>ft</i></dd></div><div><dt>{b.vertical}</dt><dd>{num(Math.round(v.vs / 10) * 10)} <i>ft/min</i></dd></div><div><dt>{b.ias}</dt><dd>{num(v.ias)} <i>kt</i></dd></div>
    <div><dt>{b.pitch}</dt><dd>{num(v.pitch, 1)}°</dd></div><div class="extra" class:close={v.tail < 0.3}><dt>{b.tail}</dt><dd>{v.tail < 10 ? num(v.tail, 1) : num(v.tail)} <i>m</i></dd></div>
  </dl>
  <svg viewBox="0 0 132 74" width="132" height="74" role="img" aria-label="{b.controls}: {b.yoke}, {b.lever}, {b.pedals}">
    <rect x="1" y="1" width="54" height="54" rx="6" class="box" /><path d="M28 5v46M5 28h46" class="axis" /><circle cx={28 + v.yokeRoll * 22} cy={28 + v.yokePitch * 22} r="5" class="on" />
    <rect x="1" y="63" width="54" height="8" rx="4" class="box" /><rect x={24 + v.rudder * 22} y="63" width="8" height="8" rx="4" class="on" />
    <rect x="72" y="1" width="14" height="70" rx="5" class="box" /><rect x="72" y={57 - v.lever * 56} width="14" height="14" rx="4" class="on" />
    <text x="93" y="13">{b.lever}</text><text x="93" y="30" class="big">{v.reverse ? 'REV' : num(v.lever * 100)}</text>
  </svg>
</section>

<section class="bar" aria-label={b.label}>
  <div class="now"><b>{mark ? d.events[mark.id] : ''}</b><span>{replay.slow ? b.slow : ''}</span><time>{clock}</time></div>
  <div class="line">
    <div class="marks">{#each replay.marks as m (m.id + m.t)}<button type="button" tabindex="-1" class:main={m.id === 'liftoff'} style:left="{share(m.t)}%" title={d.events[m.id]} aria-label={d.events[m.id]} onclick={act(() => seek(m.t))}></button>{/each}</div>
    <input type="range" min={replay.t0} max={replay.t1} step="0.01" value={replay.t} aria-label={b.timeline} aria-valuetext="{clock}{mark ? `, ${d.events[mark.id]}` : ''}" oninput={(e) => { replay.playing = false; seek(Number(e.currentTarget.value)); }} />
  </div>
  <div class="row">
    <button type="button" class="icon" aria-label={b.prev} title={b.prev} onclick={act(() => jump(-1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.5v14H6zM19 5v14L9.5 12z" /></svg></button>
    <button type="button" class="icon small" aria-label={b.back} title={b.back} onclick={act(() => stepFrames(-1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6v12l-8-6z" /></svg></button>
    <button type="button" class="icon play" aria-label={replay.playing ? b.pause : b.play} title={replay.playing ? b.pause : b.play} onclick={act(togglePlay)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={replay.playing ? 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z' : 'M8 5l11 7-11 7z'} /></svg></button>
    <button type="button" class="icon small" aria-label={b.forward} title={b.forward} onclick={act(() => stepFrames(1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12l8-6z" /></svg></button>
    <button type="button" class="icon" aria-label={b.next} title={b.next} onclick={act(() => jump(1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM5 5l9.5 7L5 19z" /></svg></button>
    <label><span>{b.speed}</span><select value={String(replay.speed)} onchange={pick((x) => setSpeed(Number(x)))}>{#each SPEEDS as x}<option value={String(x)}>{num(x, x < 1 ? (x === 0.25 ? 2 : 1) : 0)}×</option>{/each}</select></label>
    <label><span>{b.camera}</span><select value={replay.director ? 'director' : replay.camera} onchange={pick(setCamera)}>{#each ['director', ...REPLAY_CAMERAS] as id}<option value={id}>{d.cameras[id]}</option>{/each}</select></label>
    <label class="check"><input type="checkbox" bind:checked={replay.path} /><span>{b.path}</span></label>
    <button type="button" class="exit" onclick={onhelp}>{help}</button>
    <button type="button" class="exit" onclick={closeReplay}>{b.exit}</button>
  </div>
</section>

<style>
  .values { position: absolute; left: max(12px, env(safe-area-inset-left)); top: max(12px, env(safe-area-inset-top)); display: flex; gap: 18px; align-items: center; padding: 8px 14px; background: #0b0f12c7; border: 1px solid var(--line); border-radius: 10px; pointer-events: none; }
  dl { display: flex; gap: 6px 18px; margin: 0; } dt { font-size: 12px; color: var(--muted); }
  dd { margin: 0; min-width: 3.6em; font: 700 18px/1.3 'B612 Mono', ui-monospace, monospace; white-space: nowrap; } dd i { font: 12px 'IBM Plex Sans', system-ui, sans-serif; color: var(--muted); }
  .close dd { color: var(--amber); }
  .box { fill: #ffffff14; stroke: #ffffff4d; } .axis { stroke: #ffffff33; } .on { fill: var(--cyan); }
  .values text { fill: var(--muted); font-size: 11px; } .values .big { fill: var(--fg); font-size: 14px; font-weight: 700; }
  .bar { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(920px, calc(100vw - 24px)); padding: 10px 16px 12px; background: #0b0f12d9; border: 1px solid var(--line); border-radius: 12px; }
  .now { display: flex; gap: 12px; align-items: baseline; min-height: 24px; } .now span { color: var(--amber); font-size: 14px; } .now time { margin-left: auto; font: 600 15px 'B612 Mono', ui-monospace, monospace; }
  .line { position: relative; margin: 2px 0 8px; }
  .line input { display: block; width: calc(100% + 16px); margin: 0 -8px; height: 26px; accent-color: var(--cyan); cursor: pointer; }
  .marks { position: relative; height: 14px; }
  .marks button { position: absolute; bottom: 0; width: 14px; height: 14px; padding: 0; margin-left: -7px; background: none; border: 0; cursor: pointer; }
  .marks button::after { content: ''; display: block; width: 3px; height: 10px; margin: 2px auto 0; border-radius: 2px; background: #ffffffa6; }
  .marks button.main::after { width: 5px; height: 14px; margin-top: 0; background: var(--cyan); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .icon { display: grid; place-items: center; width: 40px; height: 40px; padding: 8px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff33; border-radius: 8px; cursor: pointer; }
  .icon svg { width: 22px; height: 22px; fill: currentColor; } .icon.play { width: 52px; color: #06222a; background: var(--cyan); border-color: var(--cyan); }
  .row label { display: flex; gap: 6px; align-items: center; font-size: 14px; color: var(--muted); }
  select { height: 40px; padding: 0 8px; color: var(--fg); background: #1a2126; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; }
  .check { cursor: pointer; } .check input { width: 18px; height: 18px; accent-color: var(--cyan); }
  .exit { margin-left: auto; height: 40px; padding: 0 14px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; cursor: pointer; }
  .exit + .exit { margin-left: 0; }
  :is(button, select, input):focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (max-width: 760px) { .extra { display: none; } .row label:not(.check) span { display: none; } .bar { padding: 8px 12px 10px; } dl { gap: 6px 12px; } dd { font-size: 15px; min-width: 3em; } }
  @media (max-width: 480px) { .small { display: none; } .values { gap: 10px; padding: 6px 10px; } .row { gap: 6px; } select { max-width: 116px; } }
  @media (max-height: 460px) { .values { padding: 4px 10px; } .bar { padding: 4px 12px 6px; } .now { min-height: 20px; } .line { margin-bottom: 4px; } .icon, select, .exit { height: 34px; padding-block: 4px; } .row label:not(.check) span { display: none; } }
  @media (max-height: 460px) and (max-width: 760px) { .small { display: none; } .row { gap: 6px; } .exit { padding-inline: 10px; font-size: 14px; } select { font-size: 14px; max-width: 104px; } }
</style>
