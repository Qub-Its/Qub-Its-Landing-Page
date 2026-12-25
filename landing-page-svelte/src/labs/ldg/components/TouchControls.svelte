<script>
  // On-screen controls for phones and tablets: stick, thrust lever, pedals and buttons. They write the shared input layer's
  // pointer state, so the aircraft obeys them as it obeys a key. On the ground, braking takes the place of the configuration.
  import { onDestroy } from 'svelte';
  import { displayed, flight } from '../lib/flight.svelte.js';
  import { session } from '../lib/session.svelte.js';
  let { t, state: p, onpause } = $props();
  const k = $derived(t.touchKeys);

  let x = $state(0), y = $state(0), yaw = $state(0), grab = { id: -1, from: 0, lever: 0, height: 1 };
  let thumb = -1, foot = -1; // one finger per control: a second one on it is ignored
  const unit = (/** @type {number} */ v) => Math.min(1, Math.max(-1, v));
  const write = (/** @type {number} */ nx, /** @type {number} */ ny) => { x = nx; y = ny; p.stickX = nx; p.stickY = ny; };
  const press = (/** @type {number} */ v) => { yaw = v; p.rudder = v; };

  /** @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function stick(e) {
    if (e.type === 'pointerdown' && thumb === -1) e.currentTarget.setPointerCapture(thumb = e.pointerId);
    if (e.pointerId !== thumb) return;
    const r = e.currentTarget.getBoundingClientRect();
    write(unit(((e.clientX - r.left) / r.width) * 2 - 1), unit(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  /** @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function pedals(e) {
    if (e.type === 'pointerdown' && foot === -1) e.currentTarget.setPointerCapture(foot = e.pointerId);
    if (e.pointerId !== foot) return;
    const r = e.currentTarget.getBoundingClientRect();
    press(unit(((e.clientX - r.left) / r.width) * 2.4 - 1.2)); // full travel a little before the edge
  }
  /** The lever moves with the finger from where it is, so touching it never makes it jump. @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function lever(e) {
    if (e.type === 'pointerdown' && grab.id === -1) { e.currentTarget.setPointerCapture(e.pointerId); p.leverUp = false; grab = { id: e.pointerId, from: e.clientY, lever: flight.lever, height: e.currentTarget.clientHeight }; }
    if (e.pointerId !== grab.id) return;
    p.lever = Math.min(1, Math.max(0, grab.lever + (grab.from - e.clientY) / grab.height));
  }
  const drop = (/** @type {PointerEvent} */ e) => { if (e.pointerId === grab.id) { grab.id = -1; p.leverUp = true; } };
  const centre = (/** @type {PointerEvent} */ e) => { if (e.pointerId === thumb) { thumb = -1; write(0, 0); } };
  const lift = (/** @type {PointerEvent} */ e) => { if (e.pointerId === foot) { foot = -1; press(0); } };

  // The browser gives no click to a second finger, so the buttons act when touched. A click without a pointer comes from a
  // keyboard or a screen reader.
  const tap = (/** @type {string} */ id) => ({ onpointerdown: () => p.taps.add(id), onclick: (/** @type {MouseEvent} */ e) => { if (e.detail === 0) p.taps.add(id); } });
  const hold = (/** @type {string} */ id) => {
    const up = () => p.buttons.delete(id);
    return { onpointerdown: (/** @type {any} */ e) => { e.currentTarget.setPointerCapture(e.pointerId); p.buttons.add(id); }, onpointerup: up, onpointercancel: up, onlostpointercapture: up };
  };

  const rolling = $derived(!!flight.touchdown && displayed.radioAlt < 30);
  /** The control that the instructor is asking for. */
  const wanted = $derived(session.demo ? undefined : session.coach?.cue?.use);
  onDestroy(() => { write(0, 0); press(0); p.lever = null; p.leverUp = false; p.buttons.clear(); p.taps.clear(); });
</script>

{#snippet key(id, name, value, on)}
  <button type="button" class:on class:wanted={wanted && k.wanted[wanted] === id} {...tap(id)}><span>{name}</span><b>{value}</b></button>
{/snippet}

<div class="touch">
  <div class="pad" class:wanted={wanted && k.wanted[wanted] === 'pad'} role="application" aria-label={t.touchStick} onpointerdown={stick} onpointermove={stick} onpointerup={centre} onpointercancel={centre}>
    <i style:left="{50 + x * 38}%" style:top="{50 + y * 38}%"></i>
  </div>
  <button type="button" class="hold" aria-label={t.pauseLabel} onclick={onpause}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg></button>
  <div class="lever" class:wanted={wanted && k.wanted[wanted] === 'lever'} role="application" aria-label={t.touchLever} onpointerdown={lever} onpointermove={lever} onpointerup={drop} onpointercancel={drop}>
    <i style:bottom="{flight.lever * 82}%"></i>
  </div>
  {#if !flight.assist.rudder}
    <div class="pedals" class:wanted={wanted && k.wanted[wanted] === 'pedals'} role="application" aria-label={k.pedals} onpointerdown={pedals} onpointermove={pedals} onpointerup={lift} onpointercancel={lift}>
      <b aria-hidden="true">{k.pedals}</b><span aria-hidden="true">◀</span><span aria-hidden="true">▶</span><i style:left="{50 + yaw * 40}%"></i>
    </div>
  {/if}
  <div class="systems" role="group" aria-label={k.label}>
    {#if rolling}
      {@render key('toga', 'TOGA', k.toga, false)}
      {@render key('autobrakeCycle', k.autobrake, k.modes[flight.autobrake], flight.autobrakeOn)}
      <button type="button" class="big" class:on={flight.brake.l > 0.1} {...hold('brake')}><span>{k.brake}</span><b>{k.keep}</b></button>
      <button type="button" class="big" class:on={flight.reverseSel} class:wanted={wanted === 'reverse'} {...hold('reverse')}><span>{k.reverse}</span><b>{flight.lever < 0.05 ? k.keep : k.needIdle}</b></button>
    {:else}
      {@render key('athrToggle', k.athr, flight.athr.on ? k.on : k.off, flight.athr.on)}
      {@render key('autobrakeCycle', k.autobrake, k.modes[flight.autobrake], flight.autobrake !== 'OFF')}
      {@render key('spoilersArm', k.spoilers, flight.spoilersArmed ? k.armed : k.off, flight.spoilersArmed)}
      {@render key('gearToggle', k.gear, flight.gearSel ? k.down : k.up, flight.gearSel)}
      <div class="flaps" role="group" aria-label="{k.flaps}: {k.notches[flight.flapSel]}">
        <button type="button" aria-label={k.lessFlaps} disabled={flight.flapSel === 0} class:wanted={wanted === 'flapsUp'} {...tap('flapsUp')}>−</button>
        <p><span>{k.flaps}</span><b>{k.notches[flight.flapSel]}</b></p>
        <button type="button" aria-label={k.moreFlaps} disabled={flight.flapSel === 4} {...tap('flapsDown')}>+</button>
      </div>
      {@render key('toga', 'TOGA', k.toga, false)}
    {/if}
  </div>
</div>
