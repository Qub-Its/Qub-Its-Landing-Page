# Labs — animation and polish improvements plan

Date: 2026-12-24
Status: Phase 1 implemented (plus a redesigned A320 model and its landing gear / ground shadow from Phase 2 item 4); Phases 2–4 proposed

## How this was audited

- Read every animation module: `shared/intro/` (fly-in), `pfd/view3d/` + `Exterior3d.svelte`,
  `mcdu/fpln3d/`, `g1000/view3d/` + `Scene3d.svelte`, `e6b/lib/e6b.svelte.js` + `DemoBar.svelte`, the two
  simulation loops, and all CSS transitions/keyframes.
- Ran the production build in headless Chromium (software WebGL) and captured frames of the fly-in, the PFD
  exterior view (cruise, takeoff, banked) and the G1000 exploded scene.
- **Not verified:** the MCDU 3D map was reviewed in code only (no plan was entered in the browser); frame
  rates on a real GPU or phone; whether the G1000 cockpit screen textures render with the B612 font.

The existing foundations are good and stay: three.js is lazy-loaded in one shared chunk, every view stops
when hidden/off-screen, pure math is separated from three and covered by Node checks, WebGL fallbacks exist.

## Findings

### A. Bugs and things that look wrong (seen in the captures)

| # | Where | Finding | Evidence |
|---|---|---|---|
| A1 | PFD exterior view | Pressing **3D** opens the view **off-screen**: at 1280×800 its top is at y = 1044 px, below the FCU and controls. Nothing visible changes, and the view does not render until scrolled to. | Measured `.ext3d` rect |
| A2 | PFD exterior view | The ground is fixed 120 m below the aircraft. In the `takeoff` scenario the aircraft **floats above the ground** while it is on the runway; climbing/descending never changes the picture. | `GROUND_Y = -120` in `exterior.js`; takeoff capture |
| A3 | Fly-in intro | The last frame does not line up with the page: the stylised 3D PFD ends centred while the real PFD is on the left, so the fade shows a **double image**. Sky also shows through gaps in the cockpit geometry near the end. | Capture at frame 105 |
| A4 | G1000 exploded scene | LRU name labels are small blurry sprites (unreadable for GTX 33, GMU 44…), one overlaps the audio panel, and a cue on a single unit (e.g. shot 2/5, GDU 1040) fills the view with a **blank grey box**. | Captures at 1.8 s, 3.5 s, 10 s |
| A5 | All 3D ground grids | Distant grid lines alias into moiré bands (fly-in and exterior view). | Captures |

### B. Motion quality (from the code)

| # | Where | Finding |
|---|---|---|
| B1 | PFD exterior view | Camera changes (side / rear / 3⁄4) are **instant cuts**. The camera is rigidly locked to heading, so a turn is only visible as the grid rotating. |
| B2 | PFD (2D and 3D) | The simulation steps at 30 Hz and both the SVG PFD and the 3D aircraft show the raw steps: no interpolation between steps, so motion is 30 fps on 60/120 Hz displays. |
| B3 | PFD exterior view | The aircraft is a rigid body: no control surfaces, flaps, gear or engine cue, although the state already has `stick`, `flaps`, `gearDown`, `n1`. No shadow, so height and bank are hard to read. |
| B4 | MCDU 3D map | The camera is fixed and jumps when the plan changes; there is no orbit, zoom or follow camera. "Fly" moves the aircraft at constant parametric speed with headings that snap at each waypoint, with no progress/scrub control. The route appears and changes colour (TMPY yellow → active green) with no transition. |
| B5 | G1000 scenes | Cockpit ↔ exploded scene is a hard cut. Flow lines pop from 0 to full opacity when the explosion ends; pulses take equal time per segment, so their speed changes with segment length. No hover feedback on pickable units. |
| B6 | E6B | Switching face (calculator ↔ wind) is instant; a flip would explain that it is one instrument with two sides. "Show me" needs a click per step (no auto-play). |
| B7 | Trainer UI | No transitions on tab changes, explain card, panel collapse to rail, or exercise completion (only a toast). `svelte/transition` and `svelte/motion` are unused. |
| B8 | Landing | The only animation is the terminal cursor blink. The Labs list has no preview of what each lab is. |

### C. Performance and robustness (from the code)

