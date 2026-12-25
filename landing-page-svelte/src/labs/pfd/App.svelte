<script>
  // PFD trainer page shell: header, PFD + FCU + controls on the left, Guía / Ejercicios panel on the right
  // (collapsible to a rail on desktop, bottom sheet ≤ 980px), explain mode, exercise runner, glossary, feedback
  // and head metadata.
  import { onMount, tick } from 'svelte';
  import { seo } from '../../seo.js';
  import { detectLang, UI } from './i18n.js';
  import Pfd from './components/pfd/Pfd.svelte';
  import Fcu from './components/Fcu.svelte';
  import Controls from './components/Controls.svelte';
  import Panel from './components/Panel.svelte';
  import PanelRail from './components/PanelRail.svelte';
  import Exterior3d from './components/Exterior3d.svelte';
  import ExplainCard from './components/ExplainCard.svelte';
  import Exercises from './components/Exercises.svelte';
  import TaskBar from './components/TaskBar.svelte';
  import Maneuvers from './components/Maneuvers.svelte';
  import ManeuverBar from './components/ManeuverBar.svelte';
  import { mv, startManeuver, endManeuver, bands } from './lib/maneuver.svelte.js';
  import Glossary from './components/Glossary.svelte';
  import { maybeIntro } from '../shared/intro/intro.js';
  import { PARTS } from './content/parts.js';
  import { EXERCISES, tasksOf, loadProgress, saveProgress, newCtx, createRunner } from './content/exercises.js';
  import { flight, start, stop, loadScenario, onTick, displayed } from './lib/flight.svelte.js';

  const lang = detectLang();
  const t = UI[lang];
  const meta = seo.pfd[lang];

  // ---- <head>: the static index.html is Spanish; localize-heads.mjs writes the English build, this keeps dev/runtime in sync.
  const setMeta = (selector, value) => document.querySelector(selector)?.setAttribute('content', value);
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

  // ---- UI state
  let explain = $state(false);
  let part = $state(/** @type {string|null} */ (null));
  let tab = $state(/** @type {'guide'|'ex'|'man'} */ ('guide'));
  let sheetOpen = $state(false);
  // Desktop only: Guía / Ejercicios panel folded into a rail so PFD and controls fit side by side.
  const COLLAPSED_KEY = 'qubits.pfd.panelCollapsed';
  let collapsed = $state(readCollapsed());
  // 3D exterior view: { open, camera } persisted; mounted on first open, then only hidden (keeps the WebGL context).
  const VIEW3D_KEY = 'qubits.pfd.view3d';
  let view3d = $state(readView3d());
  let view3dMounted = $state(view3d.open);
  function readView3d() {
    try {
      const v = JSON.parse(localStorage.getItem(VIEW3D_KEY) || '{}');
      return { open: v.open === true, camera: ['side', 'rear', 'q34'].includes(v.camera) ? v.camera : 'side' };
    } catch { return { open: false, camera: 'side' }; }
  }
  function saveView3d() {
    try { localStorage.setItem(VIEW3D_KEY, JSON.stringify(view3d)); } catch { /* storage unavailable */ }
  }
  // Opening must show the view: wide screens dock it beside the PFD (panel collapsed to its rail), the rest
  // scroll to it.
  function toggle3d() {
    view3d.open = !view3d.open;
    saveView3d();
    if (!view3d.open) return;
    view3dMounted = true;
    if (window.matchMedia('(min-width: 1100px)').matches) setCollapsed(true);
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tick().then(() => document.querySelector('.ext3d')?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' }));
  }
  function setCamera3d(id) { view3d.camera = id; saveView3d(); }
  /** × inside the window: close and give focus back to the header toggle (the window becomes hidden). */
  function close3d() { toggle3d(); tick().then(() => /** @type {HTMLElement|null} */ (document.querySelector('[data-3d]'))?.focus()); }
  let glossaryOpen = $state(false);
  let toastMsg = $state('');
  let toastShow = $state(false);
  let toastTimer;

  function toast(msg) {
    toastMsg = msg;
    toastShow = true;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastShow = false), 1800);
  }

  function readCollapsed() {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
  }

  function setCollapsed(value) {
    collapsed = value;
    try { localStorage.setItem(COLLAPSED_KEY, value ? '1' : '0'); } catch { /* storage unavailable: state lives for this load */ }
  }

  const isDesktop = () => window.matchMedia('(max-width: 980px)').matches === false;

  function openPanel(which) { tab = which; sheetOpen = true; setCollapsed(false); }

  /** Rail button: expand on a tab and move focus into the panel. */
  function expandPanel(which) {
    openPanel(which);
    tick().then(() => document.getElementById(which === 'ex' ? 'tabEx' : which === 'man' ? 'tabMan' : 'tabGuide')?.focus());
  }

  /** » button: fold the panel and keep focus on the rail. */
  function collapsePanel() {
    setCollapsed(true);
    tick().then(() => document.querySelector('.rail [data-tab]')?.focus());
  }

  function toggleExplain() {
    explain = !explain;
    if (!explain) part = null;
    toast(explain ? t.explainOn : t.explainOff);
  }

  // ---- exercises
  let done = $state(loadProgress());
  let level = $state(/** @type {number|null} */ (null));
  let taskId = $state(/** @type {string|null} */ (null));
  let status = $state(/** @type {'free'|'active'|'done'|'levelDone'} */ ('free'));
  let hintOpen = $state(false);
  let whyOpen = $state(false);
  let held = $state(0);
  let picked = $state(/** @type {number[]} */ ([]));
  let wrong = $state(false);

  const task = $derived(taskId ? EXERCISES.find((e) => e.id === taskId) ?? null : null);
  const levelTasks = $derived(level == null ? [] : tasksOf(level));
  const index = $derived(task ? levelTasks.findIndex((e) => e.id === task.id) : 0);

  let ctx = newCtx();
  const runner = createRunner();

  function startTask(ex) {
    if (mv.id) endManeuver();
    taskId = ex.id;
    status = 'active';
    hintOpen = false;
    whyOpen = false;
    held = 0;
    picked = [];
    wrong = false;
    ctx = newCtx();
    runner.reset();
    part = null;
    if (ex.explain) explain = true;
    loadScenario(ex.scenario);
  }

  function startLevel(l) {
    level = l;
    const next = tasksOf(l).find((e) => !done[e.id]);
    if (!next) return;
    startTask(next);
    sheetOpen = false;
    // Fly / Automation levels need the stick and FCU in view; Read (level 0) leans on the guide, so it stays open.
    if (l >= 1 && isDesktop()) setCollapsed(true);
  }

  function restartLevel(l) {
    const rest = { ...done };
    for (const e of tasksOf(l)) delete rest[e.id];
    done = rest;
    saveProgress(done);
    startLevel(l);
  }

  // ---- manoeuvres: hand-flown against tolerances, or flown by the instructor (lib/maneuver.svelte.js)
  /** @param {string} id @param {'demo'|'fly'} mode */
  function flyManeuver(id, mode) {
    level = null; taskId = null; status = 'free';
    if (explain) { explain = false; part = null; }
    startManeuver(id, mode);
    sheetOpen = false;
    if (isDesktop()) setCollapsed(true);
    tick().then(() => document.querySelector('.manbar')?.scrollIntoView({ block: 'nearest' }));
  }

  function resetProgress() {
    done = {};
    saveProgress(done);
    level = null;
    taskId = null;
    status = 'free';
  }

  function complete() {
    if (!task || status !== 'active') return;
    done = { ...done, [task.id]: true };
    saveProgress(done);
    status = 'done';
    toast(`✓ ${t.taskDone}`);
  }

  function next() {
    const rest = levelTasks.slice(index + 1).find((e) => !done[e.id]) ?? levelTasks.find((e) => !done[e.id]);
    if (rest) startTask(rest);
    else { status = 'levelDone'; taskId = null; }
  }

  function skip() {
    const after = levelTasks.slice(index + 1).find((e) => !done[e.id]);
    if (after) startTask(after);
    else {
      const before = levelTasks.find((e) => !done[e.id] && e.id !== task?.id);
      if (before) startTask(before);
    }
  }

  function answer(i) {
    if (!task?.quiz || status !== 'active') return;
    if (i === task.quiz.answer) complete();
    else { picked = [...picked, i]; wrong = true; }
  }

  function evaluate(dt) {
    if (!task || status !== 'active' || !task.check) return;
    const r = runner.tick(task, flight, dt, ctx);
    const h = Math.round(r.held * 10) / 10;
    if (h !== held) held = h;
    if (r.done) complete();
  }

  function onpart(id) {
    if (!PARTS[id]) return;
    part = id;
    ctx.lastPart = id;
    if (isDesktop()) { tab = 'guide'; if (collapsed) setCollapsed(false); }
    evaluate(0);
  }

  const highlight = $derived(mv.scanPart ? mv.scanPart : explain && part ? part : hintOpen && status === 'active' && task?.part ? task.part : null);

  // ---- feedback (shared with the MCDU trainer, same Web3Forms key; lazy chunk, only when a key is set)
  const feedbackKey = import.meta.env.VITE_WEB3FORMS_FEEDBACK_KEY;

  onMount(() => {
    start();
    const off = onTick((_s, dt) => {
      evaluate(dt);
    });
    const onKey = (e) => { if (e.key === 'Escape' && sheetOpen && !glossaryOpen) sheetOpen = false; };
    document.addEventListener('keydown', onKey);

    if (feedbackKey) {
      tick()
        .then(() => import('../shared/feedback/feedback-panel.js'))
        .then((m) => m.mountFeedback({ key: feedbackKey }))
        .catch(() => {});
    }
    return () => { off?.(); stop?.(); document.removeEventListener('keydown', onKey); clearTimeout(toastTimer); };
  });
