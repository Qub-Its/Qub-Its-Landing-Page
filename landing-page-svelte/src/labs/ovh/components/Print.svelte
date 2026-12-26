<script>
  // Choices of the printed sheet, and its preview. Only the sheets reach the paper (ovh.css).
  import { createPrint } from '../lib/print.js';
  /** @type {{ kit: any, t: any, lang: 'es'|'en', parts: Record<string, [string, string]>, o: { what: 'both'|'fwd'|'aft', paper: 'poster'|'a3'|'a4', colour: 'colour'|'ink', names: 'names'|'numbers', key: boolean }, preview?: boolean }} */
  let { kit, t, lang, parts, o = $bindable(), preview = false } = $props();
  // svelte-ignore state_referenced_locally
  const { label, makeSheets, NUMBERS } = createPrint(kit);
  const p = $derived(t.print), numbers = $derived(o.names === 'numbers'), plates = $derived(/** @type {('fwd'|'aft')[]} */ (o.what === 'both' ? ['fwd', 'aft'] : [o.what]));
  const job = $derived(makeSheets({ plates, paper: o.paper, ink: o.colour === 'ink', numbers }, { title: p.title, colours: kit.TEXT[lang].colors, key: { say: p.lights, list: p.colourKey }, plates: { fwd: p.plates.fwd, aft: p.plates.aft }, notice: `${p.notice} qub-its.com · ${new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'es')}`, tile: p.tile }));
  const list = $derived(NUMBERS.list.filter((q) => plates.includes(q.item.plate)));
  const groups = $derived(/** @type {[string, 'what'|'paper'|'colour'|'names', Record<string, string>][]} */ ([[p.what, 'what', p.plates], [p.paper, 'paper', p.papers], [p.colour, 'colour', p.colours], [p.names, 'names', p.nameses]]));
</script>

{#if preview}
  <svelte:element this={'style'}>{`@page { size: ${job.page}; margin: 0; }`}</svelte:element>
  <svg class="defs" aria-hidden="true"><defs><g id="ovh-print">{@html job.defs}</g></defs></svg>
  {#each job.sheets as s, n (n)}<svg class="sheet" class:last={n === job.sheets.length - 1 && !(numbers && o.key)} style:--w="{s.w}mm" style:--h="{s.h}mm" viewBox="0 0 {s.w} {s.h}" role="img" aria-label="{p.preview} {n + 1}"><rect width={s.w} height={s.h} fill="#fff" />{@html s.body}</svg>{/each}
  {#if numbers && o.key}<section class="key"><h2>{t.title} · {p.keyTitle}</h2><ol>{#each list as q (q.n)}<li><b>{q.n}</b> <span>{label(q.item.id)}</span> {parts[q.item.text][0]}</li>{/each}</ol><p>{p.notice}</p></section>{/if}
{:else}
  <p>{p.intro}</p>
  {#each groups as [name, k, all] (k)}<fieldset><legend>{name}</legend>{#each Object.entries(all) as [v, text] (v)}<label><input type="radio" name={k} value={v} bind:group={o[k]} /><span>{text}</span></label>{/each}</fieldset>{/each}
  {#if numbers}<p class="note">{p.numbersHint}</p><label class="check"><input type="checkbox" bind:checked={o.key} /> {p.key}</label>{/if}
  <p class="note"><b>{p.sheets(job.sheets.length)}.</b> {o.paper === 'poster' ? p.join : job.letter < 1 ? p.small : ''} {p.scale}</p>
  <div class="row"><button type="button" class="main" onclick={() => print()}>{p.go}</button></div>
{/if}
