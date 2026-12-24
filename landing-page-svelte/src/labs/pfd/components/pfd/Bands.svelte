<script>
  // Tolerance bands of the manoeuvre being flown, drawn on the tapes: a green bracket spanning target ± tolerance
  // on the speed and altitude tapes and the heading tape, and the target bank on the bank scale.
  import { REGIONS, CX, CY, PX_PER_KT, PX_PER_FT, PX_PER_DEG_HDG, angleDiff, clamp } from '../../lib/layout.js';

  /** @type {{ s: import('../../lib/schema.js').FlightState, bands: Record<string, {target: number, tol: number}> }} */
  let { s, bands } = $props();

  const G = '#3ff27c';
  const R = REGIONS;
  // vertical tapes: value above the current one is drawn higher (smaller y)
  const vband = (b, cur, px, r) => {
    const y0 = clamp(CY - (b.target + b.tol - cur) * px, r.y, r.y + r.h), y1 = clamp(CY - (b.target - b.tol - cur) * px, r.y, r.y + r.h);
    return { y: y0, h: Math.max(0, y1 - y0), mid: CY - (b.target - cur) * px };
  };
  const spd = $derived(bands.ias ? vband(bands.ias, s.ias, PX_PER_KT, R.speed) : null);
  const alt = $derived(bands.alt ? vband(bands.alt, s.alt, PX_PER_FT, R.altitude) : null);
  const hdg = $derived.by(() => {
    const b = bands.hdg;
    if (!b) return null;
    const c = CX + angleDiff(b.target, s.hdg) * PX_PER_DEG_HDG, lo = R.heading.x, hi = R.heading.x + R.heading.w;
    const x0 = clamp(c - b.tol * PX_PER_DEG_HDG, lo, hi), x1 = clamp(c + b.tol * PX_PER_DEG_HDG, lo, hi);
    return { x: x0, w: Math.max(0, x1 - x0) };
  });
  // Bank scale: arc of radius 148 around the aircraft symbol; the scale turns with the horizon, so a target bank
  // sits at (target − bank) from the fixed index at the top.
  const bank = $derived.by(() => {
    const b = bands.bank;
    if (!b) return null;
    const a = ((b.target - s.bank) * Math.PI) / 180;
    if (Math.abs(b.target - s.bank) > 60) return null;
    const p = (r) => `${CX + r * Math.sin(a)},${CY - r * Math.cos(a)}`;
    return `M${p(128)} L${p(145)}`;
  });
</script>

<g pointer-events="none" aria-hidden="true">
  {#if spd && spd.h > 0}
    <rect x={R.speed.x + R.speed.w - 9} y={spd.y} width="6" height={spd.h} fill={G} opacity="0.55" />
  {/if}
  {#if alt && alt.h > 0}
    <rect x={R.altitude.x + 3} y={alt.y} width="6" height={alt.h} fill={G} opacity="0.55" />
  {/if}
  {#if hdg && hdg.w > 0}
    <rect x={hdg.x} y={R.heading.y + 2} width={hdg.w} height="5" fill={G} opacity="0.55" />
  {/if}
  {#if bank}<path d={bank} stroke={G} stroke-width="4" stroke-linecap="round" />{/if}
</g>