| # | Where | Finding |
|---|---|---|
| C1 | MCDU map, G1000 cockpit | They render 60 fps continuously while nothing moves (static camera, no flight). Should render on demand. |
| C2 | G1000 cockpit | Both screens are re-serialised SVG → Blob → Image → canvas every 250 ms even when the avionics state did not change. |
| C3 | G1000 director | Per-frame allocations (`new Vector3`, `new Box3`, `LRUS.find` per pulse) cause avoidable GC work. |
| C4 | All views | No `webglcontextlost` handling: a lost context (common on phones) leaves a frozen canvas instead of the fallback. Only the intro releases its context on dispose. |
| C5 | Reduced motion | G1000 halo and data pulses keep animating with `prefers-reduced-motion`; the landing cursor blink has no guard. |
| C6 | three.js chunk | 583 kB (146 kB gzip), fetched on first use. No warm-up, so the first open of any 3D view waits on it (the intro gives up after 2 s). |

## Plan

Each phase is shippable on its own. Pure math goes in the existing three-free modules with Node checks; every
new motion honours `prefers-reduced-motion`.

### Phase 1 — Fix what looks broken (A1–A5, C4, C5)

1. **PFD 3D placement (A1):** on desktop, dock the exterior view beside the PFD (above the FCU) so it is
   visible when toggled; on phones scroll it into view on open. Check: after clicking 3D its rect intersects
   the viewport at 1280×800 and 390×844.
2. **Ground follows height (A2):** ground Y from `radioAlt` when available (else a capped function of
   altitude), plus a runway strip in `takeoff`/`approach`. Extend `pose.js` + `check-pfd-3d.mjs`.
3. **Intro hand-off (A3):** end the camera on a framing computed from the real target element's on-screen
   rect so the 3D screen lands on the real PFD/MCDU; close the cockpit shell gaps. Extend `path.js` +
   `check-intro.mjs`.
4. **G1000 labels and framing (A4):** HTML labels projected from 3D (as the MCDU map does) with overlap
   avoidance; minimum framing distance for single-unit cues; put the live PFD/MFD textures on the GDU boxes.
5. **Grid aliasing (A5):** replace `GridHelper` with a shader/texture grid that fades with distance (shared
   helper in `shared/three/`).
6. **Context loss and reduced motion (C4, C5):** shared `webglcontextlost` handler → fallback state;
   release the context on dispose everywhere; static halo/pulses and no cursor blink with reduced motion.

### Phase 2 — Smoother, more readable motion (B1–B5)

1. **Shared camera tween helper** (`shared/three/`): eased transitions, reused by the PFD camera buttons
   (B1), the MCDU refit (B4) and the G1000 director (already has one — move it).
2. **Chase lag (B1):** the PFD camera follows heading with a short spring so turns are visible.
3. **Interpolated rendering (B2):** keep the 30 Hz fixed step; expose previous/current state + alpha and
   interpolate attitude, speed, altitude and heading for the SVG PFD and the 3D aircraft. Check with a Node
   test of the interpolator (angle wrap at 359 → 0).
4. **Living aircraft (B3):** ailerons/elevator from `stick`, flaps and gear from state, blob shadow on the
   ground. Requires named pivots in `shared/three/aircraft.js` (also benefits the intro and the MCDU map).
5. **MCDU map (B4):** orbit/zoom by drag and wheel/pinch, follow camera during "Fly", smoothed heading and
   bank through turns, progress slider, route draw-in and colour cross-fade on TMPY insert.
6. **G1000 (B5):** cross-fade between scenes, flow lines fade in, constant-speed pulses (by arc length),
   hover highlight on pickable units.

### Phase 3 — Performance (C1–C3, C6)

1. Render-on-demand in the MCDU map and G1000 cockpit: draw only while a tween, flight or plan change is
   active (expose a frame counter in `?debug3d` to assert it stops).
2. G1000 screen textures only when the avionics state changed (dirty flag from the store).
3. Remove per-frame allocations in the director.
4. Warm up the three.js chunk: `modulepreload` on hover/focus of 3D and Intro buttons and on idle after load.

### Phase 4 — Delight (B6–B8)

1. E6B face flip animation and auto-play (with pause) for "Show me".
2. Trainer UI transitions: explain card, tab content, panel ↔ rail, and a short completion animation for
   tasks/levels (shared CSS, one place).
3. Landing: small looping preview per lab in the Labs list (CSS/SVG, no three.js on the landing) and
   scroll-in reveals.

## Non-animation improvements noticed

- **No CI:** there are 12 `check-*.mjs` scripts and a build, all run by hand. A single GitHub Action running
  `npm run build` and every check would protect all of the above.
- **PFD simplifications still open:** sideslip index always centred; NAV flies a fixed heading (the MCDU plan
  could drive it — the `mcdu:plan` snapshot already exists).
- **`HTML/` backup** is still in the repo (already a TODO in `AGENTS.md`).

## Suggested order

Phase 1 first (visible defects, mostly small). Then Phase 2 items 1–3 (shared helper + interpolation have
the widest effect), then Phase 3, then the rest of Phase 2 and Phase 4. CI can be added at any point and
should come before Phase 2.
