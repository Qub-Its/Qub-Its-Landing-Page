<script>
  // Every control of the simulator, by task, over whatever is on the screen. The page freezes the flight while it is open.
  import { onMount } from 'svelte';
  import { control } from '../lib/flight.svelte.js';
  import { CONTROLS, keyCaps, padName } from '../content/controls.js';
  /** @type {{ t: any, lang: 'es'|'en', from: string, coarse: boolean, onclose: () => void }} from: what was on the screen */
  let { t, lang, from, coarse, onclose } = $props();
  const h = $derived(t.help);
  // The replay's own controls come first when it is what the visitor is looking at.
  const groups = $derived(from === 'replay' ? [...CONTROLS].sort((a, b) => Number(b.id === 'replay') - Number(a.id === 'replay')) : CONTROLS);
  let dialog = $state(/** @type {HTMLDialogElement|undefined} */ (undefined));
  onMount(() => { dialog?.showModal(); return () => dialog?.close(); });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} id="ldgHelp" aria-labelledby="ldgHelpTitle" onclose={onclose} onclick={(e) => { if (e.target === dialog) dialog?.close(); }}>
  <div class="sheet">
    <header>
      <h1 id="ldgHelpTitle">{h.title}</h1>
      <!-- svelte-ignore a11y_autofocus -->
      <button type="button" class="close" autofocus onclick={() => dialog?.close()}>{from === 'flying' ? h.resume : h.close}</button>
    </header>
    <div class="body">
      {#if from === 'flying'}<p class="note">{h.frozen}</p>{/if}
      {#if coarse}
        <section><h2>{t.touch}</h2><dl>{#each t.touchRows as [k, what]}<div><dt>{k}</dt><dd>{what}</dd></div>{/each}</dl></section>
      {/if}
      {#each groups as g (g.id)}
        <table>
          <thead><tr><th scope="col">{g[lang]}</th><th scope="col">{t.keyboard}</th><th scope="col">{t.gamepad}</th></tr></thead>
          <tbody>
            {#each g.rows as r}
              <tr>
                <th scope="row">{r[lang]}{#if r.note}<small>{r.note[lang]}</small>{/if}</th>
                <td>{#each r.keys ?? [] as code, i}{#if i}{' '}{/if}<span class="combo">{#each keyCaps(code, lang) as cap, k}{#if k}+{/if}<kbd>{cap}</kbd>{/each}</span>{/each}</td>
                <td>{#each r.pad ?? [] as b, i}{#if i}<br />{/if}{padName(b, lang)}{:else}—{/each}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/each}
      <section><h2>{h.mouse}</h2><dl>{#each h.mouseRows as [k, what]}<div><dt>{k}</dt><dd>{what}</dd></div>{/each}</dl></section>
      <p class="note">{control.custom ? t.padCustom : control.pad ? t.padFound : control.otherPad ? t.padOther : t.padHint} {h.key}</p>
    </div>
  </div>
</dialog>

<style>
  dialog { width: min(780px, calc(100vw - 24px)); max-width: none; max-height: calc(100dvh - 24px); padding: 0; color: var(--fg); background: #0e1418; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  dialog::backdrop { background: #05080ab3; }
  .sheet { display: flex; flex-direction: column; max-height: calc(100dvh - 26px); }
  header { display: flex; align-items: center; gap: 16px; padding: 14px clamp(14px, 3vw, 24px); border-bottom: 1px solid var(--line); }
  h1 { margin: 0 auto 0 0; font-size: clamp(19px, 2.6vw, 24px); line-height: 1.2; }
  h2 { margin: 0; font-size: 16px; }
  .close { min-height: 44px; padding: 8px 18px; font: 600 16px 'IBM Plex Sans', system-ui, sans-serif; color: #06222a; background: var(--cyan); border: 0; border-radius: 8px; cursor: pointer; }
  .close:hover { background: #86e0f2; }
  .close:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  .body { display: grid; gap: 20px; padding: 16px clamp(14px, 3vw, 24px) 20px; overflow: auto; overscroll-behavior: contain; }
  .note { margin: 0; color: var(--muted); font-size: 14px; }
  table { table-layout: fixed; margin: 0; font-size: 15px; }
  thead th { padding-bottom: 6px; font-size: 13px; vertical-align: bottom; }
  thead th:first-child { width: 46%; font-size: 16px; font-weight: 600; color: var(--fg); }
  tbody th { color: var(--fg); font-weight: 400; }
  th, td { padding: 7px 12px 7px 0; vertical-align: top; }
  td { color: var(--fg); line-height: 1.7; }
  small { display: block; color: var(--muted); font-size: 13px; }
  .combo { white-space: nowrap; }
  dl { margin: 6px 0 0; font-size: 15px; }
  dl div { display: flex; gap: 12px; padding: 6px 0; border-bottom: 1px solid #ffffff1a; }
  dt { flex: 0 0 46%; } dd { margin: 0; color: var(--muted); }
  @media (max-width: 560px) { table, dl { font-size: 14px; } thead th:first-child { width: 40%; } dt { flex-basis: 40%; } th, td { padding-right: 8px; } }
</style>
