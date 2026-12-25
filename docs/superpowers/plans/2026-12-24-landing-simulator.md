# Landing Simulator — implementation plan

Date: 2026-12-24
Status: the lessons of Phase 4 are built (see "Lessons"), and so are the touch controls, the settings and the links (see "Touch controls, settings and links"). All of it is published (2026-12-25). Phases 0, 1 and 3 were implemented together with the cockpit and sound asked for by the owner. G2 rests on the owner's impression, not on counted landings; G3 and part of G4 are still to be measured on real devices. See "Corrections made in Phase 0", "Corrections made in Phase 1" and "Corrections made in Phase 3". Spec: `docs/superpowers/specs/2026-12-24-landing-simulator-design.md`.

**Goal:** ship `/labs/landing-trainer/` (ES) and `/en/labs/landing-trainer/` (EN): a browser simulator in which the
visitor hand-flies an A320-type airliner down the last miles of an approach, flares, lands and stops, seen from the
cockpit in full screen, with keyboard, game controller, flight stick, mouse or touch; then gets a graded debrief
and replays the landing from exterior cameras with a timeline.

**Architecture:** a new Vite entry with a Svelte 5 page. All behaviour is plain JS that Node can import: a
force-based flight model with control laws and a three-leg landing gear (`src/labs/ldg/lib/`), a shared input layer
that turns devices into named actions (`src/labs/shared/input/`), shared runway, flight and replay helpers
(`src/labs/shared/world|flight|replay/`). One lazy module (`src/labs/ldg/view3d/world3d.js`) imports `three` and
draws the world and the replay; the instruments are the existing SVG PFD fed through an adapter, plus HTML.

**Tech stack:** Svelte 5 (runes), Vite 8 multi-page, `three` ~0.186 (already a dependency), Web Audio, Gamepad
API, plain Node 22 check scripts. **No new dependencies.**

This plan is self-contained: everything needed is in this file and in the repository. Where it and the spec
disagree, this plan wins for contracts (names, shapes, ids) and the spec wins for intent and for the reasons
behind each decision.

## Start here

### Repository

```
Qub-Its-Landing-Page/
  AGENTS.md                 project conventions (read it first; it overrides defaults)
  vercel.json               production config: build command, output dir, redirects
  docs/superpowers/specs|plans/   design docs (this file)
  HTML/                     backup of an old static site: never touch
  landing-page-svelte/      the application (Svelte 5 + Vite 8 multi-page + Tailwind v4)
    index.html, src/App.svelte, src/seo.js      the home page ("landing page")
    labs/<name>-trainer/index.html              one Vite entry per lab
    src/labs/<name>/                            one folder per lab (mcdu, pfd, e6b, g1000)
    src/labs/shared/                            feedback/, intro/, three/ (shared by labs)
    scripts/check-*.mjs, scripts/localize-heads.mjs
    public/sitemap.xml, vercel.json
```

In this repository "landing" alone means the home page. This lab's code name is **`ldg`**.

### Commands (Node 22; run `nvm use` first; everything from `landing-page-svelte/`)

```bash
npm ci
npm run dev        # http://localhost:5173/labs/landing-trainer/   (Spanish only: /en/... falls back to the home page in dev)
npm run build      # vite build + scripts/localize-heads.mjs (writes dist/en/...); must end without errors
npm run preview    # http://localhost:4173/labs/landing-trainer/ and /en/labs/landing-trainer/
node scripts/check-ldg.mjs           # flight model, laws, gear, reference pilot, scenarios
node scripts/check-ldg-cockpit.mjs   # controls, callouts, displays, 3D flight deck, scenery
node scripts/check-ldg-input.mjs     # curves, bindings, resolution of fake device snapshots
node scripts/check-ldg-world.mjs     # runway frame, markings layout, PAPI, ILS deviation, camera and HUD projection
node scripts/check-ldg-replay.mjs    # recorder, sampling, events, scoring
node scripts/check-ldg-content.mjs   # ES/EN coverage, every scenario landed by the reference pilot
node scripts/check-ldg-budget.mjs    # after a build: chunk sizes and isolation from the rest of the site
```

There is no test framework, linter or CI. Checks are plain Node scripts with `node:assert/strict` that print
`  ok   <name>` / `  FAIL <name>` per check and exit with code 1 if any failed (copy the harness at the top of
`scripts/check-pfd-3d.mjs`).

### Conventions that matter (from `AGENTS.md` and the existing labs)

- Svelte 5 runes only (`$state`, `$derived`, `$props`, `$effect`); `mount()` API. Plain JS with JSDoc (`checkJs` is
  on). No TypeScript.
- **Pure logic in plain `.js`** that Node can import (no DOM, no runes, no `three`). Runes only in `*.svelte.js`
  stores and `.svelte` components.
- **`three` is imported by exactly one module of this lab** (`view3d/world3d.js`), with named imports, loaded by
  dynamic `import()`. Shared model and scene builders take `THREE` as a parameter (see
  `src/labs/shared/three/aircraft.js`).
- Instruments are pure views of the state: they never mutate it.
- Every user-facing string exists in ES and EN. Language comes from the path (`/en/...` = English).
- `localStorage` access is always wrapped in try/catch. Keys are namespaced (`qubits.ldg.*`, `qubits.input.v1`).
- Fictional data. Footer disclaimer. "A320" only as a nominative reference: no logos, liveries, manufacturer
  artwork, manual text or manufacturer audio. Numbers are restated in our own tables.
- No secrets in the repository. The feedback key comes from `import.meta.env.VITE_WEB3FORMS_FEEDBACK_KEY`; without
  it the Feedback button stays hidden.
- **No allocation per simulation step or per rendered frame** (reuse vectors, arrays and objects).
- Do not modify other labs except where a task lists the file. If the working tree holds someone else's
  uncommitted changes, never revert or reformat them.
- Commit, branch and push only as the person running the session instructs.

### Read these first, and what to reuse from each

| File (under `landing-page-svelte/`) | Reuse |
|---|---|
| `src/labs/pfd/lib/flight.svelte.js`, `lib/interp.js` | The fixed-step loop with render interpolation (`flight` live state, `displayed` proxy for views, `onTick`, `resync`, pause when hidden). Same structure here at 1/120 s. |
| `src/labs/pfd/lib/sim.js` | **Not the model** (it is kinematic; see the spec, section 1). Copy `iasToMach`, `tasOf`; the roll-law numbers; the `sanitize` idea; the `mem(s)` `WeakMap` pattern from `lib/autoflight.js` for per-run memory. |
| `src/labs/pfd/components/pfd/Pfd.svelte` and siblings, `lib/layout.js`, `lib/schema.js` | **Imported unchanged** as the cockpit PFD. Do not edit them. `Pfd.svelte` props: `{ s, explain?, highlight?, onpart?, label?, bands?, blank? }`. |
| `src/labs/pfd/App.svelte`, `pfd.css`, `i18n.js` | Page shell conventions: `detectLang`, head metadata from `seo`, toast, lazy feedback, footer disclaimer, header buttons. This page's layout is different (a full-window stage), so copy only what applies. |
| `src/labs/pfd/components/Controls.svelte` | The pointer-capture drag pad (for the touch stick) and the arrow-key ramp rates. |
| `src/labs/pfd/components/Exterior3d.svelte`, `view3d/exterior.js`, `view3d/pose.js` | Lazy 3D loading, retry, render gating (open + on screen + tab visible), resize, `webglcontextlost`, dispose with `forceContextLoss`, `?debug3d` hooks; `poseFrom`, `rotate`, `toBody`, `cameraOffset` and the axis conventions. |
| `src/labs/pfd/lib/maneuvers.js`, `maneuver.svelte.js`, `components/ManeuverBar.svelte` | Grade letters, tips per fault, best-grade storage, the instructor-as-test-pilot idea, the debrief layout. |
| `src/labs/shared/three/aircraft.js` | `buildA320(THREE)`, `setControls(model, { aileron, elevator, flaps, gear })`, `FLAP_DEG`. Task 3.3 adds spoiler and reverser nodes. |
| `src/labs/shared/three/ground-grid.js`, `motion.js` | The fragment-shader line technique (`fwidth`), fog uniforms; `damp`, `easeInOut`, `lerp3`, `angleDelta`, `lerpAngle`. |
| `src/labs/shared/three/cockpit.js` | Dimensions only (glareshield and panel position in the aircraft model frame). |
| `src/labs/shared/feedback/feedback-panel.js` | `mountFeedback({ key })`. |
| `labs/pfd-trainer/index.html`, `src/seo.js`, `scripts/localize-heads.mjs`, `public/sitemap.xml`, `vercel.json`, `../vercel.json`, `vite.config.js`, `src/App.svelte` (`copy.labs`) | Everything a new lab touches for routing and SEO (Task 1.1). |
| `docs/superpowers/plans/2026-12-24-c172-simulator.md` | A sibling lab planned at the same time. Read its "Contracts" for `src/labs/shared/maneuvers/run.js`; see "Coordination with the C172 simulator" below. Do not edit it. |

Not reused: `src/labs/shared/intro/` (no fly-in in the MVP), `src/labs/shared/three/c172-panel.js`,
`src/labs/pfd/lib/autoflight.js` (bound to the kinematic model).

### Verifying in a browser

- Dev server for interaction; **build + preview for anything English, SEO or size-related**.
- Smoke tests may use any headless Chromium or Chrome (a globally installed Playwright with the system Chrome works;
  do not add either to `package.json`; keep smoke scripts out of the repository). Headless Chrome provides WebGL 2
  through a software rasteriser: use it for **functional** checks only, never for frame rates.
- Debug parameters (all optional, all implemented in Task 1.1 / 2.1):

  | Parameter | Effect |
  |---|---|
  | `?debug` | Performance overlay; `window.__ldg()` → JSON-safe `{ mode, scenario, state: {…LdgState subset}, perf: { fps, frameP50, frameP95, simMs, calls, triangles, textures, geometries, pixelRatio, tier }, input: { devices, lastActions }, replay: { frames, duration, events } }` |
  | `?debug3d=nowebgl` | Forces the no-WebGL path (instrument-only mode) |
  | `?scenario=<id>&seed=<n>` | Starts in that scenario with that wind seed |
  | `?autopilot=1` | The reference pilot flies (used to reach the debrief in a smoke test) |
  | `?rate=<1…8>` | Simulation steps per real step (time acceleration for smoke tests; the replay still records sim time) |
  | `?quality=low\|med\|high` | Fixes the quality tier (no adaptation) |

- A fake controller for smoke tests: before the page scripts run, replace `navigator.getGamepads` with a function
  returning one object `{ id: 'Fake (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp,
  axes: [0, 0, 0, 0], buttons: Array(17) of { pressed, touched, value } }` and dispatch `gamepadconnected`.
- Check at 1280×800, 1920×1080, 844×390 (landscape phone) and 390×844 (portrait phone), keyboard only, with the fake
  controller, with touch emulation, and with `prefers-reduced-motion: reduce`.
- Frame-rate numbers come only from the two real reference devices (a mid-range phone and an integrated-GPU
  laptop; the owner names them, see "Open questions").

### Done means

| Phase | Done when |
|---|---|
| 0 Spike | The go/no-go criteria G1–G5 below are measured and reported; the owner or the person running the session decides go / adjust / stop. Nothing is linked from the site. |
| 1 Foundations | `npm run build` passes; both URLs serve the briefing screen with the right head in each language; `check-ldg.mjs`, `check-ldg-input.mjs`, `check-ldg-world.mjs` pass; a standard gamepad, keyboard and touch all move the aircraft in the Phase 0 scene through the shared input layer. |
| 2 Cockpit | A complete landing can be flown in the cockpit view in immersive mode with PFD dock, status strip, aids, lights, PAPI, audio and captions, on desktop and on a phone; context loss and no-WebGL paths work. |
| 3 Replay and debrief | Every landing ends in a debrief with grade, table, plots and tips; the replay plays from every camera with timeline, markers and slow motion; `check-ldg-replay.mjs` passes. |
| 4 Teaching and integration | Three scenarios, assists, "Show me", settings, bindings and calibration, guide and glossary, progress storage; all six checks + `npm run build` pass; links added everywhere listed; budgets measured and met; `AGENTS.md` updated. **This is the MVP.** |
| 5 Later | Listed, not planned in detail. |

## Contracts

All paths below are relative to `landing-page-svelte/`.

### URLs, names, SEO

- Routes: `/labs/landing-trainer/`, `/en/labs/landing-trainer/`. Vite input key `ldg`. Folder `src/labs/ldg/`.
- `seo.ldg` in `src/seo.js` (same seven fields as the other entries):

| Field | es | en |
|---|---|---|
| `title` | `Simulador de aterrizaje A320 \| Qub-its Labs` | `A320 Landing Simulator \| Qub-its Labs` |
| `description` | `Simulador gratuito de aterrizaje del Airbus A320 en el navegador: vuela la aproximación desde la cabina a pantalla completa con teclado, mando o joystick, haz la recogida y la toma, y revisa la repetición desde fuera con tu puntuación.` | `Free Airbus A320 landing simulator in the browser: fly the approach from the cockpit in full screen with keyboard, gamepad or joystick, flare and touch down, then review the replay from outside with your score.` |
| `ogDescription` | `Aterriza un A320 desde la cabina, con mando o teclado, y mira la repetición con tu puntuación.` | `Land an A320 from the cockpit, with a gamepad or keyboard, and watch the replay with your score.` |
| `url` | `${siteUrl}/labs/landing-trainer/` | `${siteUrl}/en/labs/landing-trainer/` |
| `lang` / `ogLocale` / `imageAlt` | `es` / `es_ES` / `Logo de Qub-its` | `en` / `en_US` / `Qub-its logo` |

- JSON-LD in the entry HTML: the PFD entry's graph with `@id` `…/labs/landing-trainer/#app`, `name` "Simulador de
  aterrizaje A320", breadcrumb item 3 the same; the English names set by `localize-heads.mjs` are "A320 Landing
  Simulator".
