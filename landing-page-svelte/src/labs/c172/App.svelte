<script>
  // C172 simulator page shell: header, instrument panel and controls on the left, Guía / Lecciones / Maniobras panel on the
  // right (a rail when collapsed, a bottom sheet ≤ 980px), explain mode, lesson runner, manoeuvres, 3D window and glossary.
  import { onDestroy, onMount, tick } from 'svelte';
  import { seo } from '../../seo.js';
  import { createInput } from '../shared/input/input.js';
  import { detectLang, UI } from './i18n.js';
  import Panel6 from './components/panel/Panel6.svelte';
  import Readouts from './components/panel/Readouts.svelte';
  import Controls from './components/Controls.svelte';
  import Panel from './components/Panel.svelte';
  import PanelRail from './components/PanelRail.svelte';
  import World3d from './components/World3d.svelte';
  import Cockpit3d from './components/Cockpit3d.svelte';
  import ExplainCard from './components/ExplainCard.svelte';
  import Lessons from './components/Lessons.svelte';
  import TaskBar from './components/TaskBar.svelte';
  import Maneuvers from './components/Maneuvers.svelte';
  import ManeuverBar from './components/ManeuverBar.svelte';
  import Glossary from './components/Glossary.svelte';
  import CrNotice from '../shared/world/CrNotice.svelte';
  import { AIRPORT_LIST, knownAirport } from './lib/world.js';
  import { bands, endManeuver, mv, startManeuver } from './lib/maneuver.svelte.js';
  import { PARTS } from './content/parts.js';
  import { createRunner, LESSONS, loadProgress, newCtx, saveProgress, setupLesson, tasksOf } from './content/lessons.js';
  import { control, debugState, displayed, flight, loadScenario, onPress, onTick, pause, restoreRudder, saveSettings, settings, setUp, start, stop, togglePause } from './lib/flight.svelte.js';
  import { debugSound, followSound, stopSound, toggleSound, wakeSound } from './lib/sound.svelte.js';
  import { maneuverById } from './lib/maneuvers.js';
  import { C172_PROFILE } from './lib/input-profile.js';
  import { VIEW_IDS } from './lib/deck-pose.js';
  import { createInitialState } from './lib/schema.js';
  import { applyScenario } from './lib/scenarios.js';

  const lang = detectLang();
  const t = UI[lang];
  const meta = seo.c172[lang];

  // ---- <head>: the static index.html is Spanish; localize-heads.mjs writes the English build, this keeps dev/runtime in sync.
  const setMeta = (/** @type {string} */ selector, /** @type {string} */ value) => document.querySelector(selector)?.setAttribute('content', value);
  document.title = meta.title;
  document.documentElement.lang = meta.lang;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', meta.url);
  setMeta('meta[name="description"]', meta.description);
  setMeta('meta[property="og:locale"]', meta.ogLocale);
  setMeta('meta[property="og:title"]', meta.title);
  setMeta('meta[property="og:description"]', meta.ogDescription);
  setMeta('meta[property="og:url"]', meta.url);
  setMeta('meta[name="twitter:title"]', meta.title);
  setMeta('meta[name="twitter:description"]', meta.ogDescription);
  setMeta('meta[property="og:image:alt"]', meta.imageAlt);

  const input = createInput({ target: window, profile: C172_PROFILE });
  const takeoffTrim = applyScenario(createInitialState(), 'runway').trim;

  // ---- UI state
  let explain = $state(false);
  let part = $state(/** @type {string|null} */ (null));
  let tab = $state(/** @type {'guide'|'lessons'|'man'} */ ('guide'));
  let sheetOpen = $state(false);
  let glossaryOpen = $state(false);
  const COLLAPSED_KEY = 'qubits.c172.panelCollapsed', VIEW3D_KEY = 'qubits.c172.view3d', COCKPIT_KEY = 'qubits.c172.cockpit', CAMERAS = ['chase', 'side', 'tower'];
  const read = (/** @type {string} */ key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (/** @type {string} */ key, /** @type {string} */ v) => { try { localStorage.setItem(key, v); } catch { /* storage unavailable: it lasts for this visit */ } };
  const media = (/** @type {string} */ q) => window.matchMedia(q).matches;
  const isDesktop = () => !media('(max-width: 980px)');
  const scrollTo = (/** @type {string} */ q, /** @type {ScrollLogicalPosition} */ block = 'nearest') => tick().then(() => document.querySelector(q)?.scrollIntoView({ block, behavior: media('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth' }));

  let collapsed = $state((read(COLLAPSED_KEY) ?? (media('(min-width: 1100px)') ? '1' : '0')) === '1');
  function setCollapsed(/** @type {boolean} */ v) { collapsed = v; write(COLLAPSED_KEY, v ? '1' : '0'); }

  // 3D window: mounted on first open, then only hidden (it keeps the WebGL context).
  let view3d = $state(readView3d());
  let view3dMounted = $state(false);
  view3dMounted = view3d.open;
  function readView3d() {
    try { const v = JSON.parse(read(VIEW3D_KEY) || '{}'); return { open: v?.open === true, camera: CAMERAS.includes(v?.camera) ? v.camera : 'chase' }; } catch { return { open: false, camera: 'chase' }; }
  }
  const saveView3d = () => write(VIEW3D_KEY, JSON.stringify(view3d));
  function toggle3d() {
    view3d.open = !view3d.open; saveView3d();
    if (!view3d.open) return;
    view3dMounted = true;
    if (media('(min-width: 1100px)')) setCollapsed(true);
    scrollTo('.ext3d');
  }
  function setCamera3d(/** @type {string} */ id) { view3d.camera = id; saveView3d(); }
  /** × inside the window: close and give the focus back to the header button. */
  function close3d() { toggle3d(); tick().then(() => /** @type {HTMLElement|null} */ (document.querySelector('[data-3d]'))?.focus()); }

  // 3D cockpit: a full window over the page, which waits underneath with its panel unmounted.
  // A link can open it (?cockpit=1) and choose the situation (?scenario=runway).
  const asked = new URLSearchParams(location.search);
  let cockpit = $state({ open: (asked.get('cockpit') ?? read(COCKPIT_KEY)) === '1', view: VIEW_IDS[0], failed: false });
  let scrolled = 0, backToCockpit = false;
  function openCockpit() { if (cockpit.open) return; scrolled = window.scrollY; explain = false; part = null; sheetOpen = false; backToCockpit = false; Object.assign(cockpit, { open: true, view: VIEW_IDS[0], failed: false }); write(COCKPIT_KEY, '1'); }
  function closeCockpit() {
    if (!cockpit.open) return;
    cockpit.open = false; write(COCKPIT_KEY, '0');
    tick().then(() => { window.scrollTo(0, scrolled); /** @type {HTMLElement|null} */ (document.querySelector('[data-cockpit]'))?.focus({ preventScroll: true }); });
  }
  /** Choosing another lesson or manoeuvre happens on the page; starting it returns to the cockpit. */
  function leaveToPanel(/** @type {typeof tab} */ which) { const inside = cockpit.open; closeCockpit(); openPanel(which); backToCockpit = inside; }

  let toastMsg = $state(''), toastShow = $state(false), toastTimer = 0;
  function toast(/** @type {string} */ msg) { toastMsg = msg; toastShow = true; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => (toastShow = false), 1800); }

  function openPanel(/** @type {typeof tab} */ which) { tab = which; sheetOpen = true; setCollapsed(false); }
  function expandPanel(/** @type {typeof tab} */ which) { openPanel(which); tick().then(() => document.getElementById({ guide: 'tabGuide', lessons: 'tabLessons', man: 'tabMan' }[which])?.focus()); }
  function collapsePanel() { setCollapsed(true); tick().then(() => /** @type {HTMLElement|null} */ (document.querySelector('.rail [data-tab]'))?.focus()); }
  function toggleExplain() { explain = !explain; if (!explain) part = null; toast(explain ? t.explainOn : t.explainOff); }

  // Time stands still behind the glossary and the sheet of a phone.
  let stopped = false;
  $effect(() => {
    const covered = glossaryOpen || (sheetOpen && !isDesktop());
    if (covered && !flight.paused && !stopped) { stopped = true; pause(true); }
    else if (!covered && stopped) { stopped = false; pause(false); }
  });
  $effect(() => { void flight.paused; void flight.crashed; followSound(); });
  // The page does not scroll with the arrows while they fly the aeroplane.
  $effect(() => { input.exclusive = !flight.paused && !flight.crashed; });

  // ---- lessons
  let done = $state(loadProgress());
  let level = $state(/** @type {number|null} */ (null));
  let taskId = $state(/** @type {string|null} */ (null));
  let status = $state(/** @type {'free'|'active'|'done'|'levelDone'} */ ('free'));
  let hintOpen = $state(false), whyOpen = $state(false), held = $state(0), wrong = $state(false), spoiled = $state(false);
  let picked = $state(/** @type {number[]} */ ([]));
  const task = $derived(taskId ? LESSONS.find((e) => e.id === taskId) ?? null : null);
  const levelTasks = $derived(level == null ? [] : tasksOf(level));
  const index = $derived(task ? levelTasks.findIndex((e) => e.id === task.id) : 0);
  let ctx = newCtx();
  const runner = createRunner();

  function startTask(/** @type {import('./content/lessons.js').Lesson} */ lesson) {
    stopped = false;
    if (mv.id) endManeuver();
    taskId = lesson.id; status = 'active';
    hintOpen = whyOpen = wrong = spoiled = false; held = 0; picked = []; part = null;
    ctx = newCtx(); runner.reset();
    if (lesson.explain) { closeCockpit(); explain = true; } // the parts are explained on the flat panel
    else if (!lesson.quiz) explain = false;
    setUp((s) => { setupLesson(s, lesson); });
  }
  function startLevel(/** @type {number} */ l) {
    level = l;
    const next = tasksOf(l).find((e) => !done[e.id]);
    if (!next) return;
    startTask(next);
    sheetOpen = false;
    if (backToCockpit && !next.explain) { openCockpit(); return; }
    // The flying levels need the whole panel and the controls in view; the first one leans on the guide.
    if (l >= 1 && isDesktop()) setCollapsed(true);
    scrollTo('.taskbar', 'start');
  }
  function restartLevel(/** @type {number} */ l) {
    const rest = { ...done };
    for (const e of tasksOf(l)) delete rest[e.id];
    done = rest; saveProgress(done); startLevel(l);
  }
  function leaveLesson() { level = null; taskId = null; status = 'free'; restoreRudder(); }
  function resetProgress() { done = {}; saveProgress(done); leaveLesson(); }
  function complete() {
    if (!task || status !== 'active') return;
    done = { ...done, [task.id]: true }; saveProgress(done);
    status = 'done'; toast(`✓ ${t.taskDone}`);
  }
  function next() {
    const rest = levelTasks.slice(index + 1).find((e) => !done[e.id]) ?? levelTasks.find((e) => !done[e.id]);
    if (rest) startTask(rest);
    else { status = 'levelDone'; taskId = null; restoreRudder(); }
  }
  function skip() {
    const other = levelTasks.slice(index + 1).find((e) => !done[e.id]) ?? levelTasks.find((e) => !done[e.id] && e.id !== task?.id);
    if (other) startTask(other);
  }
  function answer(/** @type {number} */ i) {
    if (!task?.quiz || status !== 'active') return;
    if (i === task.quiz.answer) complete(); else { picked = [...picked, i]; wrong = true; }
  }
  function evaluate(/** @type {any} */ s, /** @type {number} */ dt) {
    if (!task || status !== 'active' || !task.check) return;
    const r = runner.tick(task, s, dt, ctx), h = Math.round(r.held * 10) / 10;
    if (h !== held) held = h;
    if (!spoiled && task.lost?.when(s, ctx)) spoiled = true;
    if (r.done) complete();
  }

  // ---- manoeuvres
  function flyManeuver(/** @type {string} */ id, /** @type {'demo'|'fly'} */ mode) {
    stopped = false; leaveLesson();
    explain = false; part = null;
    startManeuver(id, mode);
    sheetOpen = false;
    if (cockpit.open) return;
    if (backToCockpit) { openCockpit(); return; }
    if (isDesktop()) setCollapsed(true);
    scrollTo('.manbar', 'start');
  }

  // ---- situation picker, reset and "try again"
  function chooseScenario(/** @type {string} */ id) { if (mv.id) endManeuver(); leaveLesson(); loadScenario(id); }
  /** The wind is chosen for free flight: it starts the situation again. */
  function chooseWind(/** @type {string} */ id) { settings.wind = id; saveSettings(); chooseScenario(flight.scenario); }
  /** So is the airport. */
  function chooseAirport(/** @type {string} */ id) { settings.airport = knownAirport(id); saveSettings(); chooseScenario(flight.scenario); }
  const place = $derived(flight.airport === 'SQ01' ? '' : AIRPORT_LIST.find((a) => a.id === flight.airport)?.name[lang] ?? '');
  const pedals = $derived(!!(mv.id ? maneuverById(mv.id)?.pedals : task?.pedals));
  function again() {
    if (mv.id) startManeuver(mv.id, mv.mode);
    else if (task && status === 'active') startTask(task);
    else loadScenario(flight.scenario);
  }

  function onpart(/** @type {string} */ id) {
    if (!PARTS[id]) return;
    part = id; ctx.lastPart = id;
    if (isDesktop()) { tab = 'guide'; if (collapsed) setCollapsed(false); }
    evaluate(flight, 0);
  }

  const highlight = $derived(mv.scanPart ? mv.scanPart : explain && part ? part : hintOpen && status === 'active' && task?.part ? task.part : null);
  const landed = $derived(flight.touchdown && flight.onGround && !flight.crashed && t.landed[flight.touchdown.kind] && flight.t - flight.touchdown.t < 9 ? flight.touchdown : null);
  const alarm = $derived(flight.crashed ? '' : flight.stallWarn && !flight.onGround ? t.warnStall : flight.overspeed ? t.warnOver : flight.flapOverspeed ? t.warnFlap : '');

  const feedbackKey = import.meta.env.VITE_WEB3FORMS_FEEDBACK_KEY;
  onMount(() => {
    start(input);
    const first = asked.get('scenario');
    if (asked.has('airport')) settings.airport = knownAirport(asked.get('airport')); // for this visit only
    if (first || settings.airport !== flight.airport) loadScenario(first ?? flight.scenario);
    const offTick = onTick(evaluate);
    const offPress = onPress((ids) => {
      if (ids.includes('viewCycle') && cockpit.open) cockpit.view = VIEW_IDS[(VIEW_IDS.indexOf(cockpit.view) + 1) % VIEW_IDS.length];
      else if (ids.includes('viewCycle') && view3d.open) setCamera3d(CAMERAS[(CAMERAS.indexOf(view3d.camera) + 1) % CAMERAS.length]);
      if (ids.includes('reset')) again();
      if (ids.includes('mute')) toggleSound();
    });
    const onKey = (/** @type {KeyboardEvent} */ e) => { if (e.key !== 'Escape' || glossaryOpen) return; if (cockpit.open) closeCockpit(); else if (sheetOpen) sheetOpen = false; };
    document.addEventListener('keydown', onKey);
    if (new URLSearchParams(location.search).has('debug')) /** @type {any} */ (window).__c172 = debugState, /** @type {any} */ (window).__c172sound = debugSound;
    if (feedbackKey) tick().then(() => import('../shared/feedback/feedback-panel.js')).then((m) => m.mountFeedback({ key: feedbackKey })).catch(() => {});
    return () => { offTick(); offPress(); document.removeEventListener('keydown', onKey); clearTimeout(toastTimer); };
  });
  onDestroy(() => { stop(); stopSound(); input.destroy(); });
</script>

<!-- With the sound on from an earlier visit, the first click or key wakes it: browsers allow it only then. -->
<svelte:window onclick={wakeSound} onkeydown={wakeSound} />
<svelte:document onvisibilitychange={followSound} />

<Glossary {lang} bind:open={glossaryOpen} />

{#snippet strip()}
  {#if mv.id}
    <ManeuverBar {lang} onstart={flyManeuver} onclose={endManeuver} onlist={() => { endManeuver(); leaveToPanel('man'); }} />
  {:else if !cockpit.open || status !== 'free'}
    <TaskBar {lang} {status} {level} {index} count={levelTasks.length} {task} {hintOpen} {whyOpen} {held} need={task?.hold ?? 0} {picked} {wrong} {explain} {spoiled}
      {place} onhint={() => (hintOpen = !hintOpen)} onwhy={() => (whyOpen = !whyOpen)} onopen={() => leaveToPanel('lessons')} onnext={next} onskip={skip} onretry={again} onanswer={answer} />
  {/if}
{/snippet}
{#snippet over()}
  {#if flight.crashed}
    <div class="over" role="alert"><b>{t.crashed[flight.crashed]}</b><p>{t.crashedTip[flight.crashed]}</p><button type="button" class="btn primary" data-again onclick={again}>{t.again}</button></div>
  {:else if flight.paused && mv.status !== 'done'}
    <div class="over small"><b role="status">{control.padLost ? t.padLost : t.pause}</b><button type="button" class="btn primary" onclick={togglePause}>{t.resume}</button></div>
  {:else if landed}
    <div class="over small" role="status"><b>{t.landed[landed.kind]}</b><p>{t.landedAt(landed.vs, landed.along)}{#if Math.abs(landed.drift) > 5} · {t.rudderCrooked(Math.abs(landed.drift))}{/if}</p></div>
  {/if}
{/snippet}
{#snippet hands()}<Controls {lang} pointer={input.pointerState} {explain} {highlight} {onpart} {pedals} onwind={chooseWind} onairport={chooseAirport} onscenario={chooseScenario} onreset={again} />{/snippet}

{#if cockpit.open}
  <Cockpit3d {lang} view={cockpit.view} {alarm} onview={(id) => (cockpit.view = id)} onscenario={chooseScenario} onclose={closeCockpit} onreset={again} {place} onfail={() => { closeCockpit(); cockpit.failed = true; }} {strip} {over} controls={hands}>
    {#snippet figures()}{#if settings.readouts || media('(max-width: 980px)')}<Readouts s={displayed} {t} {lang} />{/if}{/snippet}
  </Cockpit3d>
{/if}

<header class="top" inert={cockpit.open}>
  <div class="brand">
    <span class="plate">{t.plate}</span>
    <div><h1>{t.title}</h1><p>{t.subtitle}</p></div>
  </div>
  <div class="top-actions">
    <button class="btn" type="button" aria-pressed={explain} title={t.explainTitle} onclick={toggleExplain}>{t.explain}</button>
    <button class="btn" type="button" data-cockpit title={t.cockpitOpenTitle} onclick={openCockpit}>{t.cockpit}</button>
    <button class="btn" type="button" data-3d aria-pressed={view3d.open} title={t.view3dTitle} onclick={toggle3d}>{t.view3d}</button>
    <button class="btn" type="button" data-sound aria-pressed={settings.sound} title={t.soundTitle} onclick={toggleSound}>{settings.sound ? t.soundOn : t.soundOff}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('guide')}>{t.guide}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('lessons')}>{t.lessons}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('man')}>{t.maneuvers}</button>
    <button class="btn" type="button" aria-haspopup="dialog" onclick={() => (glossaryOpen = true)}>{t.glossary}</button>
    {#if feedbackKey}<button class="btn" type="button" id="feedbackBtn" hidden>{t.feedback}</button>{/if}
    <a class="btn" href={t.g1000Href}>{t.g1000Link}</a>
    <a class="btn" href={t.e6bHref}>{t.e6bLink}</a>
    <a class="btn" href={t.langHref} lang={lang === 'es' ? 'en' : 'es'} aria-label={t.langLabel}>{t.langText}</a>
    <a class="btn ghost" href={t.backHref}>{t.back}</a>
  </div>
</header>

<main class="layout" class:collapsed inert={cockpit.open}>
  <section class="sim" aria-label={t.simLabel}>
    <div class="strip">
      {#if !cockpit.open}{@render strip()}{/if}
      {#if cockpit.failed}<p class="note wrong" role="alert">{t.cockpitFailed}</p>{/if}
    </div>

    <div class="cockpit">
      {#if !cockpit.open}
        <Panel6 s={displayed} {t} {lang} {explain} {highlight} {onpart} label={t.dialsLabel} bands={mv.id ? bands() : null} baroUnit={settings.baroUnit} {takeoffTrim}>{@render over()}</Panel6>
      {/if}
      {#if settings.readouts}<Readouts s={displayed} {t} {lang} />{/if}
    </div>
    <p class="sr-only" role="alert">{alarm}</p>

    <div class="sim-side">
      {#if view3dMounted}<World3d {lang} open={view3d.open && !cockpit.open} camera={view3d.camera} oncamera={setCamera3d} onclose={close3d} />{/if}
      {#if !cockpit.open}{@render hands()}{/if}
    </div>

    <div class="below">
      {#if flight.airport !== 'SQ01'}<CrNotice {lang} />{/if}
      {#if explain}<div class="mobile-explain"><ExplainCard {lang} {part} {explain} onclear={() => (part = null)} /></div>{/if}
      <p class="kbd-note portrait-only">{t.rotate}</p>
      <p class="kbd-note">{t.kbdNote}</p>
    </div>
  </section>

  <Panel {lang} bind:tab open={sheetOpen} {part} {explain} onclearpart={() => (part = null)} onclose={() => (sheetOpen = false)} oncollapse={collapsePanel}>
    {#snippet lessons()}<Lessons {lang} {done} activeLevel={level} {taskId} onstart={startLevel} onrestart={restartLevel} onreset={resetProgress} />{/snippet}
    {#snippet maneuvers()}<Maneuvers {lang} best={mv.best} activeId={mv.id} onstart={flyManeuver} />{/snippet}
  </Panel>
  {#if collapsed}<PanelRail {lang} onexpand={expandPanel} />{/if}
</main>

<footer class="foot" inert={cockpit.open}><p>{t.disclaimer}</p></footer>

<div class="toast" class:show={toastShow} role="status">{toastMsg}</div>