</script>

<Glossary {lang} bind:open={glossaryOpen} />

<header class="top">
  <div class="brand">
    <span class="plate">{t.plate}</span>
    <div>
      <h1>{t.title}</h1>
      <p>{t.subtitle}</p>
    </div>
  </div>
  <div class="top-actions">
    <button class="btn" type="button" aria-pressed={explain} title={t.explainTitle} onclick={toggleExplain}>{t.explain}</button>
    <button class="btn" type="button" data-3d aria-pressed={view3d.open} title={t.view3dTitle} onclick={toggle3d}>{t.view3d}</button>
    <button class="btn" type="button" data-intro title={t.introTitle} onclick={() => maybeIntro({ target: 'pfd', lang, force: true })}>{t.intro}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('guide')}>{t.guide}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('ex')}>{t.exercises}</button>
    <button class="btn mobile-only" type="button" onclick={() => openPanel('man')}>{t.maneuvers}</button>
    <button class="btn" type="button" aria-haspopup="dialog" onclick={() => (glossaryOpen = true)}>{t.glossary}</button>
    {#if feedbackKey}<button class="btn" type="button" id="feedbackBtn" hidden>{t.feedback}</button>{/if}
    <a class="btn" href={t.mcduHref}>{t.mcduLink}</a>
    <a class="btn" href={t.ldgHref}>{t.ldgLink}</a>
    <a class="btn" href={t.langHref} lang={lang === 'es' ? 'en' : 'es'} aria-label={t.langLabel}>{t.langText}</a>
    <a class="btn ghost" href={t.backHref}>{t.back}</a>
  </div>
</header>

<main class="layout" class:collapsed>
  <section class="sim" aria-label={t.simLabel}>
    {#if mv.id}
      <ManeuverBar {lang} onstart={flyManeuver} onclose={endManeuver} onlist={() => openPanel('man')} />
    {:else}
    <TaskBar {lang} {status} {level} {index} count={levelTasks.length} {task} {hintOpen} {whyOpen} {held}
      need={task?.hold ?? 0} {picked} {wrong} {explain}
      onhint={() => (hintOpen = !hintOpen)} onwhy={() => (whyOpen = !whyOpen)}
      onopen={() => openPanel('ex')} onnext={next} onskip={skip} onanswer={answer} />
    {/if}

    <Pfd s={displayed} {explain} {highlight} {onpart} label={t.pfdLabel} bands={mv.id ? bands() : null} blank={mv.blind ? t.manBlindPfd : null} />
    <div class="sim-side">
      {#if view3dMounted}<Exterior3d {lang} open={view3d.open} camera={view3d.camera} oncamera={setCamera3d} onclose={close3d} />{/if}
      <Fcu {lang} />
      <Controls {lang} />
    </div>

    {#if explain}<div class="mobile-explain"><ExplainCard {lang} {part} {explain} onclear={() => (part = null)} /></div>{/if}
    <p class="kbd-note">{t.kbdNote}</p>
    <p class="kbd-note"><a class="mcdu-link" href={t.mcduHref}>{t.mcduFooter}</a></p>
    <p class="kbd-note"><a class="mcdu-link" href={t.ldgHref}>{t.ldgFooter}</a></p>
  </section>

  <Panel {lang} bind:tab open={sheetOpen} {part} {explain} onclearpart={() => (part = null)} onclose={() => (sheetOpen = false)}
    oncollapse={collapsePanel}>
    {#snippet exercises()}
      <Exercises {lang} {done} activeLevel={level} {taskId} onstart={startLevel} onrestart={restartLevel} onreset={resetProgress} />
    {/snippet}
    {#snippet maneuvers()}
      <Maneuvers {lang} best={mv.best} activeId={mv.id} onstart={flyManeuver} />
    {/snippet}
  </Panel>
  {#if collapsed}<PanelRail {lang} onexpand={expandPanel} />{/if}
</main>

<footer class="foot"><p>{t.disclaimer}</p></footer>

<div class="toast" class:show={toastShow} role="status">{toastMsg}</div>