- Entry HTML `viewport`: `width=device-width, initial-scale=1, viewport-fit=cover`.
- Home page `copy.labs` item — ES: `['Landing Simulator', 'Simulador de vuelo', 'Aterriza un A320 desde la cabina
  a pantalla completa, con mando o teclado, y revisa la toma desde fuera.', '/labs/landing-trainer/']`; EN:
  `['Landing Simulator', 'Flight simulator', 'Land an A320 from the cockpit in full screen, with a gamepad or
  keyboard, and review the touchdown from outside.', '/labs/landing-trainer/']`. Append after the existing items.
- Disclaimer — ES: `Datos ficticios. Este simulador no sirve para instrucción de vuelo real y no está afiliado a
  Airbus ni a ningún fabricante. “A320” se usa solo como referencia nominativa.` EN: `Fictional data. This
  simulator is not for real flight training and is not affiliated with Airbus or any manufacturer. “A320” is used
  only as a nominative reference.`

### Every place a link or entry must be added (Tasks 1.1 and 4.6)

| File | Change |
|---|---|
| `labs/landing-trainer/index.html` | new entry (copy `labs/pfd-trainer/index.html`, replace texts, URLs, JSON-LD, script `src="/src/labs/ldg/main.js"`) |
| `vite.config.js` | `ldg: resolve(import.meta.dirname, 'labs/landing-trainer/index.html')` in `rollupOptions.input`; update the comment |
| `src/seo.js` | `ldg: { es, en }` |
| `scripts/localize-heads.mjs` | a block like the `pfd` one writing `en/labs/landing-trainer/index.html` |
| `src/App.svelte` | the `copy.labs` item in both languages |
| `public/sitemap.xml` | two `<url>` blocks (ES and EN) with the three `xhtml:link` alternates, `lastmod` = the day of the change |
| `../vercel.json` (repository root) | redirects `/labs/landing-trainer` → `/labs/landing-trainer/` and `/en/labs/landing-trainer` → `/en/labs/landing-trainer/` |
| `vercel.json` (`landing-page-svelte/`) | three rewrites (`/labs/landing-trainer`, `/en/labs/landing-trainer`, `/en/labs/landing-trainer/`) placed before the `/en/(.*)` catch-all |
| `src/labs/pfd/i18n.js`, `src/labs/pfd/App.svelte` | header link "Aterrizaje →" / "Landing →" (`/labs/landing-trainer/`, `/en/labs/landing-trainer/`) next to "MCDU →"; footer link "Aterriza el A320 →" / "Land the A320 →" |
| this page's header | "PFD →", "MCDU →", language switch, "← Qub-its" (`/#labs`, `/en/#labs`) |
| `../AGENTS.md` | a "Landing Simulator" section in the style of the others; add the entry to the multi-page note under "Stack Notes" |

### Storage keys

| Key | Value |
|---|---|
| `qubits.ldg.progress.v1` | `{ [scenarioId]: { grade: 'A'\|'B'\|'C'\|'D', score: number, sink: number, n: number } }` (best result, attempts) |
| `qubits.ldg.settings.v1` | `{ assists: { rudder: true, athr: true, aids: true, autobrake: true, slow: false }, quality: 'auto'\|'low'\|'med'\|'high', fov: 50, motion: 1\|0.5\|0, horizonLock: false, audio: { on: true, volume: 0.8, voice: false }, mouseYoke: false, portraitOk: false }` (defaults shown; `motion` defaults to 0 under `prefers-reduced-motion`) |
| `qubits.input.v1` | `{ v: 1, devices: { [gamepadId]: { preset: 'standard'\|'custom', axes: { [index]: { action, invert, rest, min, max, deadzone, expo } }, buttons: { [index]: action } } }, keys: { [code]: action }, curves: { deadzone: 0.08, expo: 0.35, trigger: 0.05 } }` (overrides only; defaults come from `bindings.js`). Shared with other labs. |

Unknown ids and invalid values are dropped on load. Replays are kept in memory only.

### Units and axes

- **Public state:** degrees, knots, feet, ft/min for flight values; **metres and m/s for position and velocity**.
  Pitch + nose up, bank + right wing down, headings 0–359 (variation 0), stick `pitch` + = pull, `roll` + = right,
  `rudder` + = right pedal, sideslip `slip` + = relative wind from the right.
- **World:** `x` east, `y` north, in metres **from the landing threshold of the active runway**; `h` = height of
  the centre of gravity above the runway surface, metres. (Same horizontal convention as the C172 plan.)
- **Runway frame:** `along` = metres past the threshold along the runway; `cross` = metres right of the centre line.
- **three.js world** (as `src/labs/pfd/view3d/pose.js`): y up, −z north, +x east; `three = (x, h, −y)`; body
  Euler order `'YXZ'`, yaw = −hdg, pitch = +pitch, roll = −bank.
- **Body frame for offsets** (gear, eye, tail): `[fwd, right, down]` in metres from the centre of gravity.

### `src/labs/ldg/lib/aircraft-a320.js` (the only place numbers live)

Conf.: V = from an opened source, S = search summary, M = memory, T = tunable starting value from the prototype.
Keep check bands wide where a value is S, M or T.

```js
export const G = 9.80665, RHO0 = 1.225, KT = 0.514444, FT = 0.3048, MS_TO_FPM = 196.8504;
export const FLAPS = ['0', '1', '2', '3', 'FULL'];
export const AC = {
  id: 'a320', massKg: 64000, wingM2: 122.4, spanM: 33.9,           // V (JSBSim A320.xml, converted)
  Ixx: 1.28e6, Iyy: 3.78e6, Izz: 4.88e6,                           // kg·m², V (same file, converted)
  clAlpha: 0.09,                                                   // per degree, T
  alpha0:  { '0': -1.5, '1': -5.5, '2': -8.5, '3': -10.5, FULL: -12.4 },   // deg, T (FULL gives +2.8° pitch on a 3° path at 139 kt)
  vls:     { '0': 180,  '1': 155,  '2': 145,  '3': 139,   FULL: 134 },     // kt at 64 t; 3 and FULL S, others M
  vfe:     { '0': 350,  '1': 230,  '2': 200,  '3': 185,   FULL: 177 },     // kt, M
  cd0: 0.022, cdFlap: { '0': 0, '1': 0.012, '2': 0.030, '3': 0.045, FULL: 0.066 }, cdGear: 0.020, cdSpoiler: 0.060, kInduced: 0.0447, // T
  cyBeta: -0.9,                                                    // per radian, T
  spoilerLiftLoss: 0.6,                                            // share of lift removed at full ground spoilers, T
  thrustMaxN: 236000, thrustLapseMs: 400, idleFlight: 0.055, idleGround: 0.04, // thrust = max·thr·(1 − V/lapse); M / T
  spoolTau: 1.8, spoolTauLow: 3.5, spoolLowBelow: 0.2,             // s; slower from idle, T
  reverseMax: 0.38, reverseDeployS: 1.5,                           // share of thrustMaxN at full reverse, T
  flapStepS: 6, gearTravelS: 10, spoilerTravelS: 0.8, brakeLagS: 0.3,
  // pitch / roll / yaw response
  tauQ: 0.3, tauP: 0.25, tauR: 0.5, tauBeta: 1.2, betaMaxDeg: 15,
  rollRate: 15, bankHold: 33, bankMax: 67,                         // deg/s, deg (as the PFD trainer)
  nzUp: 1.5, nzDown: 1.0, nzMaxFlaps: 2.0,                         // load-factor change at full stick
  flareRate: 5, groundPitchRate: 3, groundQbarRef: 2500,           // deg/s at full stick; Pa
  flareBiasFromFt: 30, flareArmFt: 50, flareBiasTargetDeg: -2, flareBiasS: 8,   // S
  // landing gear: body offsets [fwd, right, down] m; k N/m; c N·s/m
  gear: {
    n: { at: [12.09, 0, 2.49],  k: 1.46e6, c: 7.3e4,  steer: true,  brake: false },   // V
    l: { at: [-1.2, -3.67, 2.59], k: 2.19e6, c: 1.75e5, steer: false, brake: true },  // V except fwd (file: −0.42; −1.2 gives ≈ 9 % nose load, T)
    r: { at: [-1.2,  3.67, 2.59], k: 2.19e6, c: 1.75e5, steer: false, brake: true },
  },
  strokeM: 0.45, bottomK: 10,                                      // beyond the stroke the spring is 10× stiffer, M
  tail: [-15.2, 0, -0.76],                                         // derived so that it touches at 13.5° (gear extended) and 11.7° (0.45 m compressed), S
  wingDownM: 1.2,                                                  // wing reference below the centre of gravity (ground effect), T
  eye: [14.55, -0.53, -1.25],                                      // left seat, T (from shared/three/cockpit.js dimensions)
  nwsMaxDeg: 6, nwsFullBelowKt: 40, nwsZeroAboveKt: 130,           // M
  rudderCn: 0.10, cnBeta: 0.12,                                    // ground yaw: per unit rudder, per radian; T
};
export const TYRE = { roll: 0.02, brakeDry: 0.55, brakeWet: 0.30, sideDry: 0.70, sideWet: 0.40, satDeg: 6 };   // roll V, rest T
export const AUTOBRAKE = { OFF: 0, LO: 2.0, MED: 3.0 };            // m/s²; V (community documentation); delay after spoilers 2 s
export const GROUND_EFFECT = { liftGain: 0.08 };                   // T
```

Derived, not stored: `clMax(flap) = 2·m·G / (RHO0·wingM2·(vls[flap]/1.23·KT)²)` (2.67 for FULL);
`vapp = vls + 5 + clamp(headwind/3, 0, 15)`; alpha-max = `clMax/clAlpha + alpha0`; alpha protection at
`0.92·clMax`.

### `src/labs/ldg/lib/schema.js`

```js
/**
 * @typedef {object} LdgState
 * @property {number} t  @property {boolean} paused  @property {string} scenario  @property {number} seed
 * // motion (SI + degrees)
 * @property {number} x @property {number} y @property {number} h           m (h = centre of gravity above the runway)
 * @property {number} vx @property {number} vy @property {number} vz        m/s, earth frame (vz + = up)
 * @property {number} pitch @property {number} bank @property {number} hdg  deg
 * @property {number} q @property {number} p @property {number} r           deg/s (pitch, bank, heading rates)
 * // derived every step (display units)
 * @property {number} ias @property {number} tas @property {number} gs      kt
 * @property {number} vs            ft/min (+ up)
 * @property {number} alt           ft above mean sea level (runway elevation + wheel height)
 * @property {number} radioAlt      ft, lowest main wheel above the runway, 0 on the ground (never null here)
 * @property {number} fpa @property {number} track @property {number} aoa @property {number} slip   deg
 * @property {number} nz            load factor, g
 * @property {number} along @property {number} cross                        m, runway frame
 * @property {number} locDev @property {number} gsDev                       dots, −2…2 (+ = beam is right / above)
 * @property {number} iasTrend      kt, predicted change in 10 s
 * // controls as applied this step
 * @property {{pitch: number, roll: number}} stick   −1…1
 * @property {number} rudder        −1…1 (the pilot's, or the assist's)
 * @property {number} lever         0…1 (0 idle, 0.8 climb detent, 1 TOGA)
 * @property {boolean} reverseSel
 * @property {{l: number, r: number}} brake          0…1 pedals
 * // systems
 * @property {number} thr           0…1 forward thrust fraction (actual)
 * @property {number} rev           0…1 reverser deployment × reverse thrust
 * @property {number} n1            %
 * @property {number} flapSel       0…4 index into FLAPS (lever)
 * @property {number} flaps         0…4 actual, fractional while moving
 * @property {boolean} gearSel      true = down
 * @property {number} gear          0…1 (1 = down and locked)
 * @property {boolean} spoilersArmed @property {number} spoilers            0…1
 * @property {'OFF'|'LO'|'MED'} autobrake @property {boolean} autobrakeOn   armed mode / currently braking
 * @property {{on: boolean, target: number}} athr                           autothrust speed hold, kt
 * @property {'normal'|'flare'|'ground'} law
 * @property {{n: {c: number, load: number}, l: {c: number, load: number}, r: {c: number, load: number}}} legs   compression m, load N
 * @property {{n: boolean, l: boolean, r: boolean}} wow                     weight on wheels
 * @property {boolean} onGround     any main leg loaded
 * @property {{dir: number, kt: number, gust: number}} wind                 scenario wind: from-direction, mean, gust amplitude
 * @property {{x: number, y: number, z: number}} windNow                    m/s at the aircraft, this step
 * @property {{vls: number, vapp: number, vmax: number, vaProt: number, vaMax: number}} speeds   kt
 * @property {{rudder: boolean}} assist                                     copied from the settings by the store
 * @property {{lowEnergy: boolean, flapOverspeed: boolean, pitchLimit: boolean}} warn
 * @property {null|Touchdown} touchdown     first main-gear contact of this run (see shared/flight/touchdown.js)
 * @property {number} bounces
 * @property {null|'landed'|'goAround'|'crash'|'tailStrike'|'offRunway'|'overrun'} outcome   set → the store ends the run
 */
/** @returns {LdgState} on the 3° path 1.5 NM out, 139 kt, flaps FULL, gear down, trimmed */
export function createInitialState() {}
```

Per-run memory that is not part of the contract (flare memory, integrators, gust filter states, previous values)
lives in a `WeakMap` keyed by the state object (`mem(s)`).

### `src/labs/ldg/lib/sim.js` and `laws.js`

```js
// sim.js
export const DT = 1 / 120;
export function step(s, dt) {}                 // advance in place; no-op when s.paused or s.outcome; dt clamped to 1/30
export function setStick(s, pitch, roll) {}
export function setRudder(s, v) {}             // ignored while s.assist.rudder
export function setLever(s, v) {}              // 0…1; moving it to 0 or 1 turns s.athr.on off
export function setReverse(s, on) {}           // accepted only with s.onGround and lever 0
export function setBrakes(s, l, r) {}          // any pedal > 0.1 cancels the autobrake
export function setFlaps(s, index) {}          // always accepted; overspeed is flagged in s.warn
export function setGear(s, down) {}            // retraction refused on the ground
export function armSpoilers(s, armed) {}
export function setAutobrake(s, mode) {}
export function setAthr(s, on) {}
export function refresh(s) {}                  // recompute every derived field after writing the state by hand
/** Equilibrium on a path: sets pitch, thr, lever (and athr.target) for (ias, fpa) with the current flaps and gear. */
export function trimFor(s, { ias, fpa = -3 }) {}
export const phys = { clMax, liftN, dragN, thrustN, wheelHeights };   // helpers for checks and the pilot
// laws.js (pure functions of the state and its memory; called by step)
export function pitchLaw(s, m, air) {}         // → pitch-rate command, deg/s; sets s.law
export function rollLaw(s, m, air) {}          // → bank-rate command, deg/s
export function yawLaw(s, m, air) {}           // → heading-rate command in flight, deg/s
export function autothrust(s, m, dt) {}        // → thrust fraction command when s.athr.on
export function groundSystems(s, m, dt) {}     // ground spoilers, autobrake, reverser gating
```

