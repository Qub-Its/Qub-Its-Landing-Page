<script>
  // Landing simulator, Phase 0: a full-window cockpit view to prove that a person can flare and land this model.
  // Spanish only and not linked from the site; the page shell, the languages and the instruments come in later phases.
  import { onMount, untrack } from 'svelte';
  import { control, cost, debugState, displayed as s, flight, frameSample, keyDown, keyUp, loadScenario, onFrame, onTick, padStart, pause, releaseKeys, setPilot, setRate, start, stop } from './lib/flight.svelte.js';
  import { eyePose } from './lib/camera.js';
  import { createCockpit } from './lib/cockpit.svelte.js';
  import CockpitHud from './components/CockpitHud.svelte';
  import { createPerf } from './lib/perf.js';
  import { RUNWAY } from './lib/sim.js';
  import { runwayLayout } from '../shared/world/runway.js';

  const params = new URLSearchParams(location.search);
  const debug = params.has('debug'), autopilot = params.get('autopilot') === '1';
  const quality = { low: 1, med: 1.5, high: 2 }[params.get('quality') ?? ''] ?? 2;

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let stage = $state(/** @type {HTMLElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading'));
  let mode = $state(/** @type {'briefing'|'flying'|'paused'|'result'} */ ('briefing'));
  /** @type {{ n: number, device: string, sink: number|null, along: number|null, ok: boolean, outcome: string }[]} */
  let attempts = $state([]);
  let perfView = $state(/** @type {any} */ (null));

  const OUTCOME = { landed: 'Aterrizaje completo', goAround: 'Motor y al aire', crash: 'Toma demasiado dura: fin del vuelo', tailStrike: 'La cola ha tocado la pista', offRunway: 'Has tocado antes de la pista', overrun: 'Te has salido por el final de la pista' };
  const KIND = { smooth: 'suave', firm: 'firme', hard: 'dura', crash: 'excesiva' };
  const DEVICE = { keyboard: 'teclado', gamepad: 'mando', pilot: 'piloto automático' };
  const td = $derived(flight.touchdown);

  /** @type {Awaited<ReturnType<typeof import('./view3d/world3d.js').createWorldView>> | null} */
  let view = null;
  const perf = createPerf();
  const cockpit = createCockpit({ view: params.get('view') });
  const opts = {}, eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 };
  const shot = { mode: /** @type {'cockpit'} */ ('cockpit'), eye, fov: 60, state: s, pose: cockpit.pose };
  let pixelRatio = 1, frames = 0, aspect = 1;

  function fly() {
    if (status !== 'ready') return;
    cockpit.wakeSound();
    if (mode === 'briefing' || mode === 'result') { loadScenario(); cockpit.begin(flight.lever); perf.reset(); }
    mode = 'flying'; pause(false);
    /** @type {HTMLElement|null} */ (document.activeElement)?.blur();
  }
  function hold() { if (mode === 'flying') { mode = 'paused'; pause(true); } }
  function restart() { mode = 'briefing'; fly(); }

  function resize() {
    if (!stage) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, quality); aspect = w / h;
    view?.resize(w, h, pixelRatio);
  }

  function onframe() {
    if (padStart() && mode !== 'flying') fly();
    // The store pauses by itself when the page is hidden.
    if (mode === 'flying' && flight.paused) mode = 'paused';
    shot.fov = cockpit.update(s, mode === 'flying', aspect);
    if (view) {
      const sample = frameSample();
      eyePose(/** @type {any} */ (sample), cockpit.look, opts, eye);
      view.render(/** @type {any} */ (sample), shot);
    }
    if (mode === 'flying') {
      perf.add(cost.frame, performance.now() - cost.start, cost.sim);
      if (flight.outcome) finish();
    }
    if (debug && ++frames % 15 === 0) perfView = { ...perf.read(), ...view?.info(), pixelRatio };
  }

  function finish() {
    const t = flight.touchdown, landed = flight.outcome === 'landed';
    mode = 'result';
    attempts.push({ n: attempts.length + 1, device: autopilot ? 'pilot' : control.device, sink: t ? Math.round(t.vs) : null, along: t ? Math.round(t.along) : null, ok: landed && !!t && t.vs <= 360, outcome: flight.outcome ?? '' });
  }

  /** @param {KeyboardEvent} e */
  function onkeydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.shiftKey && e.code === 'KeyR') { restart(); e.preventDefault(); return; }
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (mode === 'flying') hold(); else if (mode === 'paused') fly(); return; }
    if (e.code === 'Enter' && mode !== 'flying' && !(e.target instanceof HTMLButtonElement)) { fly(); return; }
    if (mode === 'flying' && keyDown(e.code, e.shiftKey)) e.preventDefault();
  }

  onMount(() => {
    let gone = false;
    pause(true); setPilot(autopilot); setRate(params.get('rate') ?? 1);
    import('./view3d/world3d.js')
      .then((m) => m.createWorldView(/** @type {HTMLCanvasElement} */ (canvas), { runway: RUNWAY, layout: runwayLayout(RUNWAY), debugFail: params.get('debug3d') === 'nowebgl' }))
      .then((v) => { if (gone) { v.dispose(); return; } view = v; status = 'ready'; resize(); if (autopilot) fly(); })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
    const off = onFrame(onframe), offTick = onTick(cockpit.feed), ro = new ResizeObserver(resize);
    if (stage) ro.observe(stage);
    const lost = () => { hold(); view = null; status = 'error'; };
    canvas?.addEventListener('webglcontextlost', lost);
    window.addEventListener('gamepaddisconnected', hold);
    start();
    if (debug) /** @type {any} */ (window).__ldg = Object.assign(() => ({
      mode: untrack(() => mode), scenario: 'final15', state: debugState(), perf: { ...perf.read(), ...view?.info(), pixelRatio },
      input: { device: control.device, pad: control.pad }, attempts: $state.snapshot(attempts), cockpit: cockpit.debug(),
    }), { audio: cockpit.audio });
    return () => { gone = true; off(); offTick(); cockpit.dispose(); ro.disconnect(); canvas?.removeEventListener('webglcontextlost', lost); window.removeEventListener('gamepaddisconnected', hold); stop(); view?.dispose(); view = null; };
  });

  const int = (/** @type {number} */ v) => String(Math.round(v) || 0);
  const best = (/** @type {string} */ d) => attempts.filter((a) => a.device === d).slice(-5);
