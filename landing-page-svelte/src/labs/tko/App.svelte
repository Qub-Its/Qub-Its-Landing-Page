<script>
  // Takeoff simulator page: a full-window cockpit view with the start, pause and result screens over it.
  import { onMount, tick, untrack } from 'svelte';
  import { seo } from '../../seo.js';
  import { createInput } from '../shared/input/input.js';
  import { DEPARTURE_CYCLE } from '../shared/world/departures.js';
  import DepartureBar from '../shared/departures/DepartureBar.svelte';
  import { fill, TEXT as DEP } from '../shared/departures/i18n.js';
  import { airport, chosen, nav, publish, sid } from './lib/departure.svelte.js';
  import { detectLang, UI } from './i18n.js';
  import { control, debugState, displayed as s, flight, inputFrame, onEvent, onTick, recorder, shown, start } from './lib/flight.svelte.js';
  import { attend, carryOn, chooseDeparture, chooseLesson, chooseScenario, closeReplay, dismissRotate, fly, forcePilot, lookUp, openReplay, pause, restart, resume, session, showLessons, toBriefing, togglePause, wantsLessons } from './lib/session.svelte.js';
  import { isFullscreen, onVisible } from '../ldg/lib/immersive.js';
  import { eyePose } from '../ldg/lib/camera.js';
  import { createFeel } from '../shared/flight/feel.js';
  import { createPerf } from '../ldg/lib/perf.js';
  import { createQuality } from '../ldg/lib/quality.js';
  import CockpitHud from '../ldg/components/CockpitHud.svelte';
  import { AC737, TAIL_DEG, V } from './lib/aircraft-737.js';
  import { REPLAY_CAMERAS } from './lib/cameras.js';
  import { createCockpit } from './lib/cockpit.svelte.js';
  import { RUNWAY } from './lib/sim.js';
  import * as film from './lib/replay.svelte.js';
  import Briefing from './components/Briefing.svelte';
  import Coach from './components/Coach.svelte';
  import HelpDialog from './components/HelpDialog.svelte';
  import LessonEnd from './components/LessonEnd.svelte';
  import PauseMenu from './components/PauseMenu.svelte';
  import TouchControls from './components/TouchControls.svelte';

  const lang = detectLang(), t = UI[lang], meta = seo.tko[lang];
  // The static head is Spanish; localize-heads.mjs writes the English build, this keeps the dev server in sync.
  const setMeta = (/** @type {string} */ q, /** @type {string} */ v) => document.querySelector(q)?.setAttribute('content', v);
  document.title = meta.title; document.documentElement.lang = meta.lang;
  setMeta('meta[name="description"]', meta.description); setMeta('meta[property="og:title"]', meta.title); setMeta('meta[property="og:description"]', meta.ogDescription);

  const params = new URLSearchParams(location.search);
  const debug = params.has('debug'), autopilot = params.get('autopilot') === '1';
  const quality = { low: 1, med: 1.5, high: 2 }[params.get('quality') ?? ''] ?? 2;
  // Without a fixed quality the picture gets less sharp, in steps, while that makes it faster.
  const sharpness = params.has('quality') ? null : createQuality();
  const feedbackKey = import.meta.env.VITE_WEB3FORMS_FEEDBACK_KEY;
  const coarse = matchMedia('(pointer: coarse)').matches;

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let stage = $state(/** @type {HTMLElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading'));
  let portrait = $state(false);
  let perfView = $state(/** @type {any} */ (null));
  const mode = $derived(session.mode);

  /** @type {Awaited<ReturnType<typeof import('./view3d/world3d.js').createWorldView>> | null} */
  let view = null;
  // Shift+arrows look around; until the view can turn, they stay as the stick.
  const PROFILE = { keys: { 'Shift+ArrowDown': null, 'Shift+ArrowUp': null, 'Shift+ArrowLeft': null, 'Shift+ArrowRight': null } };
  const input = createInput({ target: window, profile: PROFILE });
  const perf = createPerf();
  const cockpit = createCockpit({ view: params.get('view'), captions: t.captions });
  // The pilot's head moves with the aircraft: acceleration, seams of the runway, touchdown.
  const feel = createFeel({ engine: 0.00025, runway: 0.0024 }), calm = matchMedia('(prefers-reduced-motion: reduce)'), turned = { yaw: 0, pitch: 0 };
  const eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 };
  const shot = { eye, fov: 60, head: /** @type {number[]|undefined} */ (undefined), state: /** @type {any} */ (s), pose: cockpit.pose, nav: /** @type {ReturnType<typeof nav>} */ (null) };
  let placed = /** @type {import('../shared/world/airports.js').Airport|null} */ (null); // airport that the view has built
  const dep = $derived(sid.on ? chosen() : undefined);
  let pixelRatio = 1, frames = 0, lastRun = 0, aspect = 1;

  // The result and the replay are loaded once the cockpit is ready, so they do not delay the first flight.
  let late = $state.raw(/** @type {{ Debrief: any, ReplayBar: any, DepartureDebrief: any }|null} */ (null));
  // The overhead panel comes with its own 3D model the first time that it is opened.
  let overhead = $state.raw(/** @type {{ kit: import('../shared/overhead/kit.js').Kit, panel: Awaited<ReturnType<typeof import('./lib/overhead.js').createPanel>>, Bar: any, parts: Record<string, [string, string]> }|null} */ (null)), overheadFailed = $state(false), covered = { left: 0, bottom: 0 }, panelRun = -1, asked = false;
  const up = $derived(session.overhead && mode === 'flying');
  function loadOverhead() {
    if (overhead || asked || !view) return;
    asked = true; overheadFailed = false; const mine = view;
    Promise.all([import('./lib/overhead.js'), import('../shared/overhead/OverheadBar.svelte'), lang === 'en' ? import('../shared/overhead737/content/en.js') : import('../shared/overhead737/content/es.js')])
      .then(async ([m, bar, { PARTS }]) => { const panel = await m.createPanel({ view: mine, bus: cockpit.bus, caption: cockpit.caption, sounds: m.KIT.TEXT[lang].sounds, coarse }); if (view !== mine) return; panelRun = control.runs; overhead = { kit: m.KIT, panel, Bar: bar.default, parts: PARTS }; sizeOverhead(); })
      .catch(() => { asked = false; overheadFailed = true; });
  }
  $effect(() => { if (up && status === 'ready') untrack(loadOverhead); });
  // Any pause, and leaving the view, lets go of what is being pressed.
  $effect(() => { if (!up) overhead?.panel.rest(); });
  function sizeOverhead() { if (stage) overhead?.panel.resize(stage.clientWidth, stage.clientHeight, covered.left, covered.bottom); }
  function onOverheadSize(/** @type {number} */ w, /** @type {number} */ h) { covered = portrait ? { left: 0, bottom: h } : { left: w + 24, bottom: 0 }; sizeOverhead(); }
  const loadLate = () => Promise.all([import('./components/Debrief.svelte'), import('./components/ReplayBar.svelte'), import('./components/DepartureDebrief.svelte')]).then(([a, b, c]) => { late = { Debrief: a.default, ReplayBar: b.default, DepartureDebrief: c.default }; }).catch(() => { lateFailed = true; });
  let lateFailed = $state(false); // the connection failed: the flight goes on, only the result needs a reload
  const values = $state({ height: 0, vs: 0, ias: 0, pitch: 0, tail: 0, yokePitch: 0, yokeRoll: 0, lever: 0, rudder: 0, reverse: false });
  let filmed = -1, before = 0;

  /** One frame of the replay. */
  function playback() {
    shot.head = undefined;
    const now = performance.now(), dt = Math.min(0.1, (now - before) / 1000); before = now;
    if (filmed !== control.runs) { filmed = control.runs; view?.loadReplay(film.open(recorder, { wind: { ...flight.wind }, outcome: flight.outcome })); }
    const from = film.replay.t, r = film.advance(dt, help ? 0 : inputFrame()?.axes.replayScrub ?? 0), moving = film.replay.playing;
    values.height = r.radioAlt; values.vs = r.vs; values.ias = r.ias; values.pitch = r.pitch; values.tail = Math.max(0, film.tailHeight());
    values.yokePitch = r.stick.pitch; values.yokeRoll = r.stick.roll; values.lever = r.lever; values.rudder = r.rudder; values.reverse = r.rev > 0.05;
    if (moving) { cockpit.feed(r); if (r.t - from < 0.5) for (const e of recorder.events) if (e.t > from && e.t <= r.t) cockpit.say(e.id); }
    shot.fov = cockpit.update(r, moving, aspect);
    if (film.replay.camera === 'cockpit') { eyePose(r, cockpit.look, {}, eye, AC737.eye); shot.state = r; shot.nav = nav(false); view?.render(r, shot); shot.state = s; }
    else view?.renderExterior(r, film.camera(aspect), film.replay.path && film.replay.camera !== 'chase' && film.replay.camera !== 'tail');
  }
  /** Actions of the replay. @param {string[]} pressed */
  function filmCommand(pressed) {
    if (pressed.includes('replayExit')) { closeReplay(); return; }
    for (const id of pressed) {
      if (id === 'replayPlay' || id === 'pause') { film.togglePlay(); return; }
      if (id === 'replayPrevEvent') film.jump(-1); else if (id === 'replayNextEvent') film.jump(1);
      else if (id === 'replaySlower') film.changeSpeed(-1); else if (id === 'replayFaster') film.changeSpeed(1);
      else if (id === 'viewCycle') film.nextCamera(); else if (id === 'mute') cockpit.toggleSound();
      else if (id === 'reset') { restart(); return; }
      else if (id.startsWith('camera')) film.setCamera(REPLAY_CAMERAS[Number(id.slice(6)) - 1]);
    }
  }
  // Dragging turns the head in the cockpit, and goes around the aircraft in the replay.
  const hand = (/** @type {'down'|'move'|'up'} */ what) => (/** @type {any} */ e) => (session.mode === 'replay' && film.replay.camera !== 'cockpit' ? film.pointer : up && overhead ? overhead.panel.pointer : cockpit.pointer)[what](e);

  // The page scrolls and moves the focus with the arrows and the space bar, except while flying.
  $effect(() => { input.exclusive = !help && ((mode === 'flying' && !session.overhead) || mode === 'replay'); });
  // A flight started with a key or a controller; a click wakes the sound in its own handler (see onclick below).
  $effect(() => { if (mode === 'flying') untrack(cockpit.wakeSound); });
  $effect(() => { void control.runs; untrack(cockpit.begin); });

  function resize() {
    if (!stage) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, quality) * (sharpness?.scale ?? 1); aspect = w / h; portrait = h > w;
    view?.resize(w, h, pixelRatio); sizeOverhead();
  }

  /** Mode in which the help was opened, or null while it is closed. The flight or the replay waits meanwhile. */
  let help = $state(/** @type {string|null} */ (null));
  function openHelp() {
    if (help || status !== 'ready') return;
    help = session.mode;
    if (help === 'flying') pause(); else if (help === 'replay') film.replay.playing = false;
  }
  function closeHelp() { const from = help; help = null; if (from === 'flying') resume(); }
  /** The help has no fixed key position: "?" moves with the keyboard layout. @param {KeyboardEvent} e */
  function onhelpkey(e) {
    if (e.key !== '?' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('#fbDialog[open]')) return;
    e.preventDefault(); if (help) closeHelp(); else openHelp();
  }

  let dialog = false; // a dialog was open in the previous frame
  /** Actions for the page: pause, restart, start. */
  function command() {
    const f = inputFrame();
    if (!f || status !== 'ready') return;
    // Escape closes the dialog and nothing else; the pause button of a controller closes the help too.
    const talking = !!help || !!document.querySelector('#fbDialog[open]');
    if (help && dialog && f.pressed.includes('pause')) closeHelp();
    if (talking || dialog) { dialog = talking || f.pressed.length > 0; return; }
    if (session.mode === 'replay') { filmCommand(f.pressed); return; }
    for (const id of f.pressed) {
      if (id === 'pause') { if (f.padLost) pause(true); else if (f.device === 'gamepad' && (session.mode === 'briefing' || session.mode === 'debrief' || session.mode === 'lessonEnd')) carryOn(); else togglePause(); return; }
      if (id === 'viewCycle') { if (session.overhead) lookUp(false); else cockpit.nextView(); }
      if (id === 'mute') cockpit.toggleSound();
      if (id === 'reset') { restart(); return; }
      if (id === 'replayToggle' && session.mode !== 'flying') { if (session.mode === 'paused') togglePause(); else if (session.mode === 'debrief') openReplay(); else carryOn(); return; }
    }
  }

  function onframe() {
    const at = performance.now(), dt = Math.min(0.1, (at - before) / 1000);
    command();
    if (session.mode === 'replay') { playback(); measure(at); return; }
    before = at;
    shot.fov = cockpit.update(s, session.mode === 'flying', aspect);
    const p = overhead?.panel, lifted = p?.update(s, up, cockpit.look, shot.fov);
    // A new run finds the panel set for takeoff again.
    if (p && panelRun !== control.runs) { panelRun = control.runs; p.reset(); }
    const f = calm.matches || lifted ? feel.rest() : feel.update({ gs: s.gs, nz: s.nz, onGround: s.onGround, power: s.n1 / 100, sink: s.touchdown?.vs }, session.mode === 'flying' ? dt : 0);
    shot.head = lifted ? lifted.head : f.head; if (lifted) shot.fov = lifted.fov;
    turned.yaw = cockpit.look.yaw + f.yaw; turned.pitch = cockpit.look.pitch + f.pitch;
    eyePose(s, lifted?.look ?? turned, {}, eye, AC737.eye);
    publish(s); shot.nav = nav();
    if (view && placed !== airport()) view.place(placed = airport());
    view?.render(s, shot);
    if (session.mode === 'flying') { if (lastRun !== control.runs) { lastRun = control.runs; perf.reset(); } attend(); }
    measure(at);
  }
  let shownAt = 0;
  /** Time between frames and time spent in this one, for ?debug. @param {number} at */
  function measure(at) {
    if (shownAt && session.mode === 'flying' && !up && sharpness?.update(at - shownAt)) resize();
    if (debug && shownAt) perf.add(at - shownAt, performance.now() - at, 0);
    shownAt = at; overlay();
  }
  function overlay() { if (debug && ++frames % 15 === 0) perfView = { ...perf.read(), ...view?.info(), pixelRatio }; }

  onMount(() => {
    let gone = false;
    if (autopilot) forcePilot();
    const stop = start({ input, onframe, onhide: pause, rate: Number(params.get('rate') ?? 1) });
    if (params.has('departure')) chooseDeparture(params.get('departure'));
    chooseScenario(params.get('scenario') ?? session.scenario);
    if (params.has('lesson')) chooseLesson(params.get('lesson') ?? ''); else if (wantsLessons() && !params.has('scenario') && !params.has('departure')) showLessons(true);
    toBriefing();
    import('./view3d/world3d.js')
      .then((m) => m.createWorldView(/** @type {HTMLCanvasElement} */ (canvas), { runway: RUNWAY, airport: (placed = airport()), debugFail: params.get('debug3d') === 'nowebgl' }))
      .then((v) => { if (gone) { v.dispose(); return; } view = v; status = 'ready'; resize(); if (autopilot) fly(); else if (params.get('view') === 'overhead') lookUp(true); return loadLate(); })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
    const offTick = onTick(cockpit.feed), offEvents = onEvent((e) => cockpit.say(e.id)), ro = new ResizeObserver(resize);
    if (stage) ro.observe(stage);
    const lost = () => { pause(); view = null; status = 'error'; };
    canvas?.addEventListener('webglcontextlost', lost);
    const offPads = input.onchange(() => { const pads = input.devices(); control.pad = pads.find((d) => d.kind === 'standard')?.id ?? null; control.otherPad = !control.pad && pads.length > 0; });
    const onFull = () => { if (!isFullscreen()) pause(); };
    document.addEventListener('fullscreenchange', onFull); document.addEventListener('visibilitychange', onVisible);
    if (feedbackKey) tick().then(() => import('../shared/feedback/feedback-panel.js')).then((m) => m.mountFeedback({ key: feedbackKey })).catch(() => {});
    if (debug) /** @type {any} */ (window).__tko = Object.assign(() => ({
      mode: untrack(() => session.mode), scenario: untrack(() => session.scenario), lesson: untrack(() => session.lesson), lessonEnd: $state.snapshot(session.lessonEnd), coach: $state.snapshot(session.coach)?.cue?.say.es ?? null, state: debugState(), perf: { ...perf.read(), ...view?.info(), pixelRatio },
      input: { device: control.device, pad: control.pad, devices: input.devices().map((d) => ({ id: d.id, kind: d.kind })) }, result: $state.snapshot(session.result), departure: untrack(() => sid.on) ? { guide: $state.snapshot(sid.guide), result: $state.snapshot(sid.result) } : null,
      replay: { ...$state.snapshot(film.replay), frames: recorder.n, events: recorder.events.map(({ t, id }) => ({ t, id })) }, cockpit: cockpit.debug(), overhead: overhead?.panel.debug() ?? null,
    }), { audio: cockpit.audio, panel: () => overhead?.panel });
    return () => {
      gone = true; offEvents(); offTick(); offPads(); cockpit.dispose(); ro.disconnect(); canvas?.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('fullscreenchange', onFull); document.removeEventListener('visibilitychange', onVisible);
      stop(); input.destroy(); view?.dispose(); view = null;
    };
  });

  const int = (/** @type {number} */ v) => String(Math.round(v) || 0), close = $derived(flight.onGround && flight.phase === 'rotate' && shown.pitch > TAIL_DEG - 3);
  /** What the page itself has to say: danger first, then what to do. */
  const note = $derived(close ? t.tail : flight.phase === 'set' && !session.coach && !coarse ? t.set : '');