### `src/labs/ldg/lib/scenarios.js`

`SCENARIO_LIST: { id, level, name: {es, en}, mvp: boolean }[]` and `applyScenario(s, id, seed = 1)` (deep-assigns in
place, clears `touchdown`, `outcome`, `bounces`, memory; ends with `trimFor` and `refresh`). Each scenario also
exposes `env: { time: 'day'|'dusk'|'night', visM: number, cloudBaseFt: number|null }` through
`scenarioEnv(id)`.

| id | Start | Wind | Environment | Defaults | MVP |
|---|---|---|---|---|---|
| `final15` | 1.5 NM (2,778 m) before the threshold on the 3° path (wheels ≈ 545 ft), on the centre line, 139 kt, flaps FULL, gear down | calm | day, 10 km | autothrust on, spoilers armed, autobrake MED, aids on | yes |
| `final3` | 3 NM (5,556 m), wheels ≈ 1,020 ft, 140 kt | 070°/6 kt (headwind) | day, 10 km | as above | yes |
| `xwind10` | 3 NM, crabbed on the centre line | 160°/10 kt (from the right, pure crosswind) | day, 10 km | as above; the briefing suggests switching the rudder assist off | yes |
| `manual5` | 5 NM, autothrust off | 070°/8 kt | day | | later |
| `gusty` | 3 NM | 090°/15 kt gust 8 | dusk | | later |
| `xwind20` | 3 NM | 160°/20 kt gust 5 | day | | later |
| `lowvis` | 4 NM | calm | day, 1,200 m, cloud base 300 ft | | later |
| `night` | 3 NM | 050°/5 kt | night, 10 km | | later |
| `unstable` | 2 NM, 300 ft high, 155 kt | calm | day | | later |
| `config8` | 8 NM, 2,500 ft, flaps 2, gear up, 180 kt | 070°/5 kt | day | | later |

### `src/labs/ldg/lib/pfd-adapter.js`

```js
/** Writes into `out` (created once with createPfdView()) the object Pfd.svelte reads. No allocation. */
export function createPfdView() {}     // a FlightState-shaped object from src/labs/pfd/lib/schema.js createInitialState()
export function toPfdState(s, out) {}
```

Mapping: `pitch, bank, ias, iasTrend, vs, hdg, track, alt` copied; `mach = 0.2`; `radioAlt = s.radioAlt > 2500 ?
null : s.radioAlt`; `groundElev = RUNWAY elevation`; `simTime = s.t`; `baro = { std: false, hpa: 1013 }`;
`speeds = { vls, vaProt, vaMax, vmax, greenDot: null, s: null, f: null, v1: null }`;
`fcu = { spd: s.athr.target, spdManaged: false, spdIsMach: false, mach: 0.2, hdg: runway heading, hdgManaged: false,
alt: 3000 }`; `fma`: column 1 `SPEED` when autothrust holds speed, `MAN TOGA` at lever 1, otherwise `''`; columns
2–4 empty; engagement `athr: 'A/THR'` when on; `changedAt` updated when a value changes; `ils = { visible: true,
loc: s.locDev, gs: s.gsDev, ident: 'IMRC', freq: '109.30', course: 70 }`; `fd.show = false`.

### `src/labs/shared/flight/` (pure)

```js
// atmosphere.js
export function sigma(altFt) {}                 // ISA density ratio
export function tasFromIas(iasKt, altFt) {}     // low-speed: ias / sqrt(sigma)
// wind.js
export function createWind({ dir, kt, gust = 0, seed = 1 }) {}   // → { at(out, hM, t, dt) } writes {x, y, z} m/s into out
//   mean wind scaled by (max(h, 3) / 10)^0.14 below 300 m, constant above; gusts: two first-order filters (τ = 2 s
//   along, 1.5 s across) driven by a seeded generator (mulberry32), amplitude = gust; vertical gust = 0.3 × along.
// gear.js
/** One leg for one step. Writes leg.c (compression m), leg.load (N) and returns nothing; adds to the accumulators. */
export function legForce(leg, def, ctx, acc) {}
//   ctx = { h, pitch, bank, hdg (rad inside), vx, vy, vz, q, p, r, steerDeg, brake, mu: {roll, brake, side, satDeg} }
//   acc = { fx, fy, fz (earth, N), mPitch, mRoll, mYaw (N·m, body) }
// touchdown.js
/** @typedef {{ t, vs, ias, gs, pitch, bank, crab, cross, along, g, drift, kind }} Touchdown
 *  vs = sink rate at first main-gear contact as a POSITIVE number of ft/min; crab = heading − ground track, deg;
 *  cross = m right of the centre line; along = m past the threshold; g = peak load factor in the following second;
 *  drift = sideways ground speed, kt; kind = 'smooth'|'firm'|'hard'|'crash' from `bands` */
export function classifySink(vs, bands /* { smooth, firm, hard } */) {}
export function makeTouchdown(sample, runwayFrame, bands) {}
```

### `src/labs/shared/world/runway.js` (pure)

```js
/** @typedef {{ id, hdg, lengthM, widthM, aimM, elevFt, gpDeg, ils?: {ident, freq, course} }} Runway  threshold at (0, 0) */
export const SQ07 = { airport: { id: 'SQ07', name: 'PUNTA CORAL' },
  runway: { id: '07', hdg: 70, lengthM: 2800, widthM: 45, aimM: 400, elevFt: 0, gpDeg: 3, ils: { ident: 'IMRC', freq: '109.30', course: 70 } } };
export function runwayFrame(rw, x, y, out) {}       // → out.along, out.cross
export function fromRunway(rw, along, cross, out) {} // → out.x, out.y
export function onRunway(rw, along, cross, marginM = 0) {}
/** Angle of the eye above the aiming point minus the glide path, deg; null when past the aiming point. */
export function glidepathDev(rw, along, heightM) {}
/** ILS deviations in dots, clamped to ±2: localizer 1.25°/dot measured from the far end of the runway,
 *  glideslope 0.35°/dot measured from the aiming point. + = beam is right / above. */
export function ilsDeviation(rw, along, cross, heightM, out) {}   // → out.loc, out.gs
/** Four PAPI units for a 3° path: unit angles gp − 0.50, gp − 0.17, gp + 0.17, gp + 0.50 (2.50 / 2.83 / 3.17 / 3.50).
 *  @returns number of WHITE lights seen from that eye position, 0…4 (2 = on path). */
export function papiState(rw, along, heightM) {}
/** Everything the runway shader and the light builder need, in runway metres. The values shown are for SQ07; they are
 *  DERIVED from `rw`, never fixed: designation from id, aim and PAPI from aimM, stripes from widthM (12 at 45 m, 8 at
 *  30 m), marking widths and offsets scaled by widthM / 45, touchdown-zone pairs only up to lengthM / 2 − 270.
 *  The C172 lab passes a 1,585 × 30 m runway with aimM 300. */
export function runwayLayout(rw) {}
// → { length, width, threshold: {from: 6, len: 30, stripes: 12}, designation: {text: '07', at: 48, height: 18},
//     centre: {from: 78, stripe: 30, gap: 20}, aim: {at: 400, len: 45, width: 10, offset: 9},
//     tdz: [{at: 150, pairs: 3}, {at: 300, pairs: 2}, {at: 600, pairs: 2}, {at: 750, pairs: 1}, {at: 900, pairs: 1}] (len 22.5, width 3),
//     side: {width: 0.9}, rubber: {from: 250, to: 800},
//     papi: [{along: 400, cross: -(width/2 + 15 + 9·i)} for i 0…3],
//     lights: { edge: [...], centre: [...], tdz: [...], threshold: [...], end: [...], approach: [...] } }  each {along, cross, color, dir}
```

### `src/labs/shared/input/`

Action ids (`actions.js`, frozen; `kind`: `axis` −1…1, `level` 0…1, `hold` (true while held), `press` (edge)):

| Kind | Ids |
|---|---|
| axis | `pitch`, `roll`, `yaw`, `lookX`, `lookY`, `throttleRate`, `replayScrub` |
| level | `throttleAxis` (absolute lever from a throttle device; `null` when no such device is bound), `brakeL`, `brakeR` |
| hold | `throttleUp`, `throttleDown`, `reverse`, `brake`, `trimUp`, `trimDown`, `speedbrake` |
| press | `throttleIdle`, `toga`, `flapsDown`, `flapsUp`, `gearToggle`, `spoilersArm`, `autobrakeCycle`, `athrToggle`, `apDisconnect`, `viewCycle`, `viewReset`, `aidsToggle`, `pause`, `reset`, `replayToggle`, `mute`, `mouseYoke`, `replayPlay`, `replayPrevEvent`, `replayNextEvent`, `replaySlower`, `replayFaster`, `replayExit`, `camera1` … `camera6` |

```js
// curves.js (pure)
export function deadzone(v, dz) {}                  // rescaled so |out| still reaches 1
export function radialDeadzone(x, y, dz, out) {}    // → out.x, out.y
export function expo(v, e) {}                       // (1 − e)·v + e·v³
export function normalizeAxis(raw, calib) {}        // calib = { rest, min, max, invert }; rest ≈ −1 → unipolar 0…1
// bindings.js (pure)
/** Another lab passes a profile: { keys?, axes?, buttons? } merged over the defaults below (e.g. the C172 lab puts trim on
 *  buttons 14 / 15). Order: defaults < profile < stored overrides. Actions a lab does not use are simply ignored by it. */
export const DEFAULT_KEYS;                          // { [event.code + modifiers]: action } per the table below
export const STANDARD_GAMEPAD;                      // { axes: {...}, buttons: {...} } per the table below
export function mergeBindings(defaults, stored) {}  // stored = the qubits.input.v1 object (validated)
/** snapshot = { keys: Set<string>, pads: [{ id, mapping, axes: number[], buttons: {pressed, value}[] }], pointer: { stickX, stickY, lookX, lookY, lever, rudder, buttons: Set<string> }, t }
 *  Writes into `frame`: frame.axes[action], frame.level[action], frame.hold[action] (booleans), frame.pressed (array of action ids, edges since the previous call). */
export function resolve(bindings, snapshot, prev, frame) {}
export function loadStored(storage) {} export function saveStored(obj, storage) {}
// gamepad.js / keyboard.js / pointer.js (DOM): fill the snapshot. gamepad.js takes `getGamepads` as a parameter (tests).
// input.js (DOM facade)
export function createInput({ target, profile = {}, getGamepads = () => navigator.getGamepads?.() ?? [] }) {}
// → { poll(nowMs) → frame, devices() → [{ id, mapping, kind: 'standard'|'other', axes, buttons }],
//     capture(cb) → cancel   (next moved axis or pressed button/key: cb({ device, type: 'axis'|'button'|'key', index|code })),
//     bindings, setBinding(...), resetBindings(), pointerState (written by on-screen controls), onchange(fn), destroy() }
```

Rules: poll once per animation frame, before stepping; key bindings by `event.code`; ignore keys while an
`input`, `textarea`, `select` or content-editable element has focus, and with Ctrl / Meta / Alt; release
everything on `blur` and `visibilitychange`; combine sources per action by the largest magnitude; a disconnected
pad that was in use emits `pause`. Keyboard axes ramp at 2.4 /s toward ±1 and 8 /s back to 0. `throttleUp` /
`throttleDown` move the lever at 0.35 /s (a tap shorter than 150 ms = 0.05).

Default bindings (R = required in the MVP, O = optional or later):

| Action | | Standard gamepad | Keyboard (`event.code`) | Mouse | Touch |
|---|---|---|---|---|---|
| `pitch` (+ pull) | R | axis 1 (down = +) | `ArrowDown` + / `ArrowUp` − | mouse-yoke Y | left stick pad Y |
| `roll` (+ right) | R | axis 0 | `ArrowRight` + / `ArrowLeft` − | mouse-yoke X | left stick pad X |
| `yaw` (+ right) | R | button 7 value − button 6 value | `KeyE` + / `KeyQ` − | — | bottom slider (springs back) |
| `throttleUp` / `throttleDown` | R | button 5 / button 4 | `KeyA` / `KeyZ` | wheel up / down | right lever |
| `throttleIdle` | R | button 4 double-tap (< 300 ms) | `Shift+KeyZ` | — | lever to the bottom |
| `reverse` | R | button 4 held while on the ground at idle | `KeyX` | — | hold "REV" |
| `toga` | R | button 3 | `Shift+KeyA` | — | "TOGA" |
| `flapsDown` / `flapsUp` | R | button 13 / button 12 | `KeyF` / `KeyR` | — | stepper |
| `gearToggle` | R | button 14 | `KeyG` | — | button |
| `spoilersArm` | R | button 2 | `KeyV` | — | button |
| `speedbrake` | O | button 2 held > 0.5 s | `Shift+KeyV` | — | — |
| `brake` | R | button 0 | `KeyB` | — | hold button |
| `brakeL` / `brakeR` | O | — (alternative preset: buttons 6 / 7, with `yaw` on axis 2) | `Comma` / `Period` | — | — |
| `autobrakeCycle` | R | button 1 | `KeyK` | — | button |
| `athrToggle` | R | button 15 | `KeyT` | — | button |
| `apDisconnect` | O | — | `Backspace` | — | — |
| `trimUp` / `trimDown` | not used by this aircraft | — | `KeyS` / `KeyW` | — | — |
| `lookX` / `lookY` | R | axes 2 / 3 | `Shift+Arrow…` | drag on the view | drag on the view |
| `viewReset` | R | button 11 | `Backquote` | double click | double tap |
| `viewCycle` | R | button 8 | `KeyC` | — | button |
| `aidsToggle` | R | button 10 | `KeyH` | — | button |
| `pause` | R | button 9 | `KeyP`, `Escape` | — | button |
| `reset` | R | buttons 8 + 9 held 1 s | `Shift+KeyR` | — | menu |
| `replayToggle` | R | button 0 (debrief) | `Enter` (debrief) | button | button |
| `mute` | R | — | `KeyM` | button | button |
| `mouseYoke` | O | — | `KeyY` | click the view | — |
| replay context | R | `replayPlay` 0; `replayScrub` axis 0; `replayPrevEvent` / `replayNextEvent` 14 / 15; `replaySlower` / `replayFaster` 4 / 5; `viewCycle` 8; `replayExit` 1 | `Space`; `ArrowLeft` / `ArrowRight` (±1 s); `Comma` / `Period`; `BracketLeft` / `BracketRight`; `Digit1`–`Digit6` (`camera1`…`camera6`); `Escape` | timeline | timeline |

