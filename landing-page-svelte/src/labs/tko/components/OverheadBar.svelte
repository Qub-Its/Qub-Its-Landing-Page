<script>
  // Card beside the overhead panel: what the chosen item is, its positions and its guard. Every control can be worked from here with the keyboard.
  import { MODULES } from '../../shared/overhead737/panel.js';
  import { TEXT } from '../content/overhead.js';
  /** @type {{ panel: Awaited<ReturnType<typeof import('../lib/overhead.svelte.js').createPanel>>, parts: Record<string, [string, string]>, cockpit: ReturnType<typeof import('../lib/cockpit.svelte.js').createCockpit>, ui: any, lang: 'es'|'en', onhelp: () => void, onclose: () => void, onsize: (width: number, height: number) => void }} */
  let { panel, parts, cockpit, ui: words, lang, onhelp, onclose, onsize } = $props();
  const t = $derived(TEXT[lang]), ui = $derived(panel.ui), item = $derived(ui.item ? panel.items[ui.item] : null), part = $derived(item ? parts[item.text] : null), place = $derived(item ? MODULES.find((m) => m.id === item.module) : null);
  const label = $derived(item ? item.label.replace('\n', ' ') : ''), locked = $derived(!!item?.guard && !ui.open);
  const positions = $derived((item?.positions ?? []).filter((p) => p !== '·')), sprung = $derived(!!item && ((item.kind === 'button' && !item.latch) || !!item.rest));
  let width = $state(0), height = $state(0);
  $effect(() => { onsize(width, height); });
</script>

