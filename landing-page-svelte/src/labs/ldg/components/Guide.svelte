<script>
  // Guide and glossary over the start, pause and result screens. Loaded when it is first opened.
  import { onMount } from 'svelte';
  import { fold, GUIDE, pieces, TEXT } from '../content/guide.js';
  import { GLOSSARY, TERM_BY_ID } from '../content/glossary.js';
  import { lessonById } from '../content/lessons.js';
  import GuideFigure from './GuideFigure.svelte';
  /** @type {{ lang: 'es'|'en', onpractise: (lesson: string) => void, onclose: () => void }} */
  let { lang, onpractise, onclose } = $props();
  const x = $derived(TEXT[lang]);
  let dialog = $state(/** @type {HTMLDialogElement|undefined} */ (undefined)), tab = $state(/** @type {'guide'|'glossary'} */ ('guide')), query = $state('');
  /** The term explained in the guide: the block it is in and its id. */
  let shown = $state(/** @type {{ at: string, id: string }|null} */ (null));
  onMount(() => { dialog?.showModal(); return () => dialog?.close(); });

  const items = $derived(GLOSSARY.map((g) => { const [head, sub = ''] = g.n[lang].split(' — '); return { id: g.id, head, sub, def: g.d[lang], key: fold(`${g.n.es} ${g.n.en} ${g.d[lang]}`) }; }).sort((a, b) => a.head.localeCompare(b.head, lang)));
  const found = $derived(items.filter((i) => i.key.includes(fold(query.trim()))));
  const explain = (/** @type {string} */ at, /** @type {string} */ id) => { shown = shown?.at === at && shown.id === id ? null : { at, id }; };
  function practise(/** @type {string} */ id) { dialog?.close(); onpractise(id); }
</script>

