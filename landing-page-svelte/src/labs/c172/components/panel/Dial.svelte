<script>
  // Bezel, face and screws shared by every dial. Children draw around (0, 0).
  import { C, DIAL_R } from '../../lib/layout.js';
  /** @type {{ at: [number, number], part: string, r?: number, face?: string, children: import('svelte').Snippet }} */
  let { at, part, r = DIAL_R, face = C.face, children } = $props();
  const q = $derived(r * 0.86);
</script>

<g data-part={part} transform="translate({at[0]} {at[1]})">
  <rect x={-r - 5} y={-r - 5} width={2 * r + 10} height={2 * r + 10} rx={r * 0.32} fill={C.bezel} stroke="#39424a" stroke-width="1.5" />
  {#each [[-q, -q], [q, -q], [q, q], [-q, q]] as [x, y]}<g transform="translate({x} {y}) rotate(40)"><circle r="4.2" fill="#4a535b" /><path d="M-3 0H3" stroke={C.bezel} stroke-width="1.4" /></g>{/each}
  <circle {r} fill={face} stroke="#050607" stroke-width="3" />
  {@render children()}
  <path d="M{-r * 0.72} {-r * 0.5}A{r * 0.88} {r * 0.88} 0 0 1 {r * 0.3} {-r * 0.82}" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width={r * 0.09} stroke-linecap="round" pointer-events="none" />
</g>