<section class="overhead" aria-label={t.title} bind:offsetWidth={width} bind:offsetHeight={height}>
  <div class="head">
    <button type="button" aria-label={t.prev} onclick={() => panel.step(-1)}>‹</button>
    <p aria-live="polite">{#if item}<small>{place?.title} · {t.kinds[item.kind]}</small><b>{label || part?.[0]}</b>{:else}<b>{t.title}</b>{/if}</p>
    <button type="button" aria-label={t.next} onclick={() => panel.step(1)}>›</button>
  </div>
  <div class="body">
    {#if item && part}
      <h2>{part[0]}</h2>
      {#if item.kind === 'light'}
        <p class="state"><i class={ui.lamp === 'off' ? 'off' : item.color}></i>{t.lamp[ui.lamp]} · {t.colors[item.color ?? 'amber']}</p>
        {#if ui.shown || ui.lamp === 'off'}<div class="row"><button type="button" onclick={() => panel.show(!ui.shown)}>{ui.shown ? t.hide : t.show}</button></div>{/if}
      {:else if item.kind === 'dial'}
        <div class="row"><button type="button" onclick={() => panel.turn(item.id, -1)}>− <span class="sr">{t.less}</span></button><output>{ui.at}</output><button type="button" onclick={() => panel.turn(item.id, 1)}>+ <span class="sr">{t.more}</span></button></div>
      {:else if item.kind === 'button' && !item.latch}
        <div class="row"><button type="button" aria-pressed={ui.at === 'in'} onclick={() => panel.set(item.id, 'in')}>{t.press}</button></div>
      {:else if positions.length}
        <div class="row" role="group" aria-label={t.positions}>{#each positions as p (p)}<button type="button" aria-pressed={ui.at === p} disabled={locked} onclick={() => panel.set(item.id, p)}>{p}</button>{/each}</div>
      {/if}
      {#if item.guard}<div class="row"><button type="button" class="guard" onclick={() => panel.cover(item.id, !ui.open)}>{ui.open ? t.guard.close : t.guard.open}</button></div>{/if}
      {#if sprung && item.kind !== 'button'}<p class="note">{t.sprung}</p>{/if}
      <details bind:open={ui.reading}><summary>{t.explain}</summary><p>{part[1]}</p>{#if item.source === 'M'}<p class="doubt">{t.doubt}</p>{/if}</details>
    {:else}
      <p>{t.none}</p><p class="note">{t.how}</p><p class="note">{t.frozen}</p><p class="note">{t.study}</p>
    {/if}
    <div class="row extras"><button type="button" onclick={panel.reset}>{t.takeoff}</button><button type="button" onclick={cockpit.toggleSound}>{!cockpit.ui.sound ? words.soundOff : cockpit.ui.blocked ? words.soundWake : words.soundOn}</button><button type="button" aria-label={words.help.open} onclick={onhelp}>?</button></div>
  </div>
  <div class="foot"><button type="button" class="main" onclick={onclose}>{t.back}</button><button type="button" onclick={() => { panel.select(null); panel.whole(); }}>{t.whole}</button></div>
</section>
<p class="caption" aria-live="polite">{cockpit.ui.caption}</p>

<style>
  .overhead { position: absolute; z-index: 1; left: max(12px, env(safe-area-inset-left)); top: max(12px, env(safe-area-inset-top)); width: clamp(236px, 26vw, 330px); max-height: calc(100dvh - 24px); display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 12px; background: #0e1418f2; font-size: 15px; line-height: 1.45; }
  .head { display: flex; align-items: center; gap: 6px; padding: 8px; border-bottom: 1px solid var(--line); }
  .head p { flex: 1; min-width: 0; margin: 0; text-align: center; line-height: 1.25; }
  .head small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
  .head button { width: 44px; min-height: 44px; font-size: 24px; line-height: 1; }
  .body { overflow-y: auto; padding: 10px 14px; min-height: 0; }
  h2 { margin: 0 0 8px; font-size: 17px; line-height: 1.25; }
  .body p { margin: 0 0 8px; }
  .note { color: var(--muted); font-size: 14px; }
  .doubt { color: var(--amber); font-size: 14px; }
  .row, .foot { display: flex; flex-wrap: wrap; gap: 6px; }
  .row { margin: 0 0 8px; }
  button { min-height: 44px; padding: 6px 12px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; cursor: pointer; }
  button:hover { background: #ffffff26; } button:disabled { opacity: .45; cursor: default; }
  button[aria-pressed='true'] { background: var(--cyan); color: #06222a; font-weight: 600; opacity: 1; }
  .guard { border-color: var(--amber); }
  output { min-width: 84px; align-self: center; text-align: center; font: 600 20px 'B612 Mono', monospace; }
  .state i { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; background: #2a3034; border: 1px solid #ffffff59; }
  .state .amber { background: #e89a1c; } .state .blue { background: #3f9cf0; } .state .green { background: #2fd673; } .state .white { background: #fff; }
  summary { cursor: pointer; padding: 6px 0; font-weight: 600; }
  .foot { padding: 8px; border-top: 1px solid var(--line); }
  .foot button { flex: 1 1 auto; font-size: 13px; padding-inline: 8px; }
  .extras { margin-top: 10px; } .extras button { flex: 1 1 auto; font-size: 13px; padding-inline: 8px; }
  .foot .main { background: var(--cyan); color: #06222a; font-weight: 600; font-size: 14px; }
  .caption { position: absolute; left: calc(50% + 160px); top: max(12px, env(safe-area-inset-top)) !important; transform: translateX(-50%); margin: 0; padding: 0 14px; border-radius: 8px; background: #0b0f12e6; font: 700 clamp(17px, 2.2vw, 26px)/1.5 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
  .caption:empty { visibility: hidden; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-height: 460px) { .overhead { font-size: 14px; line-height: 1.35; } .head { padding: 4px; } .body { padding: 6px 10px; } h2 { margin-bottom: 4px; font-size: 15px; } .row { margin-bottom: 5px; } .foot { padding: 5px; } button { min-height: 40px; } }
  @media (orientation: portrait) { .caption { left: 50% !important; } .overhead { left: 0; right: 0; top: auto; bottom: 0; width: auto; height: 42dvh; max-height: none; border-radius: 12px 12px 0 0; border-width: 1px 0 0; padding-bottom: env(safe-area-inset-bottom); } .body { flex: 1; } }
</style>
