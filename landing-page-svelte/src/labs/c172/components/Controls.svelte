<script>
  // Controls of the aeroplane: yoke pad, throttle, trim, flaps, brakes and pedals, plus the situation picker and settings.
  // The pad and the hold buttons write the shared input layer's pointer state; the keyboard and controllers never pass here.
  import { onDestroy } from 'svelte';
  import { AIRPORT_LIST, control, flight, SCENARIOS, saveSettings, setAutoRudder, setFlaps, setThrottle, settings, togglePause, WINDS } from '../lib/flight.svelte.js';
  import { FLAPS } from '../lib/aircraft.js';
  import { outlineOf } from '../lib/layout.js';
  import { PARTS } from '../content/parts.js';
  import { UI } from '../i18n.js';
  import { scenarioName } from '../lib/scenarios.js';

  /** @type {{ lang: 'es'|'en', pointer: ReturnType<typeof import('../../shared/input/input.js').createInput>['pointerState'], explain: boolean, highlight: string|null,
   *   onpart: (id: string) => void, pedals: boolean, onscenario: (id: string) => void, onwind: (id: string) => void, onairport: (id: string) => void, onreset: () => void }} */
  let { lang, pointer, explain, highlight, onpart, pedals, onscenario, onwind, onairport, onreset } = $props();
  const t = $derived(UI[lang]);
  /** The wind that blows now, which a lesson may have set. */
  const wind = $derived(WINDS.find((w) => Math.abs(w.cross) === flight.wind.kt && (w.cross === 0 || w.cross < 0 === (flight.wind.dir === 0)))?.id ?? 'calm');
  const off = $derived(control.auto || !!flight.crashed);

  // ---- yoke
  let thumb = -1; // one finger: a second one on the pad is ignored
  /** @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function yoke(e) {
    if (explain) return;
    if (e.type === 'pointerdown' && thumb === -1) { e.currentTarget.setPointerCapture(thumb = e.pointerId); e.preventDefault(); }
    if (e.pointerId !== thumb) return;
    const r = e.currentTarget.getBoundingClientRect(), R = r.width * 0.39;
    const x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R, k = Math.max(1, Math.hypot(x, y));
    pointer.stickX = x / k; pointer.stickY = y / k;
  }
  const centre = (/** @type {PointerEvent} */ e) => { if (e.pointerId === thumb) { thumb = -1; pointer.stickX = pointer.stickY = 0; } };

  // ---- buttons that act while they are held, with a pointer or with Enter and the space bar
  let held = $state(/** @type {string|null} */ (null));
  const press = (/** @type {string} */ id, /** @type {boolean} */ down) => { if (down && !explain) { pointer.buttons.add(id); held = id; } else { pointer.buttons.delete(id); if (held === id) held = null; } };
  const hold = (/** @type {string} */ id) => ({
    onpointerdown: (/** @type {PointerEvent & { currentTarget: HTMLElement }} */ e) => { e.currentTarget.setPointerCapture(e.pointerId); press(id, true); },
    onpointerup: () => press(id, false), onpointercancel: () => press(id, false), onblur: () => press(id, false), oncontextmenu: (/** @type {Event} */ e) => e.preventDefault(),
    onkeydown: (/** @type {KeyboardEvent} */ e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); press(id, true); } },
    onkeyup: (/** @type {KeyboardEvent} */ e) => { if (e.code === 'Enter' || e.code === 'Space') press(id, false); },
  });
  const rudder = (/** @type {number} */ v) => { pointer.rudder = v; };
  onDestroy(() => { pointer.stickX = pointer.stickY = pointer.rudder = 0; pointer.buttons.clear(); });

  function explainClick(/** @type {MouseEvent} */ e) {
    if (!explain) return;
    const el = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('[data-part]'));
    if (el) { e.preventDefault(); onpart(el.dataset.part ?? ''); }
  }
  /** Parts with no outline on the panel are marked here. */
  const lit = (/** @type {string} */ id) => highlight === id && (!outlineOf(id) || id === 'throttle' || id === 'trimWheel' || id === 'flapLever');
  const pct = $derived(Math.round(flight.throttle * 100));
</script>