Non-standard devices (`mapping !== 'standard'`): no default bindings; the Bindings screen binds each action by
moving the control and calibrates each axis (rest, minimum, maximum; a rest near −1 marks a unipolar axis such as a
throttle or a trigger). Several devices can be bound at once (stick + throttle + pedals).

### `src/labs/shared/replay/recorder.js` (pure)

```js
export const LDG_FIELDS = ['t', 'x', 'y', 'h', 'pitch', 'bank', 'hdg', 'ias', 'gs', 'vs', 'stickPitch', 'stickRoll',
  'rudder', 'lever', 'thr', 'rev', 'flaps', 'gear', 'spoilers', 'brake', 'legN', 'legL', 'legR', 'nz', 'windX', 'windY'];  // 26
export function createRecorder({ fields, angles = ['hdg'], capacity = 36000 }) {}
// → { fields, stride, data: Float32Array, n, events: [{ t, id, data }], t0, t1,
//     push(row /* (out: Float32Array, offset) => void, or an array */), mark(id, t, data?),
//     indexAt(t), sample(t, out /* object keyed by field */), clear(), toJSON(meta), }
export function fromJSON(obj) {}
```

Record format (`toJSON`): `{ v: 1, kind: 'ldg-replay', aircraft: 'a320', scenario, seed, fields: string[], angles:
string[], n: number, frames: string /* base64 of the little-endian Float32Array, n × fields.length */, events:
[{ t, id, data }], meta: { runway, wind, env, assists, date } }`. Recording policy (in the store): one frame every
4th step (30 Hz) above 200 ft radio altitude, every 2nd step (60 Hz) at or below; when full, recording stops and
the debrief says so. `sample` is linear between frames, shortest-arc for the fields in `angles`, clamped at the
ends.

Event ids (`src/labs/ldg/lib/events.js` emits them once per run, in order of occurrence): `gate1000`, `gate500`,
`ra100`, `ra50`, `ra30`, `ra20`, `ra10`, `retard` (20 ft with the lever above idle; repeats at 10 ft), `threshold`,
`flareStart` (first time below 60 ft that pitch has risen 1° above its value at 60 ft), `thrustIdle`, `touchdown`
(data = the `Touchdown` record), `bounce` (data `{ n, maxFt }`: airborne again above 1 ft), `spoilers`,
`noseDown` (data `{ vs }`), `reversers`, `brakes`, `kt60`, `stopped` (data `{ along, cross }`), `goAround`,
`tailStrike`, `offRunway`, `overrun`, `crash`.

### `src/labs/ldg/lib/scoring.js`

```js
export const BANDS = {
  sink:  { A: 180, B: 360, C: 600, crash: 840 },            // ft/min at first main contact
  g:     { A: 1.4, B: 1.75, C: 2.6 },                       // peak load factor in the first second
  along: { A: [300, 600], B: [200, 750], C: [100, 900] },   // m past the threshold (aiming point at 400)
  cross: { A: 3, B: 7.5, C: 15 },                           // m from the centre line; beyond width/2 − 3.7 → off the runway
  pitch: { A: [3, 8], B: [2, 9.5], C: [1, 11] },            // deg at touchdown
  bank:  { A: 2, B: 4, C: 7, crash: 14 },                   // deg
  crab:  { A: 3, B: 5, C: 10 },                             // deg, heading − track
  speed: { A: [-8, 3], B: [-12, 8], C: [-18, 15] },         // IAS − VAPP at touchdown, kt
  float: { A: 7, B: 10, C: 14 },                            // s from 50 ft to touchdown
  gate:  { ias: [-5, 10], sink: 1000, dots: 1, bank: 7 },   // stabilised at 500 ft (1,000 ft when the cloud base is below 1,000 ft)
  nose:  { A: 250, B: 450 },                                // nose-wheel sink, ft/min
};
export const WEIGHTS = { sink: 30, along: 15, cross: 15, pitch: 10, gate: 10, bank: 5, crab: 5, speed: 5, rollout: 5 };
export const POINTS = { A: 100, B: 80, C: 55, D: 25 };
/** @param {{ recorder, events, runway, scenario, assists }} run
 *  @returns {{ outcome, grade: 'A'|'B'|'C'|'D', score: number, categories: { [k]: { value, letter, unit } },
 *    gate: { stable: boolean, reasons: string[] }, faults: string[] /* tip ids, worst first */, stats: { stopAlong, remaining, rollM, bounces, floatS, maxBankBelow100 } }} */
export function scoreLanding(run) {}
```

Rules: `sink` takes the worse letter of the sink and g bands. `rollout`: A with no bounce, nose-wheel band A,
spoilers and (reverse or brakes) used, stopped on the runway; one letter lower per miss. Score = Σ weight × points
/ 100. Grade from the score (A ≥ 88, B ≥ 72, C ≥ 55, else D), capped at C if any category is D. Outcomes `crash`,
`tailStrike`, `offRunway`, `overrun` are grade D with score ≤ 25. A go-around after an unstable gate (or any
go-around started above 30 ft) is outcome `goAround`: grade A if the gate was unstable ("correct decision"),
otherwise ungraded ("discontinued"); the scenario restarts on final. Fault tip ids (texts ES + EN in
`content/tips.js`): `sinkHard`, `sinkFirm`, `flareLate`, `flareHigh` (ballooned: height rose after `flareStart`),
`long`, `short`, `fast`, `slow`, `float`, `offCentre`, `crabbed`, `drift`, `bankTouch`, `pitchHigh`, `flat`,
`bounce`, `noseSlam`, `noSpoilers` (lever above idle or not armed), `noReverse`, `thrustLate` (lever above idle
below 10 ft), `unstable`, `continuedUnstable`, `tailStrike`, `offRunway`, `overrun`.

### `src/labs/ldg/lib/camera.js`, `hud.js`, `quality.js` (pure)

```js
// camera.js
export function fovFor(aspect, fovV = 50) {}        // vertical FOV, widened so the horizontal FOV is never below 70°
/** Eye in the world from the state: AC.eye rotated by the attitude; look direction = body axis pitched LOOK_DOWN (6°) below, plus the look offsets. */
export function eyePose(sample, look /* {yaw, pitch} deg */, opts /* { horizonLock } */, out) {}   // → out.pos [x, y, h], out.yaw, out.pitch, out.roll (deg)
export const REPLAY_CAMERAS = ['chase', 'side', 'tower', 'wheel', 'orbit', 'top', 'cockpit'];       // camera1…camera6 = the first six
/** @returns out.pos [x, y, h], out.target [x, y, h], out.fov */
export function replayRig(id, sample, ctx /* { runway, touchdown, orbit: {yaw, pitch, dist}, lagHdg } */, out) {}
export function directorCamera(t, events) {}        // → camera id: chase → side from ra100 → wheel from ra30 to touchdown + 3 s → chase
// hud.js
/** World point → normalised screen [−1…1, −1…1] for the cockpit camera, or null when behind the eye. */
export function project(point, eye, fovV, aspect, out) {}
/** Everything the Aids overlay draws: flight-path marker, aiming bracket, horizon, PAPI text. */
export function aidsFor(sample, eye, runway, fovV, aspect, out) {}
// quality.js
export const TIERS = { low: { scale: [0.6, 1], scenery: false, lightStep: 2, pfdHz: 30 }, med: { scale: [0.75, 1.5], scenery: true, lightStep: 1, pfdHz: 60 }, high: { scale: [1, 2], scenery: true, lightStep: 1, pfdHz: 60 } };
export function initialTier({ touch, minSide, cores, renderer }) {}     // software renderer → 'low'
export function createQuality(tier, dpr) {}   // → { scale, tier, update(frameMs, dt) → boolean changed }  (thresholds: > 20 ms for 1 s → ×0.85; < 12 ms for 3 s → ×1.1; at the floor for 3 s → tier down)
```

### `src/labs/ldg/lib/flight.svelte.js` and `session.svelte.js`

```js
// flight.svelte.js — the only owner of the LdgState
export const flight;        // $state(createInitialState()), mutated in place, never reassigned
export const displayed;     // Proxy: interpolated FIELDS (interp.js), everything else from flight. Views read this.
export const pfd;           // $state(createPfdView()), refreshed from `displayed` at the tier's pfdHz
export const recorder;      // createRecorder({ fields: LDG_FIELDS })
export function start() {} export function stop() {}      // rAF loop: poll input → apply actions → up to 8 steps of DT → events → record → blend
export function resync() {}
export function loadScenario(id, seed) {}
export function onTick(fn /* (s, dt) => void */) {}       // after every step; returns unsubscribe
export function onEvent(fn /* ({ t, id, data }) => void */) {}
export function setInput(input) {}                        // the shared input facade; the store applies its frame to the sim setters
export function setPilot(on) {}                           // reference pilot flies (demo, ?autopilot=1)
export function frameSample(out) {}                       // interpolated sample for the 3D view (no allocation)
// session.svelte.js
export const session;       // $state({ mode: 'briefing'|'flying'|'paused'|'debrief'|'replay', scenario, result, immersive, replay: { t, playing, speed, camera, director } })
export function fly(scenarioId) {} export function pause() {} export function resume() {} export function restart() {}
export function finish() {}         // run ended → scoreLanding → debrief, saves the best result
export function openReplay() {} export function closeReplay() {}
export function seek(t) {} export function setSpeed(x) {} export function setCamera(id) {} export function step(frames) {}
```