{#snippet rich(text, at)}{#each pieces(text) as p}{#if p.term}{@const id = p.term}<button type="button" class="term" aria-expanded={shown?.at === at && shown.id === id} onclick={() => explain(at, id)}>{p.text}</button>{:else}{p.text}{/if}{/each}{/snippet}
{#snippet meaning(at)}<div role="status">{#if shown?.at === at}{@const g = TERM_BY_ID.get(shown.id)}{#if g}<p class="meaning"><b>{g.n[lang]}.</b> {g.d[lang]}</p>{/if}{/if}</div>{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} id="ldgGuide" aria-labelledby="ldgGuideTitle" onclose={onclose} onclick={(e) => { if (e.target === dialog) dialog?.close(); }}>
  <div class="sheet">
    <header>
      <h1 id="ldgGuideTitle">{x.title}</h1>
      <!-- svelte-ignore a11y_autofocus -->
      <button type="button" class="close" autofocus onclick={() => dialog?.close()}>{x.close}</button>
      <div class="modes" role="group" aria-label={x.tabs}>
        <button type="button" aria-pressed={tab === 'guide'} onclick={() => (tab = 'guide')}>{x.guide}</button>
        <button type="button" aria-pressed={tab === 'glossary'} onclick={() => (tab = 'glossary')}>{x.glossary}</button>
      </div>
    </header>
    {#if tab === 'guide'}
      <div class="body">
        <p class="note">{x.hint}</p>
        {#each GUIDE as s, n (s.id)}
          {@const lesson = lessonById(s.lesson ?? null)}
          <details open={n === 0}>
            <summary><h2>{s.title[lang]}</h2></summary>
            <div class="section">
              {#each s.blocks as b, i}
                {@const at = `${s.id}${i}`}
                {#if b.fig}<figure><GuideFigure id={b.fig} {x} /><figcaption>{b.caption?.[lang]}</figcaption></figure>
                {:else if b.p}<div><p>{@render rich(b.p[lang], at)}</p>{@render meaning(at)}</div>
                {:else}<svelte:element this={b.steps ? 'ol' : 'ul'}>{#each b.list ?? [] as li, k}<li>{@render rich(li[lang], `${at}.${k}`)}{@render meaning(`${at}.${k}`)}</li>{/each}</svelte:element>{/if}
              {/each}
              {#if lesson}<button type="button" class="practise" onclick={() => practise(lesson.id)}>{x.practise} {lesson.name[lang]}</button>{/if}
            </div>
          </details>
        {/each}
        <p class="note">{x.note}</p>
      </div>
    {:else}
      <div class="body">
        <div class="find"><input type="search" autocomplete="off" spellcheck="false" aria-label={x.search} placeholder={x.search} bind:value={query} /><p class="note" role="status">{x.count(found.length, items.length)}</p></div>
        <dl>{#each found as g (g.id)}<div><dt>{g.head}{#if g.sub}{' '}<span>{g.sub}</span>{/if}</dt><dd>{g.def}</dd></div>{/each}</dl>
        {#if !found.length}<p>{x.empty}</p>{/if}
      </div>
    {/if}
  </div>
</dialog>

<style>
  dialog { width: min(780px, calc(100vw - 24px)); max-width: none; height: calc(100dvh - 24px); max-height: 860px; padding: 0; color: var(--fg); background: #0e1418; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  dialog::backdrop { background: #05080ab3; }
  .sheet { display: flex; flex-direction: column; height: 100%; }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 14px clamp(14px, 3vw, 24px); border-bottom: 1px solid var(--line); }
  h1 { margin: 0 auto 0 0; font-size: clamp(19px, 2.6vw, 24px); line-height: 1.2; }
  h2 { display: inline; margin: 0; font-size: 17px; line-height: 1.3; }
  .modes { flex: 1 0 100%; margin: 0; }
  .close { min-height: 44px; padding: 8px 18px; font: 600 16px 'IBM Plex Sans', system-ui, sans-serif; color: #06222a; background: var(--cyan); border: 0; border-radius: 8px; cursor: pointer; }
  .close:hover { background: #86e0f2; }
  .body { flex: 1; min-height: 0; padding: 14px clamp(14px, 3vw, 24px) 20px; overflow: auto; overscroll-behavior: contain; touch-action: pan-y; }
  p { margin: 0; }
  .note { color: var(--muted); font-size: 14px; }
  details { border-bottom: 1px solid var(--line); }
  summary { padding: 13px 0; cursor: pointer; }
  .section { display: grid; gap: 14px; padding: 2px 0 20px; } .section > :global(*) { min-width: 0; }
  ol, ul { margin: 0; padding-left: 22px; } li + li { margin-top: 8px; }
  figure { margin: 0; } figcaption { margin-top: 8px; color: var(--muted); font-size: 14px; }
  .term { display: inline; padding: 0; color: inherit; background: none; border: 0; font: inherit; text-align: left; text-decoration: underline dotted var(--cyan) 2px; text-underline-offset: 4px; cursor: pointer; }
  .term:hover, .term[aria-expanded='true'] { color: var(--cyan); }
  .meaning { margin: 8px 0 2px; padding: 10px 12px; background: #ffffff12; border-radius: 8px; font-size: 15px; }
  .practise { justify-self: start; min-height: 44px; padding: 8px 16px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; cursor: pointer; }
  .practise:hover { background: #ffffff26; }
  .body > .note:last-child { margin-top: 16px; }
  .find { position: sticky; top: -14px; z-index: 1; margin-top: -14px; padding: 14px 0 8px; background: #0e1418; }
  input { width: 100%; min-height: 44px; margin-bottom: 6px; padding: 8px 12px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff4d; border-radius: 8px; font: inherit; }
  dl { margin: 0; } dl div { padding: 10px 0; border-bottom: 1px solid #ffffff1a; }
  dt { font-weight: 600; } dt span { color: var(--muted); font-weight: 400; } dd { margin: 2px 0 0; }
  dialog :is(button, input, summary):focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (max-height: 460px) { header { flex-wrap: nowrap; padding-block: 8px; } h1 { font-size: 17px; } .modes { flex: 0 1 260px; order: 1; } .close { order: 2; } }
</style>
