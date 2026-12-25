<script>
  // Controls of a connected controller, stick, throttle or pedals: which one does what. The person moves the control and the
  // page learns its number, its direction and its travel.
  import { onDestroy, onMount } from 'svelte';
  import { AXIS_ROWS, BUTTON_ROWS } from '../content/settings.js';
  import { padName } from '../content/controls.js';
  /** @type {{ t: any, lang: 'es'|'en', input: ReturnType<typeof import('../../shared/input/input.js').createInput>, oncapture: (on: boolean) => void }} */
  let { t, lang, input, oncapture } = $props();

  let devices = $state.raw(input.devices()), chosen = $state(''), version = $state(0);
  const device = $derived(devices.find((d) => d.id === chosen) ?? devices[0]);
  const pad = $derived.by(() => { void version; return device ? input.padBindings(device.id) : null; });
  /** What is being learnt. step 'move': waiting for the control; 'travel': measuring an axis. */
  let learning = $state(/** @type {{ row: any, step: 'move'|'travel', axis: number, note: string }|null} */ (null));
  let rest = /** @type {number[]} */ ([]), low = 0, high = 0, sign = 1, cancel = () => {}, raf = 0;
  let live = $state(0); // position of the axis being measured, −1…1

  const list = (/** @type {any} */ b) => [b ?? []].flat().map((/** @type {string} */ a) => a.replace(/[+-]$/, ''));
  /** Names of the controls that do an action. */
  function where(/** @type {any} */ row) {
    if (!pad || !device) return '';
    const std = device.kind === 'standard', has = (/** @type {any} */ b) => list(b).some((a) => row.does.includes(a)), out = [];
    for (const [i, b] of Object.entries(pad.axes)) if (b && has(b.action)) out.push(std && +i < 4 ? t.stickAxis[+i] : `${t.axis} ${+i + 1}`);
    for (const [i, b] of Object.entries(pad.buttons)) if (has(b)) out.push(std && +i < 16 ? padName(+i, lang) ?? `${t.button} ${+i + 1}` : `${t.button} ${+i + 1}`);
    return out.join(' · ');
  }
  function stop() { cancel(); cancel = () => {}; cancelAnimationFrame(raf); learning = null; oncapture(false); }
  function learn(/** @type {any} */ row) {
    stop(); if (!device) return;
    const id = device.id; rest = input.devices().find((d) => d.id === id)?.axes ?? [];
    learning = { row, step: 'move', axis: -1, note: '' }; oncapture(true); listen(id);
  }
  function listen(/** @type {string} */ id) {
    cancel = input.capture((c) => {
      if (!learning) return;
      if (!c) { stop(); return; }
      const again = (/** @type {string} */ note) => { if (learning) learning.note = note; listen(id); };
      if (c.type === 'key') { again(t.isKey); return; }
      if (c.device !== id) { again(t.isOther); return; }
      if (c.type === 'button') {
        if (learning.row.axis && !learning.row.level) { again(t.needsAxis); return; }
        input.assign(id, learning.row.does, { type: 'button', index: c.index }); stop(); return;
      }
      const now = input.devices().find((d) => d.id === id)?.axes[c.index] ?? 0;
      sign = Math.sign(now - (rest[c.index] ?? 0)) || 1;
      if (!learning.row.axis) { input.assign(id, learning.row.does, { type: 'axis', index: c.index }, { rest: 0, min: -1, max: 1, invert: sign < 0 }); stop(); return; }
      low = Math.min(now, rest[c.index]); high = Math.max(now, rest[c.index]); live = now;
      learning.axis = c.index; learning.step = 'travel'; learning.note = ''; measure(id);
    });
  }
  function measure(/** @type {string} */ id) {
    if (!learning) return;
    const v = input.devices().find((d) => d.id === id)?.axes[learning.axis];
    if (v === undefined) { stop(); return; }
    live = v; low = Math.min(low, v); high = Math.max(high, v);
    raf = requestAnimationFrame(() => measure(id));
  }
  function finish() {
    if (!learning || !device) return;
    const at = rest[learning.axis] ?? 0, row = learning.row;
    // Without the whole travel, the usual one. A lever has no rest: it starts where the least thrust is.
    let min = Math.min(low, at), max = Math.max(high, at);
    const lever = row.does[0] === 'throttleAxis';
    if (max - min < 0.8) { min = -1; max = 1; }
    let still = Math.min(max, Math.max(min, at));
    if (lever) still = min; else if (row.level) still = sign > 0 ? min : max; else if (still - min < 0.3 || max - still < 0.3) { still = 0; min = -1; max = 1; }
    input.assign(device.id, row.does, { type: 'axis', index: learning.axis }, { rest: still, min, max, invert: lever ? live < (min + max) / 2 : !row.level && sign < 0 });
    stop();
  }
  onMount(() => input.onchange(() => { devices = input.devices(); version++; if (learning && !devices.some((d) => d.id === device?.id)) stop(); }));
  onDestroy(stop);
  const short = (/** @type {string} */ id) => id.replace(/\s*\((STANDARD GAMEPAD|Vendor).*$/i, '').trim() || id;
</script>

<h3>{t.pads}</h3>
{#if !device}
  <p>{t.noPad}</p>
{:else}
  {#if devices.length > 1}
    <label class="which">{t.which} <select value={device.id} onchange={(e) => { stop(); chosen = e.currentTarget.value; }}>{#each devices as d (d.id)}<option value={d.id}>{short(d.id)}</option>{/each}</select></label>
  {:else}<p><b>{short(device.id)}</b></p>{/if}
  <p>{device.kind === 'standard' ? t.ready : t.unknown}</p>
  <ul>
    {#each [...AXIS_ROWS, ...BUTTON_ROWS] as row (row.id)}
      <li class:busy={learning?.row.id === row.id}>
        <span class="name">{row[lang]}</span>
        {#if learning?.row.id === row.id}
          <div class="ask" role="status">
            {#if learning.step === 'move'}<p>{row.ask?.[lang] ?? t.press}</p>{#if learning.note}<p class="note">{learning.note}</p>{/if}
            {:else}<p>{row.does[0] === 'throttleAxis' ? t.travelLever : t.travel}</p><div class="bar" aria-hidden="true"><i style:left="{(live + 1) * 50}%"></i></div>{/if}
            <div class="row">{#if learning.step === 'travel'}<button type="button" class="ok" onclick={finish}>{t.ok}</button>{/if}<button type="button" onclick={stop}>{t.cancel}</button></div>
          </div>
        {:else}
          <span class="now">{where(row) || t.none}</span>
          <button type="button" aria-label="{where(row) ? t.change : t.assign}: {row[lang]}" onclick={() => learn(row)}>{where(row) ? t.change : t.assign}</button>
        {/if}
      </li>
    {/each}
  </ul>
  <p>{t.shared}</p>
  <button type="button" class="wide" onclick={() => { stop(); input.resetBindings(); }}>{t.resetPads}</button>
{/if}

<style>
  h3 { margin: 4px 0 0; font-size: 15px; }
  p { margin: 0; color: var(--muted); font-size: 14px; }
  p b { color: var(--fg); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(92px, auto); align-items: center; gap: 4px 12px; padding: 6px 0; border-bottom: 1px solid #ffffff1a; font-size: 15px; }
  li.busy { grid-template-columns: 1fr; padding: 10px 12px; border: 1px solid var(--cyan); border-radius: 8px; }
  .now { color: var(--muted); overflow-wrap: anywhere; }
  .ask { display: grid; gap: 8px; }
  .ask p { color: var(--fg); }
  .ask .note { color: var(--amber); }
  .row { display: flex; gap: 8px; }
  button { min-height: 40px; padding: 6px 14px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; cursor: pointer; }
  .ok { color: #06222a; background: var(--cyan); border-color: var(--cyan); font-weight: 600; }
  .wide { justify-self: start; }
  .bar { position: relative; height: 10px; border-radius: 5px; background: #ffffff26; }
  .bar i { position: absolute; top: -3px; width: 6px; height: 16px; margin-left: -3px; border-radius: 3px; background: var(--cyan); }
  .which { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 15px; }
  select { min-height: 40px; max-width: 100%; padding: 6px 10px; color: var(--fg); background: #1a2329; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; }
  @media (max-width: 480px) { li:not(.busy) { grid-template-columns: minmax(0, 1fr) auto; } .now { grid-row: 2; } li:not(.busy) button { grid-row: 1 / 3; grid-column: 2; } }
</style>
