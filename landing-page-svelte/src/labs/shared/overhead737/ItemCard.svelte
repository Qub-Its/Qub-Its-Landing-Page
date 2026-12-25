<script>
  // What one item of the overhead is, with its positions and its guard as buttons.
  import { TEXT } from './content/ui.js';
  /** @type {{ item: import('./panel.js').Item, part: [string, string], ui: { at: string|number, open: boolean, lamp: 'off'|'dim'|'bright', shown: boolean, reading: boolean }, lang: 'es'|'en', set: (id: string, to: string|number) => void, turn: (id: string, dir: number) => void, cover: (id: string, open: boolean) => void, show: (on: boolean) => void }} */
  let { item, part, ui = $bindable(), lang, set, turn, cover, show } = $props();
  const t = $derived(TEXT[lang]), locked = $derived(!!item.guard && !ui.open), positions = $derived((item.positions ?? []).filter((p) => p !== '·'));
</script>

<h2>{part[0]}</h2>
{#if item.kind === 'light'}
  <p class="state"><i class={ui.lamp === 'off' ? 'off' : item.color}></i>{t.lamp[ui.lamp]} · {t.colors[item.color ?? 'amber']}</p>
  {#if ui.shown || ui.lamp === 'off'}<div class="row"><button type="button" onclick={() => show(!ui.shown)}>{ui.shown ? t.hide : t.show}</button></div>{/if}
{:else if item.kind === 'dial'}
  <div class="row"><button type="button" onclick={() => turn(item.id, -1)}>− <span class="sr">{t.less}</span></button><output>{ui.at}</output><button type="button" onclick={() => turn(item.id, 1)}>+ <span class="sr">{t.more}</span></button></div>
{:else if item.kind === 'button' && !item.latch}
  <div class="row"><button type="button" aria-pressed={ui.at === 'in'} onclick={() => set(item.id, 'in')}>{t.press}</button></div>
{:else if positions.length}
  <div class="row" role="group" aria-label={t.positions}>{#each positions as p (p)}<button type="button" aria-pressed={ui.at === p} disabled={locked} onclick={() => set(item.id, p)}>{p}</button>{/each}</div>
{/if}
{#if item.guard}<div class="row"><button type="button" class="guard" onclick={() => cover(item.id, !ui.open)}>{ui.open ? t.guard.close : t.guard.open}</button></div>{/if}
{#if item.rest}<p class="note">{t.sprung}</p>{/if}
<details bind:open={ui.reading}><summary>{t.explain}</summary><p>{part[1]}</p>{#if item.source === 'M'}<p class="doubt">{t.doubt}</p>{/if}</details>

<style>
  h2 { margin: 0 0 8px; font-size: 17px; line-height: 1.25; }
  p { margin: 0 0 8px; }
  .note { color: var(--muted); font-size: 14px; }
  .doubt { color: var(--amber); font-size: 14px; }
  .row { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; }
  button { min-height: 44px; padding: 6px 12px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; cursor: pointer; }
  button:hover { background: #ffffff26; } button:disabled { opacity: .45; cursor: default; }
  button:focus-visible, summary:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  button[aria-pressed='true'] { background: var(--cyan); color: #06222a; font-weight: 600; opacity: 1; }
  .guard { border-color: var(--amber); }
  output { min-width: 84px; align-self: center; text-align: center; font: 600 20px 'B612 Mono', monospace; }
  .state i { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; background: #2a3034; border: 1px solid #ffffff59; }
  .state .amber { background: #e89a1c; } .state .blue { background: #3f9cf0; } .state .green { background: #2fd673; } .state .white { background: #fff; }
  summary { cursor: pointer; padding: 6px 0; font-weight: 600; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-height: 460px) { h2 { margin-bottom: 4px; font-size: 15px; } .row { margin-bottom: 5px; } button { min-height: 40px; } }
</style>
