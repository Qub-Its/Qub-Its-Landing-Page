// "Mapa 3D" tab of the MCDU trainer. Small and three-free: it lazy-loads fpln3d/map.js the first time the tab is
// selected, feeds it every mcdu:plan snapshot (plus the one published before it loaded, window.__mcduPlan) and
// renders only while the tab is selected, the stage is on screen and the page is visible. Also owns the controls and
// gestures (drag, wheel, pinch, keys).
export function initPlanTab() {
  const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const root = $('map3d');
  if (!root) return;
  const stage = $('map3dStage'), canvas = /** @type {HTMLCanvasElement} */ ($('map3dCanvas')), labels = $('map3dLabels');
  const fly = /** @type {HTMLButtonElement} */ ($('map3dFly')), pause = /** @type {HTMLButtonElement} */ ($('map3dPause'));
  const followBtn = /** @type {HTMLButtonElement} */ ($('map3dFollow')), resetBtn = /** @type {HTMLButtonElement} */ ($('map3dResetView'));
  const slider = /** @type {HTMLInputElement} */ ($('map3dProgress'));
  let follow = false;
  const debug = new URLSearchParams(location.search).get('debug3d');
  /** @type {any} */ let map = null;
  let loading = false, selected = false, onScreen = false;
  /** @type {any} */ let plan = /** @type {any} */ (window).__mcduPlan || null;

  const setStatus = (s) => {
    root.dataset.status = s;
    $('map3dLoading').hidden = s !== 'loading';
    $('map3dNoWebgl').hidden = s !== 'nowebgl';
    $('map3dError').hidden = s !== 'error';
    canvas.hidden = s === 'nowebgl' || s === 'error';
    showPlan();
  };
  const sync = () => { if (!map) return; if (selected && onScreen && !document.hidden) map.start(); else map.stop(); };
  function showPlan() {
    const n = (plan?.items || []).filter((x) => x.t === 'wpt').length, ready = root.dataset.status === 'ready';
    $('map3dEmpty').hidden = !ready || n >= 2;
    $('map3dNoCrz').hidden = !(n >= 2 && !plan?.crz);
    const flyable = ready && n >= 2;
    fly.disabled = pause.disabled = followBtn.disabled = resetBtn.disabled = slider.disabled = !flyable;
    // Gestures (and touch-action: none) only while there is a route to look around.
    root.dataset.interactive = String(flyable);
    if (!flyable) showFlight({ t: 0, flying: false });
    if (map && plan) map.setPlan(plan);
  }
  // Called on every camera move: reuse the spans instead of rebuilding them.
  function renderLabels(list) {
    while (labels.childElementCount > list.length) labels.lastElementChild?.remove();
    list.forEach((l, i) => {
      const s = /** @type {HTMLElement} */ (labels.children[i] || labels.appendChild(document.createElement('span')));
      const cls = `map3d-label ${l.kind || ''}`;
      if (s.className !== cls) s.className = cls;
      if (s.textContent !== l.text) s.textContent = l.text;
      s.style.transform = `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px)`;
    });
  }
  function showFlight({ t, flying }) {
    const pct = Math.round(t * 1000) / 10;
    slider.value = String(pct);
    slider.setAttribute('aria-valuetext', `${Math.round(pct)} %`);
    fly.setAttribute('aria-pressed', String(flying));
    pause.setAttribute('aria-pressed', String(!flying && t > 0 && t < 1));
  }
  // Drag orbits, wheel and pinch zoom, arrows and +/− when the stage has focus.
  function bindGestures() {
    const active = () => map && root.dataset.interactive === 'true';
    /** @type {Map<number, {x: number, y: number}>} */
    const pointers = new Map();
    const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    canvas.addEventListener('pointerdown', (e) => {
      if (!active() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      stage.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev || !active()) return;
      const before = pointers.size === 2 ? spread() : 0;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) map.orbitBy(e.clientX - prev.x, e.clientY - prev.y);
      else if (pointers.size === 2) { const now = spread(); if (before > 0 && now > 0) map.zoomBy(before / now); }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (e) => pointers.delete(/** @type {PointerEvent} */ (e).pointerId));
    }
    canvas.addEventListener('wheel', (e) => {
      if (!active()) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      map.zoomBy(Math.exp(Math.max(-200, Math.min(200, px)) * 0.0015));
    }, { passive: false });
    stage.addEventListener('keydown', (e) => {
      if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
      const step = 24; // px of equivalent drag
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) map.orbitBy(...moves[e.key]);
      else if (e.key === '+' || e.key === '=') map.zoomBy(1 / 1.15);
      else if (e.key === '-' || e.key === '_') map.zoomBy(1.15);
      else return;
      // These keys also drive the MCDU (document listener in trainer.js): not while the map has focus.
      e.preventDefault();
      e.stopPropagation();
    });
  }
  function load() {
    loading = true;
    setStatus('loading');
    import('./map.js')
      .then((m) => m.createPlanMap(canvas, { onLabels: renderLabels, onFlight: showFlight, debugFail: debug === 'nowebgl' }))
      .then((m) => {
        map = m;
        m.setFollow(follow);
        const r = stage.getBoundingClientRect();
        m.resize(r.width, r.height);
        setStatus('ready');
        sync();
      })
      .catch((e) => setStatus(e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'));
  }

  // A lost context (GPU reset, phone under memory pressure) would leave a frozen picture: show the error message.
  canvas.addEventListener('webglcontextlost', () => { if (!map) return; const m = map; map = null; m.dispose(); setStatus('error'); });

  document.addEventListener('mcdu:tab', (e) => {
    selected = /** @type {CustomEvent} */ (e).detail === 'map';
    if (selected && !map && !loading) load();
    sync();
  });
  document.addEventListener('mcdu:plan', (e) => { plan = /** @type {CustomEvent} */ (e).detail; showPlan(); });
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(([e]) => map?.resize(e.contentRect.width, e.contentRect.height)).observe(stage);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(stage);
  fly.onclick = () => map?.fly();
  pause.onclick = () => map?.pause();
  followBtn.onclick = () => { follow = !follow; followBtn.setAttribute('aria-pressed', String(follow)); map?.setFollow(follow); };
  resetBtn.onclick = () => map?.resetView();
  slider.oninput = () => map?.seek(Number(slider.value) / 100);
  bindGestures();
  $('map3dReload').onclick = () => location.reload();
  if (debug !== null) /** @type {any} */ (window).__mcduMap = () => (map ? { frames: map.frames, ...map.debug } : null);
}
