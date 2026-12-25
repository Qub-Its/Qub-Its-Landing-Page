<script>
  // Takeoff simulator, rotation test: a full-window cockpit view with the readouts, and the start, pause and result screens.
  import { onMount, untrack } from 'svelte';
  import { createInput } from '../shared/input/input.js';
  import { eyePose } from '../ldg/lib/camera.js';
  import { createCockpit } from '../ldg/lib/cockpit.svelte.js';
  import { AC737, FLAPS, TAIL_DEG, V } from './lib/aircraft-737.js';
  import DepartureBar from '../shared/departures/DepartureBar.svelte';
  import DeparturePicker from '../shared/departures/DeparturePicker.svelte';
  import DepartureResult from '../shared/departures/DepartureResult.svelte';
  import { fill, TEXT } from '../shared/departures/i18n.js';
  import { DEPARTURE_CYCLE } from '../shared/world/departures.js';
  import { airport, chosen, keepBest, sid } from './lib/departure.svelte.js';
  import { chooseDeparture, debugState, displayed, flight, inputFrame, load, pause, restart, resume, setRudderAid, shown, start, toBriefing, togglePause } from './lib/flight.svelte.js';
  import { SCENARIO_LIST } from './lib/scenarios.js';
  import { RUNWAY } from './lib/sim.js';
  import { detectLang, UI } from './i18n.js';

  const lang = detectLang(), t = UI[lang];
  document.title = `${t.title} | Qub-its Labs`; document.documentElement.lang = lang;
  const params = new URLSearchParams(location.search), autopilot = params.get('autopilot') === '1';
  const coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined)), stage = $state(/** @type {HTMLElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading')), rudder = $state(true), now = $state(0);
  /** @type {Awaited<ReturnType<typeof import('./view3d/world3d.js').createWorldView>>|null} */
  let view = null;
  const input = createInput({ target: window });
  const cockpit = createCockpit({ view: params.get('view') });
  const eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 };
  // The stand-in deck has five flap positions; its display shows the name of the real one.
  const screens = new Proxy(displayed, { get: (s, k) => (k === 'flapSel' ? FLAPS[s.flapSel] : k === 'flaps' ? s.flaps / 2 : s[k]) });
  const shot = { eye, fov: 60, state: screens, pose: cockpit.pose };
  let aspect = 1, placed = /** @type {import('../shared/world/airports.js').Airport|null} */ (null); // airport that the view has built

  const mode = $derived(flight.mode), r = $derived(flight.result);
  const recent = $derived(flight.call.id && now - flight.call.at < 2200 ? t.calls[/** @type {keyof typeof t.calls} */ (flight.call.id)] ?? '' : '');
  const call = $derived(flight.warn.pitchLimit && flight.onGround ? t.tail : recent || (flight.phase === 'set' ? t.prompt : ''));

  const dep = $derived(sid.icao ? chosen() : undefined), td = TEXT[lang];
  $effect(() => { if (mode === 'result' && !flight.demo && !autopilot) untrack(keepBest); });
  $effect(() => { input.exclusive = mode === 'flying'; });
  $effect(() => { if (mode === 'flying') untrack(() => { cockpit.wakeSound(); cockpit.begin(0); /** @type {HTMLElement|null} */ (document.activeElement)?.blur(); }); });

  function resize() { if (stage && view) { const w = stage.clientWidth, h = stage.clientHeight; aspect = w / h; view.resize(w, h, Math.min(devicePixelRatio || 1, 2)); } }
  function command() {
    const f = inputFrame();
    if (!f || status !== 'ready') return;
    for (const id of f.pressed) {
      if (id === 'viewCycle') cockpit.nextView();
      else if (id === 'mute') cockpit.toggleSound();
      else if (id === 'reset') { restart(); return; }
      else if (id === 'pause') { if (f.padLost) pause(true); else if (flight.mode === 'flying' || flight.mode === 'paused') togglePause(); else if (f.device === 'gamepad') restart(); return; }
      else if (id === 'replayToggle' && flight.mode !== 'flying') { if (flight.mode === 'paused') togglePause(); else restart(); return; }
    }
  }
  function onframe() {
    command(); now = performance.now();
    shot.fov = cockpit.update(displayed, flight.mode === 'flying', aspect); cockpit.pose.flaps = flight.flapSel / 2;
    eyePose(displayed, cockpit.look, {}, eye, AC737.eye);
    if (view && placed !== airport()) view.place(placed = airport());
    view?.render(displayed, shot);
  }

  onMount(() => {
    let gone = false;
    toBriefing(); chooseDeparture(params.get('departure'));
    const stop = start({ input, onframe, pilot: autopilot, rate: Number(params.get('rate') ?? 1) });
    import('./view3d/world3d.js')
      .then((m) => m.createWorldView(/** @type {HTMLCanvasElement} */ (canvas), { runway: RUNWAY, airport: (placed = airport()), debugFail: params.get('debug3d') === 'nowebgl' }))
      .then((v) => { if (gone) { v.dispose(); return; } view = v; status = 'ready'; resize(); if (autopilot) restart(); })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
    const ro = new ResizeObserver(resize); if (stage) ro.observe(stage);
    const lost = () => { pause(); view = null; status = 'error'; };
    canvas?.addEventListener('webglcontextlost', lost);
    if (params.has('debug')) /** @type {any} */ (window).__tko = () => ({ mode: flight.mode, state: debugState(), departure: $state.snapshot({ guide: sid.guide, result: sid.result }), view: view?.info(), cockpit: cockpit.debug() });
    return () => { gone = true; stop(); ro.disconnect(); canvas?.removeEventListener('webglcontextlost', lost); cockpit.dispose(); input.destroy(); view?.dispose(); view = null; };
  });

  const n = (/** @type {number} */ v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d || 0).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  /** Rows of the result: what, value, good or not (null = no judgement), target. */
  const rows = $derived.by(() => {
    if (!r) return [];
    const out = /** @type {[string, string, boolean|null, string][]} */ ([]), k = t.rows, l = r.liftoff;
    if (r.rotation && r.outcome !== 'stopped') out.push([k.rotation, `${n(r.rotation.ias)} kt`, r.rotation.ias > V.vr - 4 && r.rotation.ias < V.vr + 10, `${V.vr} kt`]);
    if (l) out.push([k.rate, `${n(l.rate, 1)}°/s`, l.rate >= 1.8 && l.rate <= 3.2, '2–3°/s'], [k.liftoff, `${n(l.pitch, 1)}° · ${n(l.ias)} kt`, l.pitch < 9.5, `7–9°`]);
    if (r.rotation && r.outcome !== 'stopped') out.push([k.margin, `${n(Math.max(0, r.tailMinM) * 100)} cm`, r.tailMinM > 0.3, '> 30 cm']);
    if (r.at35) out.push([k.at35, `${n(r.at35.ias)} kt`, r.at35.ias >= V.v2, `≥ ${V.v2} kt`]);
    if (!l) out.push([k.stop, `${n(r.along)} m ${t.of} ${n(RUNWAY.lengthM)} m`, null, '']);
    return out;
  });