{#snippet name(id, text)}
  {#if explain}<button type="button" class="lbl ask" onclick={(e) => { e.stopPropagation(); onpart(id); }} aria-label="{text}: {PARTS[id][lang].title}">{text} ?</button>{:else}<span class="lbl">{text}</span>{/if}
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="controls" class:auto={control.auto} onclickcapture={explainClick}>
  <div class="c-yoke" class:lit={lit('yoke')} data-part="yoke">
    {@render name('yoke', control.auto ? t.demoFlying : t.yoke)}
    <div class="pad" role="group" aria-label={t.yokePad} onpointerdown={yoke} onpointermove={yoke} onpointerup={centre} onpointercancel={centre} onlostpointercapture={centre}>
      <span class="ax top" aria-hidden="true">{t.push}</span><span class="ax bottom" aria-hidden="true">{t.pull}</span>
      <i class="knob" style:left="{50 + flight.yoke.roll * 39}%" style:top="{50 + flight.yoke.pitch * 39}%" aria-hidden="true"></i>
    </div>
    <span class="small hint">{t.yokeHint}</span>
  </div>

  <div class="c-power" class:lit={lit('throttle')} data-part="throttle">
    {@render name('throttle', t.throttle)}
    <input class="lever" type="range" min="0" max="100" step="1" value={pct} disabled={off} aria-label={t.throttle} aria-valuetext="{pct}%, {Math.round(flight.rpm / 10) * 10} rpm" oninput={(e) => setThrottle(+e.currentTarget.value / 100)} />
    <output>{pct}%</output>
  </div>

  <div class="c-aux">
    <div class="group" class:lit={lit('trimWheel')} data-part="trimWheel">
      {@render name('trimWheel', t.trim)}
      <div class="seg" role="group" aria-label={t.trim}>
        <button type="button" class="segbtn" class:on={held === 'trimDown'} disabled={off} aria-label={t.trimDownBtn} {...hold('trimDown')}><span class="mark">▲</span> {t.trimDn.split(' ')[0]} ↓</button>
        <button type="button" class="segbtn" class:on={held === 'trimUp'} disabled={off} aria-label={t.trimUpBtn} {...hold('trimUp')}><span class="mark">▼</span> {t.trimUp.split(' ')[0]} ↑</button>
      </div>
    </div>
    <div class="group" class:lit={lit('flapLever')} data-part="flapLever">
      {@render name('flapLever', t.flaps)}
      <div class="seg" role="group" aria-label={t.flaps}>
        {#each FLAPS as f}<button type="button" class="segbtn" class:on={flight.flapSel === f} aria-pressed={flight.flapSel === f} disabled={off} onclick={() => setFlaps(f)}>{f}°</button>{/each}
      </div>
    </div>
    <div class="group" class:lit={lit('brakes')} data-part="brakes">
      <button type="button" class="btn wide" class:held={held === 'brake'} disabled={off} aria-pressed={held === 'brake'} {...hold('brake')}>{t.brake}</button>
    </div>
    {#if !flight.autoRudder}
      <div class="group" class:lit={lit('rudderPedals')} data-part="rudderPedals">
        {@render name('rudderPedals', t.rudder)}
        <input class="pedals" type="range" min="-100" max="100" step="5" value={Math.round(flight.rudder * 100)} aria-valuetext={t.rudderValue(Math.round(flight.rudder * 100))} disabled={off} aria-label={t.rudder}
          oninput={(e) => rudder(+e.currentTarget.value / 100)} onchange={() => rudder(0)} onpointerup={() => rudder(0)} onpointercancel={() => rudder(0)} onblur={() => rudder(0)} />
        <span class="ends" aria-hidden="true"><span>Q · {t.rudderL}</span><span>{t.rudderR} · E</span></span>
      </div>
    {/if}
  </div>

  <div class="c-admin">
    <label class="sel"><span class="lbl">{t.airport}</span>
      <select data-airport value={flight.airport} onchange={(e) => { onairport(e.currentTarget.value); e.currentTarget.blur(); }}>
        {#each AIRPORT_LIST as a (a.id)}<option value={a.id}>{a.name[lang]}</option>{/each}
      </select></label>
    {#if flight.airport !== 'SQ01'}<p class="small not-nav">{t.notNav} {t.levelRunway}</p>{/if}
    <label class="sel"><span class="lbl">{t.scenario}</span>
      <select value={flight.scenario} onchange={(e) => { onscenario(e.currentTarget.value); e.currentTarget.blur(); }}>
        {#each SCENARIOS as sc (sc.id)}<option value={sc.id}>{scenarioName(sc, lang, flight.airport)}</option>{/each}
      </select></label>
    <label class="sel"><span class="lbl">{t.wind}</span>
      <select data-wind value={wind} onchange={(e) => { onwind(e.currentTarget.value); e.currentTarget.blur(); }}>
        {#each WINDS as w (w.id)}<option value={w.id}>{w.name[lang]}</option>{/each}
      </select></label>
    <div class="btns">
      <button type="button" class="btn" data-pause aria-pressed={flight.paused} onclick={togglePause}>{flight.paused ? t.resume : t.pause}</button>
      <button type="button" class="btn" data-reset onclick={onreset}>{t.reset}</button>
    </div>
    <details class="set">
      <summary>{t.settings}</summary>
      <div>
        <label data-part="rudderPedals"><input type="checkbox" checked={flight.autoRudder} disabled={pedals} onchange={(e) => setAutoRudder(e.currentTarget.checked)} /> {t.autoRudder}{#if pedals}<span class="small">{t.rudderLocked}</span>{/if}</label>
        <label><input type="checkbox" bind:checked={settings.readouts} onchange={saveSettings} /> {t.readouts}</label>
        <label><input type="checkbox" checked={settings.baroUnit === 'hPa'} onchange={(e) => { settings.baroUnit = e.currentTarget.checked ? 'hPa' : 'inHg'; saveSettings(); }} /> {t.baroUnit}</label>
      </div>
    </details>
  </div>
</div>
