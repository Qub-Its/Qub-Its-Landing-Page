<script>
  // The notice of an airport of Costa Rica, always in view where it is chosen.
  import { AIP_URL, CR_NOTICE } from './cr-notice.js';
  /** @type {{ lang: 'es'|'en' }} */
  let { lang } = $props();
  const n = $derived(CR_NOTICE[lang]);
</script>

<aside class="cr-notice" aria-label={n.title}>
  <strong>{n.title}</strong>
  <p>{n.text} <a href={AIP_URL} target="_blank" rel="noopener">{n.link}</a>. {n.credit}</p>
</aside>

<style>
  .cr-notice { margin: 10px 0; padding: 9px 12px; border: 1px solid currentColor; border-color: color-mix(in srgb, #e8a33d 70%, transparent); border-left-width: 4px; border-radius: 8px; font-size: 13px; line-height: 1.45; text-align: left; }
  strong { display: block; margin-bottom: 2px; font-size: 13px; }
  p { margin: 0; font-size: inherit; }
  a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
</style>
