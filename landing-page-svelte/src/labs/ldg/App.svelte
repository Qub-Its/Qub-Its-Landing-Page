<script>
  // Landing simulator page: a full-window cockpit view with the start, pause and result screens over it.
  import { onMount, tick, untrack } from 'svelte';
  import { seo } from '../../seo.js';
  import { createInput } from '../shared/input/input.js';
  import { detectLang, UI } from './i18n.js';
  import { control, cost, debugState, displayed as s, flight, frameSample, inputFrame, onFrame, onTick, recorder, setInput, setRate, start, stop } from './lib/flight.svelte.js';
  import { activeAirport, carryOn, chooseAirport, chooseLesson, chooseScenario, closeReplay, dismissRotate, finish, followLesson, forcePilot, fly, lookUp, openReplay, pause, restart, resume, session, showLessons, toBriefing, togglePause, wantsLessons } from './lib/session.svelte.js';
  import { isFullscreen, onVisible } from './lib/immersive.js';
  import { eyePose, REPLAY_CAMERAS } from './lib/camera.js';
  import { createCockpit } from './lib/cockpit.svelte.js';
  import Coach from './components/Coach.svelte';
  import LessonEnd from './components/LessonEnd.svelte';
  import CockpitHud from './components/CockpitHud.svelte';
  import { prefs } from './lib/prefs.svelte.js';
  import { createQuality, PIXELS } from './lib/quality.js';
  import { createPerf } from './lib/perf.js';
  import { RUNWAY } from './lib/sim.js';
  import Briefing from './components/Briefing.svelte';
  import PauseMenu from './components/PauseMenu.svelte';
  import HelpDialog from './components/HelpDialog.svelte';
  import * as film from './lib/replay.svelte.js';
  import TouchControls from './components/TouchControls.svelte';

  const lang = detectLang(), t = UI[lang], meta = seo.ldg[lang];
  // The static head is Spanish; localize-heads.mjs writes the English build, this keeps the dev server in sync.
  const setMeta = (/** @type {string} */ q, /** @type {string} */ v) => document.querySelector(q)?.setAttribute('content', v);
  document.title = meta.title; document.documentElement.lang = meta.lang;
  setMeta('meta[name="description"]', meta.description); setMeta('meta[property="og:title"]', meta.title); setMeta('meta[property="og:description"]', meta.ogDescription);

  const params = new URLSearchParams(location.search);
  const debug = params.has('debug'), autopilot = params.get('autopilot') === '1';
  const fixedQuality = /** @type {keyof typeof PIXELS|null} */ (Object.hasOwn(PIXELS, params.get('quality') ?? '') ? params.get('quality') : null);
  const quality = $derived(fixedQuality ?? prefs.quality);
  let sharpness = createQuality();
  const feedbackKey = import.meta.env.VITE_WEB3FORMS_FEEDBACK_KEY;
  const coarse = matchMedia('(pointer: coarse)').matches;

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let stage = $state(/** @type {HTMLElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading'));
  let portrait = $state(false);
  let perfView = $state(/** @type {any} */ (null));
  const mode = $derived(session.mode), touch = $derived(coarse || prefs.touch);

  /** @type {Awaited<ReturnType<typeof import('./view3d/world3d.js').createWorldView>> | null} */
  let view = null;
  // Shift+arrows look around; until the view can turn, they stay as the stick.
  const PROFILE = { keys: { 'Shift+ArrowDown': null, 'Shift+ArrowUp': null, 'Shift+ArrowLeft': null, 'Shift+ArrowRight': null } };
  const input = createInput({ target: window, profile: PROFILE });
  const perf = createPerf();
  const cockpit = createCockpit({ view: params.get('view'), captions: t.captions, lang });
  const opts = { horizonLock: false }, eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 };
  const shot = { mode: /** @type {'cockpit'} */ ('cockpit'), eye, fov: 60, head: /** @type {number[]|undefined} */ (undefined), state: s, pose: cockpit.pose };
  let pixelRatio = 1, frames = 0, lastT = 0, aspect = 1;

  // The result and the replay are loaded once the cockpit is ready, so they do not delay the first flight.
  let late = $state.raw(/** @type {{ Debrief: any, ReplayBar: any }|null} */ (null));
  // The overhead panel comes with its own 3D model the first time that it is opened.
  let overhead = $state.raw(/** @type {{ kit: import('../shared/overhead/kit.js').Kit, panel: Awaited<ReturnType<typeof import('./lib/overhead.js').createPanel>>, Bar: any, parts: Record<string, [string, string]> }|null} */ (null)), overheadFailed = $state(false), covered = { left: 0, bottom: 0 }, panelRun = -1, asked = false;
  const up = $derived(session.overhead && mode === 'flying');
  function loadOverhead() {
    if (overhead || asked || !view) return;
    asked = true; overheadFailed = false; const mine = view;
    Promise.all([import('./lib/overhead.js'), import('../shared/overhead/OverheadBar.svelte'), lang === 'en' ? import('../shared/overhead320/content/en.js') : import('../shared/overhead320/content/es.js')])
      .then(async ([m, bar, { PARTS }]) => { const panel = await m.createPanel({ view: mine, bus: cockpit.bus, caption: cockpit.caption, sounds: m.KIT.TEXT[lang].sounds, coarse }); if (view !== mine) return; panelRun = control.runs; overhead = { kit: m.KIT, panel, Bar: bar.default, parts: PARTS }; sizeOverhead(); })
      .catch(() => { asked = false; overheadFailed = true; });
  }
  $effect(() => { if (up && status === 'ready') untrack(loadOverhead); });
  // Any pause, and leaving the view, lets go of what is being pressed.
  $effect(() => { if (!up) overhead?.panel.rest(); });
  function sizeOverhead() { if (stage) overhead?.panel.resize(stage.clientWidth, stage.clientHeight, covered.left, covered.bottom); }
  function onOverheadSize(/** @type {number} */ w, /** @type {number} */ h) { covered = portrait ? { left: 0, bottom: h } : { left: w + 24, bottom: 0 }; sizeOverhead(); }
  const loadLate = () => Promise.all([import('./components/Debrief.svelte'), import('./components/ReplayBar.svelte')]).then(([a, b]) => { late = { Debrief: a.default, ReplayBar: b.default }; }).catch(() => { lateFailed = true; });
  let lateFailed = $state(false); // the connection failed: the flight goes on, only the result needs a reload
  const values = $state({ height: 0, vs: 0, ias: 0, pitch: 0, bank: 0, stickPitch: 0, stickRoll: 0, lever: 0, rudder: 0, auto: false, reverse: false });
  let placed = /** @type {import('../shared/world/airports.js').Airport|null} */ (null); // airport that the view has built
  let filmed = -1, before = 0;

  /** One frame of the replay. */
  function playback() {
    shot.head = undefined;
    const now = performance.now(), dt = Math.min(0.1, (now - before) / 1000); before = now;
    if (filmed !== control.runs) { filmed = control.runs; view?.loadReplay(film.open(recorder, { wind: { ...flight.wind }, outcome: flight.outcome })); }
    const f = inputFrame(), r = film.advance(dt, help ? 0 : f?.axes.replayScrub ?? 0), moving = film.replay.playing;
    values.height = r.radioAlt; values.vs = r.vs; values.ias = r.ias; values.pitch = r.pitch; values.bank = r.bank;
    values.stickPitch = r.stick.pitch; values.stickRoll = r.stick.roll; values.lever = r.lever; values.rudder = r.rudder; values.auto = r.athr.on; values.reverse = r.rev > 0.05;
    if (moving) cockpit.feed(r);
    const fov = cockpit.update(r, moving, aspect);
    if (film.replay.camera === 'cockpit') { eyePose(r, cockpit.look, opts, eye); shot.fov = fov; shot.state = r; view?.render(r, shot); shot.state = s; }
    else view?.renderExterior(r, film.camera(aspect), film.replay.path && film.replay.camera !== 'chase' && film.replay.camera !== 'wheel');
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
  $effect(() => { void control.runs; untrack(() => cockpit.begin(flight.lever)); });

  function resize() {
    if (!stage) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, PIXELS[quality]) * (quality === 'auto' ? sharpness.scale : 1); aspect = w / h; portrait = h > w;
    view?.resize(w, h, pixelRatio); sizeOverhead();
  }

  $effect(() => { void quality; untrack(() => { sharpness = createQuality(); resize(); }); });

  // The settings load when they are first opened; the flight is already stopped there.
  let Settings = $state.raw(/** @type {any} */ (null)), settings = $state(false);
  function openSettings() { import('./components/Settings.svelte').then((m) => { Settings = m.default; if (session.mode !== 'flying' && session.mode !== 'replay') settings = true; }).catch(() => {}); }

  // The guide loads the same way. Practising a lesson from it leaves the current flight for the start screen.
  let Guide = $state.raw(/** @type {any} */ (null)), guide = $state(false);
  function openGuide() { import('./components/Guide.svelte').then((m) => { Guide = m.default; if (session.mode !== 'flying' && session.mode !== 'replay' && !help && !settings) guide = true; }).catch(() => {}); }
  function practise(/** @type {string} */ id) { showLessons(true); chooseLesson(id); toBriefing(); }

  /** Mode in which the help was opened, or null while it is closed. The flight or the replay waits meanwhile. */
  let help = $state(/** @type {string|null} */ (null));
  function openHelp() {
    if (help || settings || guide || status !== 'ready') return;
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
    const talking = !!help || settings || guide || !!document.querySelector('#fbDialog[open]');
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
    command();
    // The store pauses by itself when the page is hidden. With the overhead open the flight already waits.
    if (session.mode === 'flying' && flight.paused && !session.overhead) pause();
    if (session.mode === 'replay') { playback(); perf.add(cost.frame, performance.now() - cost.start, cost.sim); overlay(); return; }
    if (view && placed !== activeAirport()) view.place(placed = activeAirport());
    before = performance.now();
    shot.fov = cockpit.update(s, session.mode === 'flying', aspect, !session.overhead);
    const p = overhead?.panel, lifted = p?.update(s, up, cockpit.look, shot.fov);
    // A new run finds the panel set for flight again.
    if (p && panelRun !== control.runs) { panelRun = control.runs; p.reset(); }
    shot.head = lifted?.head; if (lifted) shot.fov = lifted.fov;
    opts.horizonLock = prefs.horizonLock;
    if (view) {
      const sample = frameSample();
      eyePose(/** @type {any} */ (sample), lifted?.look ?? cockpit.look, opts, eye);
      view.render(/** @type {any} */ (sample), shot);
    }
    if (session.mode === 'flying') {
      if (quality === 'auto' && !up && sharpness.update(cost.frame)) resize();
      if (flight.t < lastT) perf.reset();
      lastT = flight.t;
      perf.add(cost.frame, performance.now() - cost.start, cost.sim);
      if (!followLesson() && flight.outcome) finish();
    }
    overlay();
  }
  function overlay() { if (debug && ++frames % 15 === 0) perfView = { ...perf.read(), ...view?.info(), pixelRatio }; }

  onMount(() => {
    let gone = false;
    setInput(input); forcePilot(autopilot); setRate(params.get('rate') ?? 1);
    session.seed = Math.max(1, Math.round(Number(params.get('seed'))) || 1);
    chooseScenario(params.get('scenario') ?? session.scenario);
    if (params.has('lesson')) chooseLesson(params.get('lesson') ?? ''); else if (wantsLessons() && !params.has('scenario')) showLessons(true);
    chooseAirport(params.get('airport'), false);
    toBriefing();
    import('./view3d/world3d.js')
      .then((m) => m.createWorldView(/** @type {HTMLCanvasElement} */ (canvas), { runway: RUNWAY, airport: (placed = activeAirport()), debugFail: params.get('debug3d') === 'nowebgl' }))
      .then((v) => { if (gone) { v.dispose(); return; } view = v; status = 'ready'; resize(); if (autopilot) fly(); else if (params.get('view') === 'overhead') lookUp(true); return loadLate(); })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
    const off = onFrame(onframe), offTick = onTick(cockpit.feed), ro = new ResizeObserver(resize);
    if (stage) ro.observe(stage);
    const lost = () => { pause(); view = null; status = 'error'; };
    canvas?.addEventListener('webglcontextlost', lost);
    const offPads = input.onchange(() => { const pads = input.devices(), own = (/** @type {string} */ id) => { const b = input.bindings.devices[id]; return !!b && [...Object.values(b.axes), ...Object.values(b.buttons)].some(Boolean); }; control.pad = pads.find((d) => d.kind === 'standard' || own(d.id))?.id ?? null; control.otherPad = !control.pad && pads.length > 0; control.custom = !!control.pad && own(control.pad); });
    const onHide = () => { if (document.hidden && session.overhead) pause(); }; // the frames stop, so the store cannot say it
    const onFull = () => { if (!isFullscreen()) pause(); };
    document.addEventListener('fullscreenchange', onFull); document.addEventListener('visibilitychange', onVisible); document.addEventListener('visibilitychange', onHide);
    start();
    if (feedbackKey) tick().then(() => import('../shared/feedback/feedback-panel.js')).then((m) => m.mountFeedback({ key: feedbackKey })).catch(() => {});
    if (debug) /** @type {any} */ (window).__ldg = Object.assign(() => ({
      mode: untrack(() => session.mode), scenario: untrack(() => session.scenario), airport: untrack(() => activeAirport().id), lesson: untrack(() => session.lesson), lessonEnd: $state.snapshot(session.lessonEnd), coach: $state.snapshot(session.coach)?.cue?.say.es ?? null, state: debugState(), perf: { ...perf.read(), ...view?.info(), pixelRatio },
      input: { device: control.device, pad: control.pad, devices: input.devices().map((d) => ({ id: d.id, kind: d.kind })) }, attempts: $state.snapshot(session.attempts), result: $state.snapshot(session.result),
      replay: { ...$state.snapshot(film.replay), frames: recorder.n, events: recorder.events.map(({ t, id }) => ({ t, id })) }, cockpit: cockpit.debug(), overhead: overhead?.panel.debug() ?? null,
    }), { audio: cockpit.audio, panel: () => overhead?.panel });
    return () => {
      gone = true; off(); offTick(); offPads(); cockpit.dispose(); ro.disconnect(); canvas?.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('fullscreenchange', onFull); document.removeEventListener('visibilitychange', onVisible); document.removeEventListener('visibilitychange', onHide);
      stop(); setInput(null); input.destroy(); view?.dispose(); view = null;
    };
  });

  const int = (/** @type {number} */ v) => String(Math.round(v) || 0);
