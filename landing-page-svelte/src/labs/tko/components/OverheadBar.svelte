<script>
  // Card beside the overhead panel: what the chosen item is, its positions and its guard. Every control can be worked from here with the keyboard.
  import { MODULES } from '../../shared/overhead737/panel.js';
  import ItemCard from '../../shared/overhead737/ItemCard.svelte';
  import { TEXT } from '../../shared/overhead737/content/ui.js';
  /** @type {{ panel: Awaited<ReturnType<typeof import('../lib/overhead.svelte.js').createPanel>>, parts: Record<string, [string, string]>, cockpit: ReturnType<typeof import('../lib/cockpit.svelte.js').createCockpit>, ui: any, lang: 'es'|'en', onhelp: () => void, onclose: () => void, onsize: (width: number, height: number) => void }} */
  let { panel, parts, cockpit, ui: words, lang, onhelp, onclose, onsize } = $props();
  const t = $derived(TEXT[lang]), ui = $derived(panel.ui), item = $derived(ui.item ? panel.items[ui.item] : null), part = $derived(item ? parts[item.text] : null), place = $derived(item ? MODULES.find((m) => m.id === item.module) : null);
  const label = $derived(item ? item.label.replace('\n', ' ') : '');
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
      <ItemCard {item} {parts} pick={(id) => panel.select(id, true)} bind:ui={panel.ui} {lang} set={panel.set} turn={panel.turn} cover={panel.cover} show={panel.show} />
    {:else}
      <p>{t.none}</p><p class="note">{t.how}</p><p class="note">{t.frozen}</p><p class="note">{t.study}</p>
    {/if}
    <div class="row extras"><button type="button" onclick={panel.reset}>{t.takeoff}</button><button type="button" onclick={cockpit.toggleSound}>{!cockpit.ui.sound ? words.soundOff : cockpit.ui.blocked ? words.soundWake : words.soundOn}</button><button type="button" aria-label={words.help.open} onclick={onhelp}>?</button></div>
    <p><a href={t.pageHref} target="_blank">{t.page}</a></p>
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
  .body p { margin: 0 0 8px; }
  .note { color: var(--muted); font-size: 14px; }
  .row, .foot { display: flex; flex-wrap: wrap; gap: 6px; }
  .row { margin: 0 0 8px; }
  button { min-height: 44px; padding: 6px 12px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; cursor: pointer; }
  button:hover { background: #ffffff26; }
  a { display: inline-block; padding: 8px 0; color: var(--cyan); }
  .foot { padding: 8px; border-top: 1px solid var(--line); }
  .foot button { flex: 1 1 auto; font-size: 13px; padding-inline: 8px; }
  .extras { margin-top: 10px; } .extras button { flex: 1 1 auto; font-size: 13px; padding-inline: 8px; }
  .foot .main { background: var(--cyan); color: #06222a; font-weight: 600; font-size: 14px; }
  .caption { position: absolute; left: calc(50% + 160px); top: max(12px, env(safe-area-inset-top)) !important; transform: translateX(-50%); margin: 0; padding: 0 14px; border-radius: 8px; background: #0b0f12e6; font: 700 clamp(17px, 2.2vw, 26px)/1.5 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
  .caption:empty { visibility: hidden; }
  @media (max-height: 460px) { .overhead { font-size: 14px; line-height: 1.35; } .head { padding: 4px; } .body { padding: 6px 10px; } .row { margin-bottom: 5px; } .foot { padding: 5px; } button { min-height: 40px; } }
  @media (orientation: portrait) { .caption { left: 50% !important; } .overhead { left: 0; right: 0; top: auto; bottom: 0; width: auto; height: 42dvh; max-height: none; border-radius: 12px 12px 0 0; border-width: 1px 0 0; padding-bottom: env(safe-area-inset-bottom); } .body { flex: 1; } }
</style>
