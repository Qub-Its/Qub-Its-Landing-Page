<script>
  // Tolerance bands of the manoeuvre being flown: green arcs on the dials around the target.
  import { altAngles, angleDiff, arc, asiAngle, C, DIALS, polar, vsiAngle } from '../../lib/layout.js';
  /** @type {{ s: any, bands: Record<string, { target: number, tol: number|{ lo: number, hi: number } }> }} */
  let { s, bands } = $props();
  const lo = (/** @type {any} */ b) => b.target - (typeof b.tol === 'number' ? b.tol : b.tol.lo), hi = (/** @type {any} */ b) => b.target + (typeof b.tol === 'number' ? b.tol : b.tol.hi);
  const at = (/** @type {string} */ id) => `translate(${DIALS[id][0]} ${DIALS[id][1]})`;
  const alt = $derived.by(() => { const b = bands.alt; if (!b || Math.abs(s.alt - b.target) > 500) return null; const m = altAngles(b.target).hundreds, w = (hi(b) - b.target) * 0.36; return arc(79, m - w, m + w); });
  const bankMark = $derived.by(() => { const b = bands.bank; if (!b) return null; const m = b.target - s.bank, w = hi(b) - b.target; return Math.abs(m) < 100 ? { d: arc(58, m - w, m + w), p: polar(58, m) } : null; });
  const hdg = $derived.by(() => { const b = bands.hdg; if (!b) return null; const m = angleDiff(b.target, s.hdg), w = hi(b) - b.target; return arc(79, m - w, m + w); });
</script>

<g fill="none" stroke={C.band} stroke-width="5" stroke-opacity="0.8" pointer-events="none" aria-hidden="true">
  {#if bands.ias}<path transform={at('asi')} d={arc(79, asiAngle(lo(bands.ias)), asiAngle(hi(bands.ias)))} />{/if}
  {#if bands.vs}<path transform={at('vsi')} d={arc(79, vsiAngle(lo(bands.vs)), vsiAngle(hi(bands.vs)))} />{/if}
  {#if alt}<path transform={at('altimeter')} d={alt} />{/if}
  {#if hdg}<path transform={at('headingIndicator')} d={hdg} />{/if}
  {#if bankMark}<path transform={at('attitude')} d={bankMark.d} />{/if}
</g>