</script>

<!-- Safari starts the sound only inside the click itself; the buttons have already acted when it gets here. -->
<svelte:window onkeydown={onhelpkey} onblur={() => { if (!autopilot) pause(); }} onclick={() => { if (session.mode === 'flying') cockpit.wakeSound(); }} />

<main class="stage" bind:this={stage} data-mode={mode} data-touch={coarse || undefined} data-status={status}>
  <canvas bind:this={canvas} hidden={status === 'nowebgl' || status === 'error'} aria-label={t.view} onpointerdown={hand('down')} onpointermove={hand('move')} onpointerup={hand('up')} onpointercancel={hand('up')} onwheel={(e) => { if (up) overhead?.panel.pointer.wheel(e); else if (session.mode === 'replay' && film.replay.camera !== 'cockpit') film.pointer.wheel(e); }}></canvas>

  <!-- Hidden, not removed: the feedback panel keeps its button. -->
  <header class="top" hidden={mode === 'flying' || mode === 'replay'}>
    <a href={t.backHref}>{t.back}</a><strong>{t.title}</strong>
    <nav aria-label={t.nav}><a href={t.ldgHref}>{t.ldgText}</a><a href={t.langHref} hreflang={t.langText.toLowerCase()} aria-label={t.langLabel}>{t.langText}</a></nav>
    <button type="button" class="help-open" onclick={openHelp}><b aria-hidden="true">?</b> {t.help.open}</button>
    {#if feedbackKey}<button type="button" id="feedbackBtn" hidden>{t.feedback}</button>{/if}
  </header>

  {#if status === 'ready' && up}
    {#if overhead}<overhead.Bar kit={overhead.kit} panel={overhead.panel} parts={overhead.parts} {cockpit} ui={t} {lang} onhelp={openHelp} onclose={() => lookUp(false)} onsize={onOverheadSize} />{:else}<section class="card" role="status"><p>{overheadFailed ? t.overhead.failed : t.overhead.loading}</p>{#if overheadFailed}<button type="button" class="go" onclick={loadOverhead}>{t.reload}</button><div class="actions"><button type="button" onclick={() => lookUp(false)}>{t.overhead.back}</button></div>{/if}</section>{/if}
  {:else if status === 'ready' && mode === 'flying'}
    <section class="readout" aria-label={t.readout.label}>
      <div><span>{t.readout.ias}</span><b>{int(shown.ias)}</b><i>kt</i></div>
      <div class="pitch" class:near={close} class:limit={flight.onGround && shown.pitch > TAIL_DEG - 1.5}><span>{t.readout.pitch}</span><b>{(Math.abs(shown.pitch) < 0.05 ? 0 : shown.pitch).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b><i>°</i></div>
      <div class="ra"><span>{t.readout.ra}</span><b>{int(shown.radioAlt)}</b><i>ft</i></div>
    </section>
    {#if flight.onGround}<p class="bugs" aria-label={t.readout.speeds}>{#each [['V1', V.v1], ['VR', V.vr], ['V2', V.v2]] as [name, kt] (name)}<span class:past={shown.ias >= Number(kt)}>{name} <b>{kt}</b></span>{/each}</p>{/if}
    <p class="call" class:warn={close} aria-live="polite">{note}</p>
    <Coach {t} {lang} {coarse} />
    {#if dep && sid.guide}<DepartureBar {dep} {lang} guide={sid.guide} now={sid.now} plane={sid.plane} trace={sid.trace} line={sid.line} demo={session.demo} open={sid.mapOpen} ontoggle={() => { sid.mapOpen = !sid.mapOpen; }} />{/if}
    <CockpitHud {cockpit} {t} onhelp={openHelp} extra={{ label: t.overhead.view, open: () => lookUp(true) }} />
  {/if}

  {#if status !== 'ready'}
    <section class="card" role="status">
      {#if status === 'loading'}<p>{t.loading}</p>
      {:else if status === 'nowebgl'}<h1>{t.noWebgl}</h1><p>{t.noWebglText}</p>
      {:else}<h1>{t.lost}</h1><p>{t.lostText}</p><button type="button" class="go" onclick={() => location.reload()}>{t.reload}</button>{/if}
    </section>
  {:else if mode === 'replay'}
    {#if late}<late.ReplayBar {lang} {values} help={t.help.open} onhelp={openHelp} />{/if}
  {:else if mode === 'flying'}
    {#if coarse && !session.overhead}<TouchControls {t} state={input.pointerState} onpause={() => pause()} />{/if}
  {:else}
    <section class="card" class:wide={mode === 'debrief' || (mode === 'briefing' && !!dep) || (mode === 'briefing' && session.lesson !== null)}>
      {#if mode === 'briefing'}<Briefing {t} {lang} {coarse} onhelp={openHelp} />{:else if mode === 'paused'}<PauseMenu {t} {lang} {cockpit} onhelp={openHelp} />{:else if mode === 'lessonEnd'}<LessonEnd {t} {lang} />{:else if late && dep}<late.DepartureDebrief {lang} {dep} />{:else if late}<late.Debrief {lang} />{:else if lateFailed}<h1>{t.failed}</h1><button type="button" class="go" onclick={() => location.reload()}>{t.reload}</button>{:else}<p>{t.loading}</p>{/if}
      <p class="legal">{t.legal}{#if dep}{' '}{fill(DEP[lang].legal, { cycle: DEPARTURE_CYCLE })}{/if}</p>
    </section>
  {/if}

  {#if coarse && portrait && !session.portraitOk && status === 'ready' && mode !== 'replay' && mode !== 'flying'}
    <p class="rotate" role="status"><span>{t.rotate}</span><button type="button" onclick={dismissRotate}>{t.dismiss}</button></p>
  {/if}

  {#if help}<HelpDialog {t} {lang} {coarse} from={help} onclose={closeHelp} />{/if}

  {#if debug && perfView}
    <pre class="perf">{perfView.fps.toFixed(1)} fps de media · {perfView.seconds.toFixed(0)} s
fotograma p50 {perfView.frameP50} · p95 {perfView.frameP95} · máx {perfView.frameMax.toFixed(0)} ms
código p95 {perfView.scriptP95} ms
{perfView.calls} llamadas · {perfView.triangles} triángulos · escala {pixelRatio}</pre>
  {/if}
</main>