</script>

<!-- Safari starts the sound only inside the click itself. -->
<svelte:window onblur={() => { if (!autopilot) pause(); }} onclick={() => { if (flight.mode === 'flying') cockpit.wakeSound(); }} />

<main class="stage" bind:this={stage} data-mode={mode} data-status={status}>
  <canvas bind:this={canvas} hidden={status === 'nowebgl' || status === 'error'} aria-label={t.view} onpointerdown={cockpit.pointer.down} onpointermove={cockpit.pointer.move} onpointerup={cockpit.pointer.up} onpointercancel={cockpit.pointer.up}></canvas>

  <header class="top" hidden={mode === 'flying'}><a href={t.backHref}>{t.back}</a><strong>{t.title}</strong><nav><a href={t.langHref} aria-label={t.langLabel}>{t.langText}</a></nav></header>

  {#if status !== 'ready'}
    <section class="card" role="status">
      {#if status === 'loading'}<p>{t.loading}</p>{:else if status === 'nowebgl'}<h1>{t.noWebgl}</h1><p>{t.noWebglText}</p>
      {:else}<h1>{t.lost}</h1><p>{t.lostText}</p><button type="button" class="go" onclick={() => location.reload()}>{t.reload}</button>{/if}
    </section>
  {:else if mode === 'flying'}
    <section class="readout">
      <div><span>{t.ias}</span><b>{n(shown.ias)}</b><i>kt</i></div>
      <div class="pitch" class:near={flight.onGround && shown.pitch > TAIL_DEG - 3} class:limit={flight.onGround && shown.pitch > TAIL_DEG - 1.5}><span>{t.pitch}</span><b>{n(shown.pitch, 1)}</b><i>°</i></div>
      <div class="ra"><span>{t.height}</span><b>{n(shown.radioAlt)}</b><i>ft</i></div>
    </section>
    <p class="bugs" aria-label={t.speeds}>{#each [['V1', V.v1], ['VR', V.vr], ['V2', V.v2]] as [name, kt] (name)}<span class:past={shown.ias >= Number(kt)}>{name} <b>{kt}</b></span>{/each}</p>
    {#if dep && sid.guide}<DepartureBar {dep} {lang} guide={sid.guide} now={sid.now} plane={sid.plane} trace={sid.trace} line={sid.line} demo={flight.demo} open={sid.mapOpen} ontoggle={() => { sid.mapOpen = !sid.mapOpen; }} />{/if}
    <p class="call" class:warn={call === t.tail} aria-live="polite">{call}</p>
    <div class="yoke" aria-hidden="true"><i style:top="{50 + flight.stickPitch * 44}%"></i></div>
    <aside class="side">
      <button type="button" onclick={(e) => { cockpit.nextView(); e.currentTarget.blur(); }}>{t.viewLabel}: {t.views[cockpit.ui.view]}</button>
      <button type="button" onclick={(e) => { cockpit.toggleSound(); e.currentTarget.blur(); }}>{t.sound}: {cockpit.ui.sound && !cockpit.ui.blocked ? t.on : t.off}</button>
      <button type="button" onclick={() => pause()}>{t.pause} (P)</button>
      <p>{t.flaps} <b>{FLAPS[flight.flapSel]}</b> · {t.gear} <b>{flight.gearSel ? t.down : t.up}</b></p>
      <p>{t.trim} <b>{n(flight.trim)} kt</b></p>
    </aside>
  {:else}
    <section class="card" class:wide={dep && mode !== 'paused'}>
      {#if mode === 'briefing'}
        <h1>{t.heading}</h1><p class="hint">{t.standIn}</p>
        {#if coarse}<p role="alert">{t.coarse}</p>{/if}
        <DeparturePicker {lang} icao={sid.icao} best={sid.best} onchoose={chooseDeparture} onwatch={() => restart(true)} />
        <fieldset class="scenarios"><legend>{t.situation}</legend>{#each SCENARIO_LIST as s (s.id)}<label><input type="radio" name="scenario" checked={flight.scenario === s.id} onchange={() => load(s.id)} /><span>{s.name[lang]}</span></label>{/each}</fieldset>
        <ol>{#each t.steps as step}<li>{@html step}</li>{/each}</ol><p>{t.warnTail}</p>
        <label class="switch"><input type="checkbox" checked={rudder} onchange={(e) => { rudder = e.currentTarget.checked; setRudderAid(rudder); }} /><span><b>{t.rudder}</b> {t.rudderText}</span></label>
        <button type="button" class="go" onclick={() => restart()}>{t.fly}</button>
      {:else if mode === 'paused'}
        <h1>{t.paused}</h1>{#if flight.padLost}<p role="alert">{t.padLost}</p>{/if}
        <button type="button" class="go" onclick={resume}>{t.resume}</button>
        <div class="actions"><button type="button" onclick={() => restart(flight.demo)}>{t.again}</button><button type="button" onclick={toBriefing}>{t.change}</button></div>
      {:else if r}
        <h1>{!dep || !sid.result ? t.outcomes[/** @type {keyof typeof t.outcomes} */ (r.outcome)] : sid.result.hit ? td.terrain : sid.result.lost ? td.lost : sid.result.complete ? td.done : t.outcomes[/** @type {keyof typeof t.outcomes} */ (r.outcome)]}</h1>
        {#if dep && sid.result && r.liftoff}<DepartureResult {dep} {lang} result={sid.result} trace={sid.trace} line={sid.line} demo={flight.demo} />{/if}
        {#if !r.rotation && r.outcome !== 'stopped'}<p>{t.noRotation}</p>{/if}
        <table class="results"><tbody>{#each rows as [what, value, ok, goal] (what)}<tr><th scope="row">{what}</th><td class:ok={ok === true} class:bad={ok === false}><b>{value}</b></td><td>{goal && `${t.target}: ${goal}`}</td></tr>{/each}</tbody></table>
        <button type="button" class="go" onclick={() => restart()}>{flight.demo ? t.fly : t.again}</button>
        <div class="actions"><button type="button" onclick={toBriefing}>{t.change}</button></div>
      {/if}
      <details open={mode === 'paused'}><summary>{t.controls}</summary><div class="help"><dl>{#each t.keys as [key, what] (key)}<div><dt><kbd>{key}</kbd></dt><dd>{what}</dd></div>{/each}</dl></div><p class="hint">{t.pad}</p></details>
      <p class="legal">{t.legal}{#if dep} {fill(td.legal, { cycle: DEPARTURE_CYCLE })}{/if}</p>
    </section>
  {/if}
</main>