</script>

<!-- Safari starts the sound only inside the click itself; the buttons have already acted when it gets here. -->
<svelte:window onkeydown={onhelpkey} onblur={() => { if (!autopilot) pause(); }} onclick={() => { if (session.mode === 'flying') cockpit.wakeSound(); }} />

<main class="stage" bind:this={stage} data-mode={mode} data-touch={touch || undefined} data-status={status}>
  <canvas bind:this={canvas} hidden={status === 'nowebgl' || status === 'error'} aria-label={t.view} onpointerdown={hand('down')} onpointermove={hand('move')} onpointerup={hand('up')} onpointercancel={hand('up')} onwheel={(e) => { if (up) overhead?.panel.pointer.wheel(e); else if (session.mode === 'replay' && film.replay.camera !== 'cockpit') film.pointer.wheel(e); }}></canvas>

  <!-- Hidden, not removed: the feedback panel keeps its button. -->
  <header class="top" hidden={mode === 'flying' || mode === 'replay'}>
    <a href={t.backHref}>{t.back}</a><strong>{t.title}</strong>
    <nav aria-label={t.nav}><a href={t.pfdHref}>PFD<span> →</span></a><a href={t.mcduHref}>MCDU<span> →</span></a><a href={t.langHref} hreflang={t.langText.toLowerCase()} aria-label={t.langLabel}>{t.langText}</a></nav>
    {#if status === 'ready'}<button type="button" class="help-open guide-open" onclick={openGuide}>{t.guide}</button>{/if}
    <button type="button" class="help-open" aria-label={t.help.open} onclick={openHelp}><b aria-hidden="true">?</b><span> {t.help.open}</span></button>
    {#if status === 'ready' && mode !== 'debrief'}<button type="button" class="help-open" aria-label={t.settings} onclick={openSettings}><b aria-hidden="true">⚙︎</b><span> {t.settings}</span></button>{/if}
    {#if feedbackKey}<button type="button" id="feedbackBtn" hidden>{t.feedback}</button>{/if}
  </header>

  {#if status === 'ready' && up}
    {#if overhead}<overhead.Bar kit={overhead.kit} panel={overhead.panel} parts={overhead.parts} {cockpit} ui={t} {lang} onhelp={openHelp} onclose={() => lookUp(false)} onsize={onOverheadSize} />{:else}<section class="card" role="status"><p>{overheadFailed ? t.overhead.failed : t.overhead.loading}</p>{#if overheadFailed}<button type="button" class="go" onclick={loadOverhead}>{t.reload}</button><div class="actions"><button type="button" onclick={() => lookUp(false)}>{t.overhead.back}</button></div>{/if}</section>{/if}
  {:else if status === 'ready' && mode === 'flying'}
    <section class="readout" aria-label={t.readout.label}>
      <div><span>{t.readout.ias}</span><b>{int(s.ias)}</b><i>kt</i></div>
      <div class="ra"><span>{t.readout.ra}</span><b>{int(s.radioAlt)}</b><i>ft</i></div>
      <div><span>{t.readout.vs}</span><b>{int(Math.round(s.vs / 10) * 10)}</b><i>ft/min</i></div>
      <div class="thrust"><span>{t.readout.thrust}</span><b>{flight.athr.on ? 'AUTO' : flight.lever < 0.05 ? t.readout.idle : int(flight.lever * 100)}</b><i>{flight.athr.on || flight.lever < 0.05 ? '' : '%'}</i></div>
    </section>
    <Coach {t} {lang} coarse={touch} />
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
    {#if touch && !session.overhead}<TouchControls {t} state={input.pointerState} onpause={() => pause()} />{/if}
  {:else}
    <section class="card" class:wide={mode === 'debrief' || (mode === 'briefing' && session.lesson !== null)}>
      {#if mode === 'briefing'}<Briefing {t} {lang} coarse={touch} onhelp={openHelp} onguide={openGuide} />{:else if mode === 'paused'}<PauseMenu {t} {lang} {cockpit} onhelp={openHelp} onguide={openGuide} onsettings={openSettings} />{:else if mode === 'lessonEnd'}<LessonEnd {t} {lang} />{:else if late}<late.Debrief {lang} wind={{ ...flight.wind }} />{:else if lateFailed}<h1>{t.failed}</h1><button type="button" class="go" onclick={() => location.reload()}>{t.reload}</button>{:else}<p>{t.loading}</p>{/if}
      <p class="legal">{t.legal}</p>
    </section>
  {/if}

  {#if coarse && portrait && !session.portraitOk && status === 'ready' && mode !== 'replay' && mode !== 'flying'}
    <p class="rotate" role="status"><span>{t.rotate}</span><button type="button" onclick={dismissRotate}>{t.dismiss}</button></p>
  {/if}

  {#if settings && Settings}<Settings {lang} {cockpit} {input} {coarse} onclose={() => (settings = false)} />{/if}
  {#if guide && Guide}<Guide {lang} onpractise={practise} onclose={() => (guide = false)} />{/if}
  {#if help}<HelpDialog {t} {lang} coarse={touch} from={help} onclose={closeHelp} />{/if}

  {#if debug && perfView}
    <pre class="perf">{perfView.fps.toFixed(1)} fps de media · {perfView.seconds.toFixed(0)} s
fotograma p50 {perfView.frameP50} · p95 {perfView.frameP95} · máx {perfView.frameMax.toFixed(0)} ms
código p95 {perfView.scriptP95} ms · simulación {perfView.simMs.toFixed(3)} ms
{perfView.calls} llamadas · {perfView.triangles} triángulos · escala {pixelRatio}</pre>
  {/if}
</main>