`interp.js`: same exports as the PFD's (`FIELDS`, `snapshot`, `blend`) with `LINEAR = ['x', 'y', 'h', 'pitch',
'bank', 'ias', 'gs', 'vs', 'alt', 'radioAlt', 'fpa', 'aoa', 'slip', 'nz', 'along', 'cross', 'locDev', 'gsDev',
'iasTrend', 'thr', 'rev', 'n1', 'flaps', 'gear', 'spoilers', 'lever', 'rudder']`, `ANGLES = ['hdg', 'track']`.

### `src/labs/ldg/view3d/world3d.js` (the only `three` importer) and shared builders

```js
export async function createWorldView(canvas, { runway, layout, env, tier, debugFail = false }) {}
// throws Error('webgl-unavailable'); returns
// { render(sample, view) , resize(w, h, pixelRatio), setEnv(env), setTier(tier), info() → { calls, triangles, textures, geometries },
//   dispose(), onContextLost(fn) }
// view = { mode: 'cockpit', eye: {pos, yaw, pitch, roll}, fov } | { mode: 'exterior', pos, target, fov, fx: [{ t, kind, along, cross, strength }] }
```

The caller (`Stage.svelte`) owns the loop: it asks the store for the sample, computes the view with `camera.js`,
and calls `render`. `world3d.js` never reads stores. Camera-relative rendering: the world root is placed at minus
the eye position; the camera stays at the origin. Two passes in cockpit mode: world (near 2, far 60,000), then
`renderer.clearDepth()` and the deck frame (near 0.05, far 20).

Shared builders (each takes `THREE` first; none imports `three`):

| File | Export | Content |
|---|---|---|
| `src/labs/shared/three/runway.js` | `buildRunway(THREE, layout, { fog })` → `Mesh` | one quad; all markings and rubber in the fragment shader in runway metres, anti-aliased with `fwidth`; designation digits from a 5 × 7 bitmap in a uniform; `polygonOffset` against the ground |
| `src/labs/shared/three/lights.js` | `buildLights(THREE, layout)` → `Points` with `userData.update(eyeAlong, eyeHeight, env)` | one draw call; per-point colour, directionality, minimum screen size; PAPI colours from `papiState` logic in the vertex shader or from `update` |
| `src/labs/shared/three/sky.js` | `buildSky(THREE)` → `Mesh` with `userData.setEnv(env)`; `fogFor(env, eyeHeightM)` → `{ color, density }` | gradient dome, sun disc; cloud base as height-dependent fog density |
| `src/labs/shared/three/flight-deck.js` | `buildFlightDeck(THREE, o)` → `{ group, setPose }` | whole flight deck with moving controls (see "Cockpit and sound added after Phase 0"); body frame, origin at the eye |
| `src/labs/shared/three/fx.js` | `buildSmoke(THREE, max = 64)` → `InstancedMesh` with `userData.update(fx, t)` | tyre smoke for the replay |
| `src/labs/shared/three/aircraft.js` | additive: nodes `spoilerL`, `spoilerR`, `reverserL`, `reverserR`; `setControls` accepts `spoilers` (0…1), `reverse` (0…1), `rudder` (−1…1) | existing callers unaffected (new keys default to 0) |

Terrain (in `world3d.js`, using `ground-grid.js` for the airport plain): sea plane on the south side; a 128 × 128
grid of seeded value-noise hills from 3 km outward (heights 0–450 m), flat within 3 km of the runway and under the
approach path; terminal, tower (at `along` 1,400, `cross` −420, 35 m high) and four hangars as one merged mesh.

### `src/labs/shared/maneuvers/run.js`

If the file exists when Task 3.2 starts (the C172 plan creates it), import it. If it does not, create it with
exactly this contract (identical to the C172 plan's) and report that it was created here:

```js
export function deviation(s, target, axis) {}     // state − target; 'hdg' wraps to −180…180; null without a target
export function inTol(dev, tol) {}                // tol = number | { lo, hi }
export function createRun(man, { axes, sampleS = 0.2 }) {}   // → { man, samples, errors, tick(s, dt), view(s), index, ended, complete, time }
export function scoreRun(run, { tol }) {}         // → { grade, complete, time, pct, axes: {[axis]: {pct, mean, worst, phase}}, errors, tips }
export function createBestStore(key, isKnownId) {}   // → { load(storage?), save(best, id, grade, storage?) }
export const GRADES = ['A', 'B', 'C', 'D'];
```

Semantics as `src/labs/pfd/lib/maneuvers.js` (`createRun`, `scoreRun`): `tick` after every step; samples every
`sampleS`; a phase ends when `until` is true; grade from the lowest per-axis share of scored samples inside
tolerance (A ≥ 90, B ≥ 75, C ≥ 55, D below; incomplete = D), one grade lower per distinct rule error. This lab uses
it for the approach segment (axes `ias`, `gsDev`, `locDev`, `vs`, `bank`; tolerances 10 kt above / 5 below, 1 dot,
1 dot, 300 ft/min around −740, 7°) to produce the "time on speed / on path" percentages shown in the debrief.

## Flight model (Task 0.1 builds the longitudinal part, Task 1.4 completes it)

Per step (`dt` = 1/120 s). Internally radians and SI; the state is written back in its public units.

1. **Actuators.** `thr` follows the command (the lever, or the autothrust output, never below the idle fraction:
   `idleFlight` airborne, `idleGround` on the ground) with time constant `spoolTau` (`spoolTauLow` while `thr <
   spoolLowBelow` and rising). `rev` → 1 in `reverseDeployS` while `reverseSel`, else → 0. `flaps` moves toward
   `flapSel` at one index per `flapStepS`; `gear` over `gearTravelS`; `spoilers` over `spoilerTravelS`; brake
   pressure follows the pedals or the autobrake with `brakeLagS`. `n1 = 20 + 80·thr^0.75` (or reverse equivalent).
2. **Air data.** Wind `w` from `createWind().at()`. Air velocity `va = v − w`; `V = |va|`; `qbar = ½·ρ0·σ·V²`;
   body axes from `(hdg, pitch, bank)`: forward `f`, right `rt`, up `ub`. `aoa = atan2(−va·ub, va·f)`;
   `slip = asin((va·rt)/V)`. IAS = `V·√σ`.
3. **Aerodynamic forces.** Tables interpolated linearly on the fractional `flaps`. Ground-effect factor with
   `hw = max(0.5, h − wingDownM)`: `φ = (16·hw/b)² / (1 + (16·hw/b)²)`.
   `CL = min(clAlpha·(aoa − alpha0), clMax) · (1 + liftGain·(1 − φ)) · (1 − spoilerLiftLoss·spoilers)`; past
   alpha-max, `CL` falls by 25 % per degree down to half. `CD = cd0 + cdFlap + cdGear·gear + cdSpoiler·spoilers +
   kInduced·φ·CL²`. Lift `qbar·S·CL` along the unit vector perpendicular to `va` in the aircraft's plane of
   symmetry (toward `ub`); drag `qbar·S·CD` along `−va`; side force `qbar·S·cyBeta·slip` along `rt`.
4. **Thrust.** `T = thrustMaxN·thr·(1 − V/thrustLapseMs)` along `f`; reverse `−thrustMaxN·reverseMax·rev` along `f`.
5. **Control laws** (`laws.js`), producing rate commands `qc`, `pc`, `rc` in deg/s:
   - `law = 'ground'` when a main leg is loaded; else `'flare'` when `radioAlt < flareArmFt` (latched until the
     ground or until `radioAlt > 100` in a go-around); else `'normal'`.
   - **Pitch, normal:** `nzc = 1 + stick.pitch·(stick.pitch > 0 ? nzUp : nzDown)`; required
     `CLr = nzc·m·G·cos(fpa) / (cos(min(|bank|, bankHold))·qbar·S)`, capped at `0.92·clMax` (alpha protection; sets
     `warn.lowEnergy` when capped with neutral or back stick); `θT = fpa + CLr/clAlpha + alpha0`;
     `qc = (θT − pitch)/0.6 + (G·(nzc − 1)/V in deg/s)`. Released stick = the flight path is held.
   - **Pitch, flare:** on entry memorise `θ50 = pitch`. `qc = stick.pitch·flareRate − bias`, with
     `bias = (θ50 − flareBiasTargetDeg)/flareBiasS` deg/s while `radioAlt < flareBiasFromFt` and
     `pitch > flareBiasTargetDeg`, else 0. So below 30 ft a released stick lets the nose drop at about 0.6°/s and
     roughly 15 % back stick holds the attitude.
   - **Pitch, ground:** `qc = stick.pitch·groundPitchRate·min(1, qbar/groundQbarRef)`.
   - **Roll:** `pc = stick.roll·rollRate`; with neutral stick: hold the bank up to `bankHold`, beyond it return at
     up to 5°/s; never beyond `bankMax`; in flare unchanged; on the ground `pc = stick.roll·10·min(1,
     qbar/groundQbarRef)`.
   - **Yaw, airborne:** commanded sideslip `βc = −rudder·betaMaxDeg·min(1, qbar/groundQbarRef)`;
     `rc = (G·tan(bank)/V in deg/s) + (slip − βc)/tauBeta`. With the rudder assist: `rudder = 0` above 30 ft; below
     30 ft the assist aligns the heading with the runway (`rudder = clamp((rwyHdg − hdg)·0.15, −1, 1)`, signed so
     that it reduces the crab) and applies into-wind roll to keep the wings within 3° of level; on the ground it
     steers to the centre line.
6. **Landing gear** (`gear.js`, each of the three legs, scaled by `gear` so a retracted leg does nothing): contact
   point height from the body offset and the attitude; compression `c = clamp(−height, 0, …)`; compression rate
   from the point's vertical velocity (centre-of-gravity velocity plus the rotation rates times the offsets);
   `N = max(0, k·c + cdamp·ċ)`, with the stiffer spring beyond `strokeM`. Tyre: ground velocity of the contact
   point resolved along and across the wheel (heading + steering angle for the nose wheel, where steering =
   `rudder·nwsMaxDeg·fade(gs)`); along: `−sign·(roll + μbrake·brake_i)·N`, held at zero below 0.2 m/s with brakes;
   across: `−sign·min(|slipAngle|/satDeg, 1)·μside·N`. Add to the earth-frame force and to body moments
   `mPitch`, `mRoll`, `mYaw`.
7. **Tail and limits.** Tail point height from `AC.tail`; if it touches → event `tailStrike`, `outcome`.
   `warn.pitchLimit` within 2° of it below 100 ft.
8. **Integrate (semi-implicit Euler).** `v += (ΣF/m)·dt`, then `position += v·dt`.
   `q += ((qc − q)/tauQ + mPitch/Iyy)·dt`; `p += ((pc − p)/tauP + mRoll/Ixx)·dt`; airborne
   `r += ((rc − r)/tauR)·dt`; with a main leg loaded `r += ((mYaw + qbar·S·b·(rudderCn·rudder + cnBeta·slip))/Izz −
   0.8·r)·dt`. Then `pitch += q·dt`, `bank += p·dt`, `hdg += r·dt` (wrapped). (Rates are Euler-angle rates; the
   error is negligible for |pitch| < 20°.)
9. **Systems** (`groundSystems`): weight on wheels per leg (`load > 0.05·m·G`); ground spoilers extend when armed,
   a main leg is loaded and `lever < 0.05` (or when reverse is selected on the ground); autobrake: starts 2 s
   after the spoilers extend, commands brake pressure with a PI loop on the measured deceleration toward
   `AUTOBRAKE[mode]`, cancelled by a pedal above 0.1; reverse accepted only on the ground at idle; autothrust
   (`thr = trim + 0.02·(target − ias) + 0.004·∫`) off at lever 0 or 1.
10. **Derived and records.** All display fields, runway frame, ILS deviations, `iasTrend` (as the PFD sim), `nz`
    from the total non-gravity force along `ub`, `speeds`. First main-leg contact while descending →
    `touchdown = makeTouchdown(...)`; airborne again above 1 ft → `bounces++`. Outcomes: `crash` (sink ≥
    `BANDS.sink.crash`, bank ≥ `BANDS.bank.crash` at contact, nose leg first with pitch < −2°, or leaving the
    paved surface above 40 kt), `offRunway`, `overrun`, `landed` (ground speed < 3 kt on the runway), `goAround`
    (lever 1 and climbing through 400 ft radio altitude). Sanitise: every field finite and clamped.

Reference pilot (`pilot.js`, also the "Show me" demo): approach — `stick.pitch = clamp((−3 + 0.12·(hPath − h) −
fpa)·0.25, −1, 1)` with `hPath` the 3° path to the aiming point; `stick.roll` from cross-track → track → bank;
thrust by autothrust or a PI on speed. Below 30 ft: target sink `−(1.5 + 0.25·radioAlt)·60` ft/min, `stick.pitch =
clamp(0.12 + 0.0016·(target − vs) − 0.06·q, −0.2, 1)`; lever idle below 20 ft; de-crab with rudder below 20 ft and
opposite roll. On the ground: stick −0.1, rudder to the centre line, reverse until 70 kt, autobrake. These laws
landed the prototype at 213–286 ft/min.

## Corrections made in Phase 0

These replace the text of the contracts and of the flight model where they differ. No check band was widened.

**Equations and values**

- **Glide path reference = the pilot's eye, not the wheels.** With the wheels on the 3° path the eye is 4.6 m higher
  and the PAPI shows three whites at 300 ft. The start of `final15`, `gsDev`, `papiState` and the reference pilot's
  `hPath` all use the eye. The wheels start at 529 ft (not 545) and, without a flare, would touch about 88 m before
  the aiming point. Scenario heights in the `scenarios.js` table must be derived the same way (`placeOnPath`).
- **Pitch law, normal:** the published formula alone lets the path drift (a 1 % lift error is 2.4° in 30 s). The law
  now holds a reference path that moves with the load-factor demand (`AC.pathHold` = 0.5 /s, reference kept within
  1.5° of the actual path), and subtracts the vertical component of thrust and the ground-effect gain from the lift it
  asks for. When the lift is capped, the load-factor lead is reduced in the same proportion.
- **Pitch law, flare:** the pitch-rate command is also limited by `(alphaMax − aoa)/0.6`, so the angle-of-attack
  protection stays active below 50 ft.
- **Integration:** positions use the mean velocity of the step instead of the new one. With semi-implicit Euler the
  1/60 s landing differed by 5.2 % from the 1/120 s one (limit 5 %); now by 1.8 %, and 1/120 s is within 0.2 % of 1/960 s.
- **Reference pilot flare:** `target − vs` uses the sink rate expected 0.3 s ahead, `vs + 1930·(nz − 1)·0.3`. Without it
  the aircraft climbed at 108 ft/min before touching.
- **Touchdown** is recorded at the first compression of a main leg (not at 5 % of the weight), before the strut slows the
  descent. A nose-gear-first contact also writes a `Touchdown`, with outcome `crash`. Touching before the threshold is
  `offRunway`.
- **Ground spoilers** stay extended through a skip and stow when the lever leaves idle.
- `classifySink` gets `{ smooth: 180, firm: 360, hard: 840 }` (`SINK_BANDS`), so `crash` means the same as the outcome.
- **To settle in Task 3.2:** the gear gives 1.57 g at 151 ft/min, so `BANDS.g.A` = 1.4 would turn a smooth touchdown into
  a B. Either the g band or the leg damping has to change.

**Contracts**

- `flight.svelte.js`: the simulation steps a plain object; `flight` is its `$state` mirror, refreshed once per frame and
  read-only for views (stepping the proxy would use up the simulation budget). `onTick` receives the plain object. Added:
  `onFrame(fn)` (one rAF loop for simulation and drawing), `control`, `cost`, `debugState`. `frameSample()` returns
  a reused object instead of taking `out`.
- `sim.js` also exports `RUNWAY` and `placeOnPath`; `laws.js` exports `mem` and `resetMem`; `pilot.js` exports
  `flyReference(s, options)` and `belowPath(s)`.
- `gear.js`: `ctx` also carries `strokeM` and `bottomK`. The leg is already three-dimensional; only `sim.js` is limited to
  the vertical plane.
- `runway.js` already contains `glidepathDev`, `ilsDeviation`, `fromRunway` and `onRunway` (the state needs `gsDev`).
  `runwayLayout().lights` is left to Task 1.3.
- The ground of the scene is a procedural field pattern in `world3d.js`, not `buildGroundGrid`: the grid looked artificial and
  gave no texture near the ground, which the flare needs. Its cost on a phone is part of G3.
- `lib/perf.js` (new): frame histogram for the whole run, shown by `?debug`.
- Phase 0 is Spanish only and ignores roll, as this task's contract says (vertical plane). It also has a start card, a pause
  and a list of attempts for G2.

**Risk for G2:** in simulated tests with human reaction times the controller lands within 360 ft/min when the pull starts at
35–45 ft; keyboard taps do so in about a third of the attempts at best. Softer keyboard ramps or curves were worse, so the
planned values stay until a person has tried them.

## Cockpit and sound added after Phase 0 (owner feedback, 2026-12-24)

After flying the test the owner asked for more of the aircraft's interior and its controls, a better view, and sound.
This replaces "light window frame with the SVG PFD docked over it". Built ahead of Phase 2:

- `src/labs/shared/three/flight-deck.js` replaces `deck-frame.js`: `buildFlightDeck(THREE, { textures, standbyCrop,
  textTexture })` → `{ group, setPose(pose) }`. Procedural glareshield, FCU, six displays, standby instrument, gear panel,
  pedestal, side console, overhead panel. One mesh with baked light for what is fixed, one per moving control (sidestick,
  thrust and reverse levers, flaps, speed brake, gear). About 5,500 triangles, 12 meshes, no assets. The levers show the state; they
  are not clickable.
- `view3d/displays.js`: PFD, ND, engine page, wheel page and FCU drawn with canvas 2D and used as textures. The PFD is redrawn
  every 30 ms, the others in turn every 90 ms. It replaces the plan to dock `Pfd.svelte` (and `pfd-adapter.js`): the SVG
  cannot sit behind the levers or follow a head movement. The HTML read-out stays, for small screens and accessibility.
- `lib/deck-pose.js`: views `cabin` (default, 60° field of view), `runway` (the Phase 0 view) and `controls`; position of the levers.
  With autothrust on, the start value of the lever is shown in the climb detent.
- `lib/cockpit.svelte.js` + `components/CockpitHud.svelte`: view selector (`KeyC`), drag to look around, sound switch (`KeyM`), captions.
- `audio/audio.js` (Task 2.4): takes the `AudioContext` created in the gesture. Engines, air, rollout, spoilers, reverse and
  touchdown are synthesised. **Callouts are ten short clips** (23 kB in total, in the lazy chunk) instead of browser speech, whose
  delay varies: in the flare the calls come less than a second apart. They were generated with SVOX Pico (Apache-2.0); not manufacturer
  audio. `lib/callouts.js` derives them from the state; Task 1.4's events can replace it.
- `src/labs/shared/three/scenery.js`: hazy hills, trees and airport buildings (about 7,900 triangles, 2 meshes).
- `world3d.js` draws the cockpit first and the world only where the stencil is free, so the ground shader is not paid for
  behind the panel.
- `scripts/check-ldg-cockpit.mjs` covers all of this in Node.

Still open: frame rate on the owner's phone and laptop (G3), and how the sound feels on real speakers.

## Corrections made in Phase 1

These replace the text of the contracts where they differ.

- **G2:** the owner flew the test with the keyboard and found a soft touchdown easy. That is a favourable impression, not the
  measurement the criterion asks for: no landing counts, no sink rates, no controller. The keyboard feel was kept as it was.
- **Input frame:** one control may carry several actions (controller button 0 = `brake`, `replayToggle`, `replayPlay`) and the lab
  uses those that fit its mode. The frame also has `throttleDelta`, `padLost` and `device`; the facade also has `exclusive`
  and `release()`. After `release()` a control still held gives no hold action until it is pressed again: otherwise the button that
  starts the run would brake and switch the autobrake off.
- A key keeps the meaning it had when it was pressed, so Shift+Z does not turn a held ArrowDown into a look key. This lab removes the
  Shift+arrow look keys; the view turns by dragging. A Shift combination set to null leaves the plain key.
- **Thrust lever:** a 1 s hold moves it 0.35 in total: the first 150 ms are made up once it is clear it is not a tap. A double tap gives idle
  on the Z key too.
- **Lights:** runways narrower than 45 m get simple approach lights and no centre line or touchdown zone lights. Gust targets are
  held 0.25 s, so the wind does not depend on the step size. The crab check compares with the wind at that height.
- **Touchdown:** every arrival is judged, not only the first. `touchdown` keeps the first contact and adds `hardestVs` and
  `hardestKind`. Leaving the side of the runway is `offRunway` at any speed.
- **Result screen, touch stick and lever** are minimal versions; Phase 3 and Task 2.3 complete them. `pointer.js` and on-screen pedals and buttons
  belong to Task 2.3. Controllers without the standard layout are named as not supported until Task 4.3 lets people bind them.
- The page keeps `noindex` and nothing links to it until Task 4.6.

Known at the end of Phase 1 and fixed in Phase 3: a landing with the gear up was reported as a tail strike; Escape in the feedback
dialog could also resume a paused flight; the "360 or less" column said No when the run ended in an overrun.

## Corrections made in Phase 3

Phase 3 was built before the rest of Phase 2. These replace the text of the contracts where they differ. The numbers of the marking
scheme are in `lib/scoring.js`.

- **Load factor bands** are A 1.75, B 2.4, C 3.2. With the planned ones a clean 151 ft/min contact (1.57 g in this gear model) was
  not an A. The sink category uses the hardest contact, not the first.
- **Caps:** a D in sink makes the grade D; a D in any other category allows C at most; a run that does not end stopped on the runway
  is a D with 25 points at most. The score is capped with the grade. A go-around that was not needed has no grade.
- **More faults:** `gearUp` (also a new outcome) and `crash`.
- **Recording:** two more fields (`athr`, `armed`); the store grows by doubling instead of reserving the largest size.
- **Replay:** "director" slows to 0.3x around the touchdown (not with reduced motion). The path is hidden in `chase` and `wheel`. The
  `wheel` camera moves with the aircraft. The marks on the timeline are for the pointer; the keyboard uses previous / next moment.
- **Draw calls:** the still parts of the aircraft are merged for the replay; 27 to 45 calls measured.
- **Brought forward:** "Show me" (4.2, without captions; it does not count as an attempt of the visitor) and the best result per
  situation in `qubits.ldg.progress.v1` (4.1).
- `Result.svelte` is gone. The debrief, its texts and the replay bar load after the cockpit, so they do not delay the first flight.
- `maneuvers/run.js` follows the contract of the C172 plan; `tick` does not return a view.

Not measured: a real phone, a controller, a laptop, speakers. The frame rate has only been seen with software rendering.

## Help button (owner request, 2026-12-24)

- `components/HelpDialog.svelte`, opened by the "Ayuda / Help" button (in flight, in the header and in the replay bar), by "Todos los controles" and by the `?` key.
  It freezes the flight or the replay; closing it carries on with the flight.
- `content/controls.js` is the only list of controls: rows by task with key codes and button numbers. `scripts/check-ldg-content.mjs`
  compares it with `shared/input/bindings.js`, so **a new binding needs a row here**, or its id in the script's `UNUSED` list.

## Lessons (owner request, 2026-12-24)

The teaching half of Phase 4, built before the settings, the links and the rest of the touch controls. Nine lessons in three levels
(approach, touchdown, decisions and wind); the last one is a graded landing without prompts.

- `content/lessons.js` holds the lessons and their texts, `lib/lesson-run.js` follows one while the simulation steps, `lib/pilot.js` has
  the pilot of each demonstration (`PILOTS`). The page side is in `session.svelte.js` (`session.lesson` is null in a free flight).
- **A lesson** starts from a scenario with something changed, and passes by holding a condition (`hold`) or by a `judge`. Each failure has its own
  sentence. `cues` are the prompts: the first one whose condition is true. **Every lesson must be passed by its own demonstration and must
  fail hands off**; `scripts/check-ldg-content.mjs` checks both.
- The instructor's panel repeats the four PAPI lights: on the screen the real ones merge into one point until about a mile out.
- "Show me" now has prompts, also in free flight (Task 4.2). Lessons can run at 0.75x; the test cannot.
- `goAroundFt` in the state is the height at which a climb with full thrust ends the run; the go-around lesson raises it.
- Storage: `qubits.ldg.lessons.v1` = `{ [lessonId]: true }`; `lessons` and `slow` in the settings. `?lesson=<id>` opens one.

Left for later: an assists section in the settings. (The guide and glossary of Task 4.4 were built on 2026-12-25, see below.)

## Touch controls, settings and links (2026-12-25)

Tasks 2.3 and 4.3 and the links left in 4.6. These replace the text of the contracts where they differ.

- **Touch buttons** (`TouchControls.svelte`): autothrust, autobrake, spoilers, gear, flaps and TOGA in the air; after touchdown, brakes and reverse take the
  place of the configuration. The pedals are shown with the rudder assist off. The control the instructor asks for is outlined. `pointerState.taps` holds
  quick presses until they are read; buttons act on `pointerdown`, because a second finger gives no click.
- `data-touch` on the stage replaces `(pointer: coarse)` in the styles: the settings can show the touch controls on any computer.
- **Settings** (`Settings.svelte`, lazy; values in `lib/settings.js` `cleanPrefs`, store in `lib/prefs.svelte.js`). `assists.athr` and `assists.autobrake`
  (`OFF`, `LO`, `MED`) say how a free flight starts. `fov` is degrees added to the view, not the field itself. `volume` is a key of its own, beside the older
  `sound` and `radio`. There is no `motion`, because the cockpit camera does not shake, nor `aids`, which do not exist.
- **Automatic sharpness** (`lib/quality.js`) only goes down within a visit, and goes back up if fewer pixels do not make the frames faster.
- **Controllers** (`Bindings.svelte`, `reassign()` in `shared/input/bindings.js`): sticks without the standard layout can be bound by moving them. An action has one
  control and a control flies with one action, so there are no conflicts to show. Stored per device in `qubits.input.v1`, shared with the other labs. Keys cannot be changed.
- Not built: mouse yoke, thrust on the mouse wheel, presets for the triggers, the inputs' live display and the budget script (4.5).

## Guide and glossary (Task 4.4, 2026-12-25)

- `content/guide.js` (nine short sections), `content/glossary.js` (57 terms), `components/Guide.svelte` (one dialog with both) and `GuideFigure.svelte`
  (runway picture, PAPI, flare, crab). Loaded on first use, about 15 kB gzip. Terms are explained under the sentence where they are tapped, not in a floating
  tooltip as in the PFD trainer: it works the same with a finger, a mouse and the keyboard.
- Sections that have a lesson link to it; from the pause screen that ends the current flight.
- Checked against Airbus Safety First, "A focus on the landing flare", and the Airbus briefing note on stabilised approaches. A type-rated pilot has not read it.

## Tower radio (owner request, 2026-12-24)

- The owner asked for random ATC audio, if possible from a public live feed. **LiveATC.net was ruled out** by its terms (https://liveatc.net/legal,
  read as a stored copy): personal non-commercial use, no direct links to the streams without consulting them, no applications. Live traffic would also
  not match the flight. The clips are made with Kokoro 82M (Apache-2.0) and invented call signs.
- `content/atc.js` is the only list of messages and winds. After changing a line, run `scripts/generate-atc-voices.py` (its header says how). **A new wind in
  a situation or a lesson needs its clearance**; `scripts/check-ldg-atc.mjs` fails without it.
- `lib/radio.js` (pure) decides what is heard: clearance and readback, random traffic that ends above 120 ft, the climb after going around, the exit after
  landing. It runs on real time. Nobody else is ever cleared onto the runway while we are on final.
- `audio.js` downloads each clip shortly before its turn (1.3 MB in all, about 14 kB each) and lowers the radio while a height callout speaks.
- **Real airports:** the clearance, the readback and some traffic name the runway in use, and the wind is magnetic, to the nearest ten degrees. No frequencies,
  taxiways or exit side are given there, because they would not be the real ones. **A new airport needs its clips**: the same check fails without them.
- Messages for us are captioned in the language of the page. Switch in the pause screen (`radio` in the settings). The replay has no radio.

## Tasks

Each task lists the files it **owns** (nobody else edits them in that phase), its **contract** (above unless stated),
how to **verify**, and what it **depends on**. Tasks inside a phase marked ∥ can run in parallel.

### Phase 0 — the flare spike (the riskiest thing first)

Purpose: prove or disprove that a visitor can flare and land this model, from a full-screen 3D cockpit view, at
the target frame rate, with a keyboard and with a controller. Throwaway quality is acceptable inside the files
below, but they are the real files and continue into Phase 1. Nothing is linked from the site, and the entry HTML
carries `<meta name="robots" content="noindex">` until Task 4.6.

#### Task 0.1 — Longitudinal flight core and gear (first)

- **Owns:** `src/labs/ldg/lib/aircraft-a320.js`, `schema.js`, `laws.js` (pitch law, autothrust, ground systems),
  `sim.js`, `pilot.js` (longitudinal), `src/labs/shared/flight/atmosphere.js`, `gear.js`, `touchdown.js`,
  `scripts/check-ldg.mjs`.
- **Contract:** the files above, restricted to the vertical plane (bank, heading, cross held at the runway's;
  no wind). Steps 1–4, the pitch laws, 6–10 of the flight model.
- **Verify (`node scripts/check-ldg.mjs`):**

  | Check | Target |
  |---|---|
  | `trimFor({ ias: 139, fpa: -3 })`, hands off, autothrust on, 30 s | path within ±0.15°, IAS within ±2 kt, pitch 2–3.5° |
  | 1-g stall speed implied by `clMax('FULL')` | 109 ±2 kt (= 134 / 1.23) |
  | Full back stick in normal law at 134 kt | angle of attack never above alpha-max; `warn.lowEnergy` set |
  | No flare (stick neutral to the ground), lever idle at 20 ft | touchdown sink 600–900 ft/min, classified `hard` or `crash` |
  | Reference pilot, `final15`, calm | sink 100–330 ft/min; pitch 3–8°; `along` 350–950 m; 0 bounces; `outcome = 'landed'`; stops before `along` 2,400 m |
  | Same with the lever left at approach thrust | no ground spoilers (`spoilers = 0`), longer float or a bounce, fault `noSpoilers` reachable |
  | Early flare (full back stick from 50 ft) | height rises after the pull (balloon), then sink > 500 ft/min or `tailStrike` |
  | Released stick below 30 ft | pitch decreases at 0.4–0.9°/s |
  | Tail geometry | on the mains with the legs extended the tail touches at 13.5 ±0.4°; with 0.45 m of compression at 11.7 ±0.5° |
  | Static on the ground | main compression 0.10–0.18 m, nose load 6–12 % of the weight, pitch between −1° and +0.5°, no motion after 5 s |
  | Step-size independence | the reference landing at 1/60 and 1/240 s: touchdown sink within 5 % of the 1/120 s value |
  | Robustness | 10 minutes of seeded random inputs: every field finite; no `NaN` after `outcome` |
  | Cost | 1,000,000 steps: mean step ≤ 5 µs |
  | MED autobrake from 130 kt | mean deceleration 2.6–3.4 m/s² between 110 and 40 kt |

- **Depends on:** nothing.

#### Task 0.2 — Minimal stage (∥ with 0.1 after the schema is written)

- **Owns:** `labs/landing-trainer/index.html` (with `noindex`), `vite.config.js` (the `ldg` input only),
  `src/labs/ldg/main.js`, `App.svelte`, `ldg.css`, `lib/flight.svelte.js`, `lib/interp.js`, `lib/camera.js`
  (`fovFor`, `eyePose`), `view3d/world3d.js`, `src/labs/shared/world/runway.js` (`SQ07`, `runwayFrame`,
  `runwayLayout`, `papiState`), `src/labs/shared/three/runway.js`, `deck-frame.js`.
- **Contract:** a full-window canvas showing the cockpit view of the Phase 0 scene: sky colour and fog, ground
  (`buildGroundGrid`), the runway with its markings (shader), four PAPI lights, the deck frame in a second pass,
  camera-relative rendering. Raw input wired directly in the store for the spike only: arrow keys, `KeyA`/`KeyZ`,
  and a standard gamepad (axes 0–1, buttons 4–5). A minimal HTML readout (IAS, radio altitude, V/S, pitch) and,
  at touchdown, sink rate, pitch and distance; `Shift+KeyR` restarts. `?debug`, `?autopilot=1`, `?rate`,
  `?quality` as specified. Fixed-step loop with interpolation; `devicePixelRatio` capped at 2; no allocation per
  frame.
- **Verify:** `npm run build` passes and the page's entry chunk contains no `three` (it is requested only when the
  stage mounts). Headless: load with `?autopilot=1&rate=4&debug`, wait until `__ldg().state.outcome === 'landed'`;
  screenshot at 300 ft shows the runway with markings above the glareshield and two white, two red PAPI lights;
  no console errors; `?debug3d=nowebgl` shows a message instead of the canvas. `__ldg().perf.calls ≤ 12`.
- **Depends on:** `schema.js` from Task 0.1 (stub with the full shape first).

#### Task 0.3 — Measure and decide (after 0.1 and 0.2)

- **Owns:** a short report in the session (not a repository file); may tune `AC` values and the pitch-law gains.
- **Go / no-go criteria:**

  | | Criterion | Go when |
  |---|---|---|
  | G1 | Model (Node) | every row of Task 0.1's table passes |
  | G2 | Human flare | a tester who has not flown this model lands `final15` at ≤ 360 ft/min, on the runway, in at least 3 of 5 consecutive attempts **with the keyboard and again with a gamepad**, after at most 5 practice attempts; and at least 1 in 5 at ≤ 180 ft/min |
  | G3 | Frame rate | cockpit view on the reference laptop at 1920×1080, pixel ratio 1: ≥ 55 fps average, 95th-percentile frame ≤ 22 ms over a 60 s approach; on the reference phone, landscape: ≥ 50 fps average at a pixel ratio ≥ 0.75 × CSS; no frame over 100 ms |
  | G4 | Main thread | script ≤ 6 ms per frame at the 95th percentile with 4× CPU throttle on the laptop; garbage-collection pauses ≤ 8 ms; simulation ≤ 0.2 ms per frame |
  | G5 | Isolation | `dist/index.html` and the other labs' HTML reference no `ldg` chunk; entry chunk ≤ 110 kB gzip (it will grow; at this point it should be under 60 kB) |

- **If a criterion fails:** G2 → tune in this order: `flareRate`, the bias (`flareBiasS`), `liftGain`, `tauQ`,
  stick expo; then keep the "FLARE" cue on by default; then add an assisted flare (the law adds the reference
  pilot's flare command scaled by an assist level) and re-test. G3 on the phone → fix the phone tier at pixel
  ratio 0.75–1 with no scenery; if still below 30 fps, the phone gets the instrument-only mode plus replay and the
  page says so. G3 on the laptop → profile before anything else; the Phase 0 scene is a dozen draw calls, so a
  failure means a mistake (per-frame allocation, uncapped pixel ratio, layout thrash from the readout). G1 → fix
  the model; do not widen the bands without writing why.
- **Depends on:** 0.1, 0.2. **Stop here and report** before starting Phase 1.

### Phase 1 — foundations

#### Task 1.1 — Site integration and page shell (∥)

- **Owns:** `labs/landing-trainer/index.html` (full head; `noindex` stays until Task 4.6), `src/seo.js` (`ldg`),
  `scripts/localize-heads.mjs` (its block), `vercel.json`, `../vercel.json` (redirects and rewrites),
  `src/labs/ldg/i18n.js`, `App.svelte` (shell: header, briefing screen placeholder, stage mount, footer
  disclaimer, lazy feedback), `ldg.css`, `lib/session.svelte.js`, `components/Briefing.svelte`,
  `PauseMenu.svelte`.
- **Contract:** URLs, names and SEO as above; `detectLang`, `UI.es` / `UI.en`; session modes `briefing → flying ⇄
  paused`; "Volar" / "Fly" starts the run and enters the immersive layout (`position: fixed; inset: 0; height:
  100dvh`, safe-area padding), then tries `requestFullscreen({ navigationUI: 'hide' })`,
  `screen.orientation.lock('landscape')` and `navigator.wakeLock.request('screen')`, each in its own try/catch;
  `fullscreenchange` to windowed, `visibilitychange` to hidden and `pointerlockchange` to unlocked all pause; the
  wake lock is re-requested when the page becomes visible while flying and released on pause; portrait shows a
  dismissible "rotate" hint (`settings.portraitOk`).
- **Verify:** build; preview both languages: title, description, canonical, hreflang, JSON-LD in view-source of
  `/en/labs/landing-trainer/`; `/labs/landing-trainer` redirects in `vercel.json`; Esc from fullscreen pauses and
  shows the menu with focus on "Reanudar" / "Resume"; at 390×844 the page is usable without fullscreen.
- **Depends on:** Phase 0.

#### Task 1.2 — Shared input layer (∥)

- **Owns:** `src/labs/shared/input/*`, `scripts/check-ldg-input.mjs`; replaces the raw input of Task 0.2 in
  `lib/flight.svelte.js` through `setInput` (coordinate that one edit with Task 1.4).
- **Contract:** "`src/labs/shared/input/`" above, including the default tables.
- **Verify — Node:** `deadzone(0.08, 0.08) = 0`, `deadzone(1, 0.08) = 1`, monotonic; `radialDeadzone` keeps the
  direction; `expo(±1) = ±1`, odd; `normalizeAxis` with rest −1 gives 0…1; every R action of the table is
  produced by a fake standard pad and by a fake key set; `yaw = button7 − button6`; a tap on button 5 moves the
  lever by 0.05 and a 1 s hold by 0.35; `throttleIdle` on a double tap; press actions fire once per press; stored
  overrides replace defaults and invalid entries are dropped; a profile binding wins over a default and loses to a
  stored one; two pads at once combine; a pad that disappears
  yields `pause`. **Browser:** with the fake controller, the aircraft responds; with a key held and the window
  blurred, the axis returns to 0; typing in a text field does not fly the aircraft.
- **Depends on:** Phase 0.

#### Task 1.3 — Runway, ILS and wind helpers (∥)

- **Owns:** `src/labs/shared/world/runway.js` (complete), `src/labs/shared/flight/wind.js`,
  `scripts/check-ldg-world.mjs` (world part).
- **Verify — Node:** `runwayFrame` and `fromRunway` are inverses; heading 070: a point 1,000 m along the runway is
  at `x = 939.7, y = 342.0`; `glidepathDev` is 0 on the 3° path to the aiming point; `papiState` = 2 on the path,
  4 at 3.6°, 0 at 2.4°, monotonic in height; `ilsDeviation`: 1 dot of glideslope at 0.35° off, 1 dot of localizer
  at 1.25° off, clamped at ±2, signs as stated; `runwayLayout` positions inside the runway, PAPI left of it, for SQ07 **and** for a
  1,585 × 30 m runway `09` with `aimM` 300 (8 stripes, aiming marks at 300);
  `createWind` with the same seed gives the same sequence, mean within 5 % of the request at 10 m, gust standard
  deviation within 30 % of the amplitude / 2, zero gust → constant.
- **Depends on:** nothing.

#### Task 1.4 — Complete flight model: lateral, wind, ground steering (∥, the longest)

- **Owns:** `src/labs/ldg/lib/sim.js`, `laws.js`, `pilot.js`, `scenarios.js`, `events.js`, `pfd-adapter.js`,
  `scripts/check-ldg.mjs` (extended).
- **Contract:** the whole flight model, the three MVP scenarios (and the `later` ones as data), the events list,
  the adapter.
- **Verify — Node (in addition to Task 0.1's table, which must still pass):**

  | Check | Target |
  |---|---|
  | Roll: full stick 2 s then release at 20° | roll rate 13–16°/s; bank held within ±1° for 20 s; heading rate = `G·tan(bank)/V` ±10 % |
  | Bank 45° released | returns to 33 ±2° |
  | Steady crosswind 10 kt from the right, hands off on the centre line (pilot tracking) | heading right of the track by `asin(10/139)` ≈ 4.1 ±0.7°; `slip` within ±0.5° |
  | Full right rudder airborne at 139 kt | `slip` → −12…−15°, nose right of the air track |
  | Reference pilot, `xwind10` | touchdown crab ≤ 5°, bank ≤ 5°, `cross` within ±7.5 m, stops within ±15 m of the centre line |
  | Crabbed touchdown without de-crab (rudder neutral, assist off) | heading swings toward the track within 3 s; a `drift` value is recorded; stays on the runway at 10 kt |
  | Rollout, calm, rudder step 0.3 at 100 kt and at 30 kt | heading rate has the pedal's sign; lateral acceleration below 0.3 g; no oscillation growing over 10 s |
  | Reverse + MED autobrake vs autobrake alone | same deceleration (autobrake holds its target), lower brake demand with reverse |
  | Go-around: TOGA at 100 ft | minimum height ≥ 60 ft, positive climb within 6 s, `outcome = 'goAround'` |
  | Every MVP scenario, reference pilot, seeds 1–5 | `landed`, grade A or B |
  | Events | each run emits `gate500`, `ra50`, `ra30`, `ra20`, `threshold`, `touchdown`, `spoilers`, `noseDown`, `stopped` in time order, once |
  | Adapter | `toPfdState` fills every field read by the PFD components (the list in the spec, section 1) with finite values; allocates nothing after `createPfdView` |

- **Depends on:** Task 0.1; Task 1.3 for wind and runway functions (use stubs until it lands).

### Phase 2 — the cockpit experience

#### Task 2.1 — World: lights, sky, terrain, quality (∥)

- **Owns:** `view3d/world3d.js`, `src/labs/shared/three/lights.js`, `sky.js`, `lib/quality.js`,
  `components/Stage.svelte` (canvas, loop hand-off, resize, context loss, `?debug` overlay).
- **Contract:** `createWorldView` as above with `env` (time of day, visibility, cloud base) and tiers; adaptive
  pixel ratio driven by `createQuality`; `webglcontextlost` → the stage shows the fallback and offers "Reintentar"
  / "Retry"; dispose releases the context.
- **Verify:** `check-ldg-world.mjs` gains the quality controller (steps down after 1 s above 20 ms, up after 3 s
  below 12 ms, never outside the tier's range, tier drop at the floor) and `initialTier`. Browser: day and dusk,
  visibility 10 km and 1,500 m, cloud base 300 ft (white above, runway appears below); lights visible from 3 NM
  at dusk; PAPI shows 4 white when high and 4 red when low; no z-fighting on the markings from 3 NM to the
  flare; no jitter at 5 NM (camera-relative rendering); `perf.calls` ≤ 60 (med tier), triangles ≤ 150,000;
  forcing context loss (`WEBGL_lose_context`) shows the fallback.
- **Depends on:** Phase 1.

#### Task 2.2 — Instruments, status strip, aids (∥)

- **Owns:** `components/PfdDock.svelte`, `StatusStrip.svelte`, `Aids.svelte`, `Captions.svelte`, `lib/hud.js`,
  HUD part of `scripts/check-ldg-world.mjs`.
- **Contract:** `PfdDock` mounts `Pfd.svelte` from `src/labs/pfd/components/pfd/` with `s = pfd` (the adapter
  object), bottom-centre-left over the glareshield, height 32 % of the stage (minimum 260 px; below that — phone
  landscape — a compact readout: IAS with VAPP bug, radio altitude, V/S, pitch); tap or `KeyI` enlarges it.
  `StatusStrip`: sidestick indicator (applied pitch / roll), thrust lever gauge with IDLE / CL / TOGA marks and
  the actual N1, flap position, gear lights, spoilers armed / extended, autobrake mode with DECEL, REV, autothrust;
  every item is a real button where it is a control, with `aria-pressed` or a label. `Aids`: SVG overlay from
  `aidsFor` (flight-path marker, aiming bracket, radio altitude digits below 200 ft, "FLARE" at 30 ft, "IDLE" at
  20 ft while the lever is above idle, sink bar with band colours and labels, crosswind arrow, PAPI text).
  `Captions`: callouts and sound events as large text, `aria-live` (assertive for `retard`, `pitchLimit`,
  `lowEnergy`).
- **Verify — Node:** `project` puts a point on the body axis at the screen centre shifted up by the 6° look-down;
  the aiming point on a stabilised 3° approach projects 2.5–3.5° below the horizon line; the flight-path marker
  sits on the aiming point when the path is to the aiming point; points behind the eye return null.
  **Browser:** the PFD shows speed, altitude, radio altitude, ILS diamonds moving the right way (fly high → the
  glideslope diamond is below centre); keyboard focus can reach and operate every strip control; captions appear
  for 100 / 50 / 30 / 20 / RETARD in order.
- **Depends on:** Task 1.4 (adapter, events).

#### Task 2.3 — Touch and pointer controls (∥)

- **Owns:** `components/TouchControls.svelte`, `src/labs/shared/input/pointer.js`.
- **Contract:** shown on coarse pointers (and on request): left stick pad (drag with pointer capture, springs
  back), right thrust lever (stays where left; detent ticks), rudder slider (springs back; hidden while the rudder
  assist is on), buttons per the binding table; drag on the free view area looks around; `touch-action: none` on
  the stage; controls write `input.pointerState`. Mouse: drag to look, wheel = throttle; mouse-yoke mode with
  pointer lock (`KeyY` or the setting; movement accumulates into a virtual stick shown on the strip; right click
  recentres; leaving the lock pauses).
- **Verify:** touch emulation at 844×390: a landing with thumbs only, no page scroll or zoom; multi-touch (stick +
  lever at once) works; at 390×844 the layout stacks and remains usable.
- **Depends on:** Task 1.2.

#### Task 2.4 — Audio (∥)

- **Owns:** `src/labs/ldg/audio/audio.js` (lazy), wiring in `App.svelte`.
- **Contract:** `createAudio()` → `{ resume(), setMuted(b), setVolume(v), update(sample, dt), event(id, data),
  dispose() }`; the `AudioContext` is created in the "Fly" click handler only; synthesised sources per the spec
  (engines from `n1`, airflow from `ias`, gear and flap states, touchdown thump scaled by `g`, tyre chirp, rollout
  rumble from `gs` on the ground, spoiler and reverse roar, warning chime); callouts: captions always; speech
  synthesis only when `settings.audio.voice` is on and the browser has an ES or EN voice. Suspended while paused
  or hidden. Default `settings.audio.on = true` (owner decision).
- **Verify:** no audio node exists before the first gesture; mute persists across reloads; pausing silences
  within 100 ms; the chunk is ≤ 6 kB gzip and loads only when audio is on.
- **Depends on:** Task 1.4 (events).

### Phase 3 — replay and debrief

#### Task 3.1 — Recorder and events wiring (first)

- **Owns:** `src/labs/shared/replay/recorder.js`, recording in `lib/flight.svelte.js`,
  `scripts/check-ldg-replay.mjs` (recorder part).
- **Verify — Node:** push / sample round trip within float precision; `sample` halfway between two frames is the
  midpoint; heading 359 → 1 interpolates through 0; variable rate (30 / 60 Hz) sampled correctly by time;
  `indexAt` is a binary search; capacity reached → stops without throwing; `toJSON` → `fromJSON` identical;
  a recorded reference landing is 2,000–12,000 frames and under 1.3 MB.
- **Depends on:** Task 1.4.

#### Task 3.2 — Scoring and debrief (∥ with 3.3 after 3.1)

- **Owns:** `lib/scoring.js`, `content/tips.js`, `components/Debrief.svelte`, `ProfileView.svelte`,
  `src/labs/shared/maneuvers/run.js` (only if absent), `scripts/check-ldg-replay.mjs` (scoring part).
- **Contract:** `scoreLanding` as above; debrief: outcome and grade, score, the category table (value, band,
  letter), the approach percentages from the shared run engine, tips worst first (title, what happened, what to
  do), a height-against-distance plot from 1,500 m before the threshold to the stop with the 3° line, the aiming
  point and the touchdown marker, a plan view (centre line ±25 m), stick and thrust traces, assists that were on,
  best result; buttons "Ver repetición" / "Watch replay", "Reintentar" / "Try again", "Siguiente" / "Next",
  "Ver demostración" / "Show me". `ProfileView` is also the outside-view substitute in the instrument-only mode.
- **Verify — Node:** hand-made runs hit each band edge (179 / 181 ft/min, and so on) and each outcome; the
  reference landings score A or B; a no-flare landing scores D with `sinkHard` and `flareLate` first; a landing
  with the lever at approach thrust yields `noSpoilers`; a go-around after an unstable gate is graded A; weights
  sum to 100; tips exist in ES and EN for every fault id. **Browser:** the debrief is readable by keyboard and
  screen reader (headings, table semantics).
- **Depends on:** Task 3.1.

#### Task 3.3 — Exterior replay (∥ with 3.2 after 3.1)

- **Owns:** `lib/camera.js` (`replayRig`, `directorCamera`), `components/ReplayBar.svelte`, exterior mode in
  `view3d/world3d.js`, `src/labs/shared/three/fx.js`, `src/labs/shared/three/aircraft.js` (spoiler and reverser
  nodes, `rudder`), camera part of `scripts/check-ldg-world.mjs`.
- **Contract:** exterior mode draws `buildA320` at the sampled pose with gear, flaps, spoilers, reversers,
  surfaces from the recorded controls, the blob shadow (as `exterior.js`) and the smoke; cameras `chase`, `side`,
  `tower`, `wheel`, `orbit`, `top`, `cockpit`; "director" on by default; timeline slider with event markers
  (labelled, focusable), play / pause, speeds 0.1 / 0.25 / 0.5 / 1 / 2, frame step, previous / next event;
  overlays: trajectory ribbon coloured by sink, 3° line, readout (height, sink, speed, pitch, bank), control
  widget; with reduced motion the cameras cut and the default speed stays 1×.
- **Verify — Node:** every rig returns finite positions above the ground for a whole recorded landing; `side` and
  `wheel` are within 150 m of the touchdown point; `chase` stays 40–80 m behind; `directorCamera` returns `wheel`
  at the touchdown time; `check-pfd-3d.mjs` and `check-intro.mjs` still pass (shared model changed).
  **Browser:** scrubbing backwards and forwards is immediate; at the `touchdown` marker the main wheels are on
  the runway surface (no floating, no sinking) in the `wheel` camera; spoilers rise after touchdown; smoke
  appears; `perf.calls` ≤ 90.
- **Depends on:** Task 3.1, Task 2.1.

### Phase 4 — teaching and integration (completes the MVP)

#### Task 4.1 — Scenarios, briefing, progress (∥)

- **Owns:** `content/scenarios.js` (texts: title, briefing, objective, what to watch, ES + EN), `Briefing.svelte`
  (scenario cards by level with best grade, assists summary, controls reminder for the active device),
  progress storage in `lib/session.svelte.js`, `scripts/check-ldg-content.mjs`.
- **Verify — Node:** every MVP scenario has ES + EN texts and is landed by the reference pilot at grade A or B;
  storage round trip; corrupt storage → defaults.
- **Depends on:** Phase 3.

#### Task 4.2 — Assists and "Show me" (∥)

- **Owns:** assist logic in `laws.js` (rudder assist), `lib/flight.svelte.js` (`setPilot`, slow time),
  `components/Settings.svelte` (assists section).
- **Contract:** assists per the settings shape; slow time runs the simulation at 0.75× real time; "Show me" flies
  the scenario with the reference pilot while captions explain each step (approach, 50, 30 "pull gently", 20
  "idle", touchdown, "lower the nose", reverse, braking), then offers "Ahora tú" / "Your turn".
- **Verify:** with every assist off the scenarios remain landable by the reference pilot (Node); the debrief lists
  the assists that were on.
- **Depends on:** Task 1.4, Task 3.2.

#### Task 4.3 — Settings, bindings and calibration (∥)

- **Owns:** `components/Settings.svelte` (remaining sections), `Bindings.svelte`.
- **Contract:** settings per the storage shape (quality, field of view, camera motion, horizon lock, audio,
  mouse-yoke, reset); Bindings: device list with live axis bars and button lights; "press any button on your
  controller" hint while no device is visible; per action: current binding, "Cambiar" / "Change" (capture the next
  moved axis or pressed button or key, Esc cancels), clear, invert; axis calibration wizard (leave centred → move
  to both ends → done); presets for a standard pad ("triggers = rudder", "triggers = brakes"); "Restablecer" /
  "Reset"; everything keyboard-operable; stored in `qubits.input.v1`.
- **Verify:** with the fake controller reporting `mapping: ''` and scrambled axes, a full set of bindings can be
  created by moving controls and survives a reload; conflicts (one control on two actions) are shown; a trigger
  axis resting at −1 calibrates to 0…1.
- **Depends on:** Task 1.2.

#### Task 4.4 — Guide and glossary (∥)

- **Owns:** `content/guide.js`, `content/glossary.js`, their components (reuse the PFD trainer's `Glossary`
  pattern), check coverage in `scripts/check-ldg-content.mjs`.
- **Contract:** a short guide in ES and EN in our own words: the picture on a 3° path (aiming point fixed in the
  windshield), speed and thrust, why the eye is high above the wheels, the flare in four steps, idle, de-crab,
  after touchdown, when to go around; glossary of the terms used (VAPP, VLS, PAPI, flare, crab, autobrake…).
- **Depends on:** nothing.

#### Task 4.5 — Budget check and performance pass (after 4.1–4.4)

- **Owns:** `scripts/check-ldg-budget.mjs`; fixes wherever the budget is exceeded.
- **Contract (run after `npm run build`):** reads `dist/`; asserts: `dist/index.html`,
  `dist/labs/{mcdu,pfd,e6b,g1000}-trainer/index.html` and their `/en/` copies reference no chunk that the `ldg`
  entry alone uses; the `ldg` entry chunk is ≤ 110 kB gzip and does not contain `WebGLRenderer`; the world chunk
  ≤ 35 kB gzip; audio ≤ 6 kB gzip; debrief + replay ≤ 18 kB gzip; there is exactly one `three` chunk in `dist/assets`
  and it is ≤ 150 kB gzip; no file under `dist/` other than HTML, JS, CSS and the existing public assets was added.
- **Verify:** the script passes; on the two reference devices re-measure G3 and G4 of Phase 0 on the complete
  page (cockpit view and replay) and report the numbers; no long task over 50 ms while flying.
- **Depends on:** everything before.

#### Task 4.6 — Links, documentation, final QA (last)

> Brought forward on 2026-12-24 at Edwin's request: the home card (ES/EN), the sitemap entries and the removal of `noindex`. The links from the MCDU and PFD trainers were added on 2026-12-25.

- **Owns:** `src/App.svelte` (`copy.labs`), `public/sitemap.xml`, `src/labs/pfd/i18n.js` and
  `src/labs/pfd/App.svelte` (links), removal of `noindex` from the entry HTML, `../AGENTS.md`, the status lines of
  this plan and of the spec.
- **Verify:**
  - `npm run build` and all six `check-ldg-*` scripts pass, plus `check-pfd.mjs`, `check-pfd-content.mjs`,
    `check-pfd-3d.mjs`, `check-intro.mjs` (files of those labs were touched).
  - Preview, both languages: home page → lab; lab → PFD, MCDU, language switch, back to `/#labs` (`/en/#labs`);
    PFD trainer → lab.
  - A complete session at 1920×1080 with the keyboard, again with the fake controller, and at 844×390 with touch
    emulation: briefing → fly → land → debrief → replay with every camera → next scenario; a go-around; a
    deliberately hard landing; pause and resume; Esc from fullscreen.
  - Accessibility: every control reachable by keyboard with visible focus; names on all buttons and sliders;
    captions for every callout; the debrief usable with a screen reader; text contrast ≥ 4.5:1 on the overlays
    against both sky and ground (use a backing plate).
  - `prefers-reduced-motion`: camera motion 0, no shake, replay cuts, nothing auto-plays in slow motion.
  - Without WebGL (`?debug3d=nowebgl`): the instrument-only mode can complete a landing on the ILS and reaches the
    debrief with the profile plot.
  - Text review: no manufacturer logos, artwork, manual text or audio; disclaimer present in both languages; no
    key in the repository (`git grep -n "WEB3FORMS" -- . ':!*.md'` shows only `import.meta.env` uses).
  - `AGENTS.md` section lists: structure, the stores, contracts (state, input actions, replay format), storage
    keys, debug parameters, checks.

### Phase 5 — later (not planned in detail)

More scenarios (`manual5`, `gusty`, `xwind20`, `lowvis`, `night`, `unstable`, `config8`, then wind shear);
instanced trees and buildings; result card with `navigator.share`; a ten-second clip with `MediaRecorder`;
controller rumble on touchdown (`vibrationActuator.playEffect('dual-rumble')` where present); a paused pedestal
view with clickable levers; a coupled ILS approach with autopilot disconnect; recorded callouts; the light-trainer
profile (C172 constants, conventional controls with trim, propeller thrust) sharing this core with the C172
simulator; a web-app manifest scoped to the lab for a chrome-less iPhone experience; device tilt as an experiment.

### Parallelism at a glance

| Phase | Sequential | Parallel |
|---|---|---|
| 0 | 0.1 (schema first) → 0.3 | 0.2 beside 0.1 |
| 1 | — | 1.1, 1.2, 1.3, 1.4 (1.2 and 1.4 share one edit in `flight.svelte.js`) |
| 2 | — | 2.1, 2.2, 2.3, 2.4 |
| 3 | 3.1 first | 3.2, 3.3 |
| 4 | 4.5 → 4.6 last | 4.1, 4.2, 4.3, 4.4 |

## Coordination with the C172 simulator

`docs/superpowers/plans/2026-12-24-c172-simulator.md` plans a sibling lab (`src/labs/c172/`). Rules for whoever
implements this plan:

- **Integration files** (`vite.config.js`, `src/seo.js`, `scripts/localize-heads.mjs`, `src/App.svelte`,
  `public/sitemap.xml`, both `vercel.json`, `AGENTS.md`): both plans append one entry. Add yours without reordering
  or reformatting; if the other lab's entry is already there, keep it.
- **`src/labs/shared/maneuvers/run.js`:** same contract in both plans; create it only if absent (Task 3.2).
- **`src/labs/shared/input/`, `shared/flight/`, `shared/world/`, `shared/replay/`, `shared/three/{runway, lights,
  sky}.js`:** created here, written aircraft-agnostic (no A320 constant inside them) so the C172 lab can adopt
  them. The spec's section "Relationship with the C172 simulator" lists what that plan would change; do not make
  those changes to the C172 lab from this plan.
- **The C172 simulator starts after this plan's Phase 1** (Tasks 1.2, 1.3 and 1.4 finished and their checks passing) and
  imports those modules. After that point, changes to their exported contracts must keep the C172 checks passing.
- Keyboard defaults are aligned with the C172 plan's table; do not change one without the other.
- If `src/labs/c172/` already exists when Phase 1 starts, check whether it contains its own `lib/atmosphere.js` or
  runway maths and report the duplication instead of refactoring it.

## Owner decisions (2026-12-24)

- Aircraft: A320 for the first version; the light trainer later as a shared profile. Confirmed.
- Cockpit: first approved as a light 3D window frame; after flying Phase 0 the owner asked to see more of the interior and the
  controls. Now a complete procedural flight deck; clickable levers are still not part of the MVP.
- Build order: Phases 0 and 1 of this plan first, then the C172 simulator and Phases 2–4 in parallel. Confirmed.
- Sound: on by default after "Fly", with a visible mute. Confirmed.

## Open questions (defaults used by this plan in brackets)

1. **The two reference devices for the frame-rate criteria: not named yet. Ask the owner before Task 0.3**, and
   agree who flies the human flare test (G2) with keyboard and with a gamepad.
2. Name and URL: "A320 Landing Simulator" at `/labs/landing-trainer/` [yes].
3. Callouts: captions, plus optional browser speech [yes]; original recordings later if a voice is provided.
4. A pilot's review of numbers and feedback texts before Task 4.6 [recommended, not assumed].