</script>

<svelte:window {onkeydown} onkeyup={(e) => keyUp(e.code)} onblur={() => { releaseKeys(); if (!autopilot) hold(); }} />

<main class="stage" bind:this={stage} data-mode={mode} data-status={status}>
  <canvas bind:this={canvas} hidden={status === 'nowebgl' || status === 'error'} aria-label="Vista desde la cabina" onpointerdown={cockpit.pointer.down} onpointermove={cockpit.pointer.move} onpointerup={cockpit.pointer.up} onpointercancel={cockpit.pointer.up}></canvas>

  {#if status === 'ready' && (mode === 'flying' || mode === 'paused')}
    <section class="readout" aria-label="Instrumentos">
      <div><span>Velocidad</span><b>{int(s.ias)}</b><i>kt</i></div>
      <div class="ra"><span>Altura</span><b>{int(s.radioAlt)}</b><i>ft</i></div>
      <div><span>Vertical</span><b>{int(Math.round(s.vs / 10) * 10)}</b><i>ft/min</i></div>
      <div class="thrust"><span>Empuje</span><b>{flight.athr.on ? 'AUTO' : flight.lever < 0.05 ? 'RALENTÍ' : int(flight.lever * 100)}</b><i>{flight.athr.on || flight.lever < 0.05 ? '' : '%'}</i></div>
    </section>
    <CockpitHud {cockpit} />
  {/if}

  {#if status !== 'ready'}
    <section class="card" role="status">
      {#if status === 'loading'}<p>Cargando la cabina…</p>
      {:else if status === 'nowebgl'}<h1>No se puede mostrar la vista 3D</h1><p>Este navegador no tiene WebGL disponible. Activa la aceleración por hardware o prueba con otro navegador.</p>
      {:else}<h1>La vista 3D se ha detenido</h1><p>Recarga la página para volver a intentarlo.</p><button type="button" class="go" onclick={() => location.reload()}>Recargar</button>{/if}
    </section>
  {:else if mode !== 'flying'}
    <section class="card">
      {#if mode === 'briefing'}
        <h1>Aterriza el A320</h1>
        <p>Estás a 1,5 millas náuticas de la pista, ya en la senda y con la velocidad controlada. En esta prueba solo cuenta el <strong>cabeceo</strong>: el avión se mantiene centrado y frena solo.</p>
        <ol>
          <li>No toques nada durante la bajada.</li>
          <li>Entre <strong>40 y 30 ft</strong> empieza a tirar con suavidad para frenar el descenso.</li>
          <li>A <strong>20 ft</strong> pon el empuje a ralentí.</li>
        </ol>
      {:else if mode === 'paused'}
        <h1>Pausa</h1>
      {:else}
        <h1>{OUTCOME[flight.outcome ?? 'landed']}</h1>
        {#if td}
          <dl class="result" data-kind={td.kind}>
            <div><dt>Régimen al tocar</dt><dd>{int(td.vs)} ft/min</dd><dd class="tag">{KIND[td.kind]}</dd></div>
            <div><dt>Cabeceo al tocar</dt><dd>{td.pitch.toFixed(1)}°</dd></div>
            <div><dt>Distancia desde el umbral</dt><dd>{int(td.along)} m</dd></div>
            <div><dt>Botes</dt><dd>{flight.bounces}</dd></div>
          </dl>
        {/if}
      {/if}
      <div class="keys">
        <p><b>Teclado</b> <kbd>↓</kbd> tirar · <kbd>↑</kbd> empujar · <kbd>Z</kbd> menos empuje · <kbd>A</kbd> más empuje · <kbd>P</kbd> pausa · <kbd>Mayús</kbd>+<kbd>R</kbd> repetir</p>
        <p><b>Mando</b> palanca izquierda atrás: tirar · LB / L1 menos empuje (dos toques: ralentí) · RB / R1 más empuje · A / ✕: empezar o repetir</p>
        <p><b>Cabina</b> <kbd>C</kbd> cambiar de vista · arrastra para mirar alrededor · <kbd>M</kbd> sonido</p>
        {#if !control.pad}<p class="hint">Si tienes un mando, pulsa cualquier botón para que el navegador lo detecte.</p>{:else}<p class="hint">Mando detectado.</p>{/if}
      </div>
      <button type="button" class="go" onclick={fly}>{mode === 'briefing' ? 'Volar' : mode === 'paused' ? 'Reanudar' : 'Repetir'}</button>
      {#if attempts.length && mode === 'result'}
        <table>
          <caption>Tus intentos</caption>
          <thead><tr><th>N.º</th><th>Control</th><th>Al tocar</th><th>Distancia</th><th>360 o menos</th></tr></thead>
          <tbody>
            {#each attempts.slice(-10).reverse() as a (a.n)}
              <tr><td>{a.n}</td><td>{DEVICE[a.device]}</td><td>{a.sink === null ? '—' : `${a.sink} ft/min`}</td><td>{a.along === null ? '—' : `${a.along} m`}</td><td>{a.ok ? 'Sí' : 'No'}</td></tr>
            {/each}
          </tbody>
        </table>
        {#each ['keyboard', 'gamepad'] as d}{#if best(d).length}<p class="hint">Últimos {best(d).length} con {DEVICE[d]}: {best(d).filter((a) => a.ok).length} a 360 ft/min o menos.</p>{/if}{/each}
      {/if}
      <p class="legal">Datos ficticios. Este simulador no sirve para instrucción de vuelo real y no está afiliado a Airbus ni a ningún fabricante. “A320” se usa solo como referencia nominativa. Los avisos de altura usan una voz sintética.</p>
    </section>
  {/if}

  {#if debug && perfView}
    <pre class="perf">{perfView.fps.toFixed(1)} fps de media · {perfView.seconds.toFixed(0)} s
fotograma p50 {perfView.frameP50} · p95 {perfView.frameP95} · máx {perfView.frameMax.toFixed(0)} ms
código p95 {perfView.scriptP95} ms · simulación {perfView.simMs.toFixed(3)} ms
{perfView.calls} llamadas · {perfView.triangles} triángulos · escala {pixelRatio}</pre>
  {/if}
</main>
