# Qub-Its-Landing-Page

## Repo Structure

Two parallel implementations of the same corporate landing page:

| Directory | Stack | Status |
|-----------|-------|--------|
| `landing-page-svelte/` | Svelte 5 + Vite + Tailwind v4 | Active development |
| `HTML/` | Bootstrap + jQuery + custom CSS | Backup only; not part of the official stack |

The root `package.json` (Tailwind/PostCSS/Autoprefixer) contains tooling for the `HTML/` backup only. The official Svelte application has its own `package.json` and `node_modules`.

## Production Deployment

Vercel builds and serves the Svelte application: the root `vercel.json` sets `buildCommand` to `npm --prefix landing-page-svelte run build` and `outputDirectory` to `landing-page-svelte/dist`. `landing-page-svelte/` is the production source of truth. `HTML/` is a backup only and is not used by the active Vercel build.

## TODO

- Remove `HTML/` from the application repository and retain it only as a separate backup; do not treat it as part of the official application or stack.

## Developer Commands

**Node:** 22 LTS (`.nvmrc` at the root and in `landing-page-svelte/`, `engines.node: "22.x"` for Vercel). Vite 8 needs ≥ 20.19 and the check scripts use `import.meta.dirname`; run `nvm use` first.

**Svelte project:**
```bash
cd landing-page-svelte
npm run dev      # dev server
npm run build    # production build
npm run preview  # preview production build
```

**Static HTML project** (CSS processing via PostCSS):
```bash
npx postcss HTML/css/*.css -o HTML/css/output.css  # or similar
```

## Stack Notes

- **Svelte 5**: uses `mount()` API (not `new App()`), runes syntax likely in components
- **Tailwind v4**: configured in `tailwind.config.js` with `darkMode: "class"`
- **jsconfig.json**: `checkJs: true` — Svelte files are type-checked
- Vite is multi-page: `index.html` (landing), `labs/mcdu-trainer/index.html` (MCDU trainer, vanilla JS in `src/labs/mcdu/`) and `labs/pfd-trainer/index.html` (PFD trainer) and `labs/e6b-trainer/index.html` (E6B trainer) and `labs/g1000-trainer/index.html` (G1000 course) and `labs/c172-trainer/index.html` (C172 simulator) and `labs/logbook/index.html` (pilot logbook) are separate entries in `vite.config.js`
- `labs/index.html` (`src/labs/hub/`) is the index of the aviation lab
- No test framework, no ESLint/Prettier, no CI

## Contact Form

The `HTML/` version submits to Web3Forms. Do not commit access keys — the one present (`53269194-6475-4891-a617-a0363b8ddb30`) is already public but should still be treated as a secret.

## Feedback Panel

Both trainers have a "Feedback" button that submits to Web3Forms. Shared module in `src/labs/shared/feedback/`: panel UI `feedback-panel.js` (`mountFeedback({ key })`), logic `feedback.js`.

- Key: `VITE_WEB3FORMS_FEEDBACK_KEY` (Vercel env vars, or `landing-page-svelte/.env.local`). Read through `import.meta.env` at build time. Without a key the button stays hidden; a new key needs a new build/deploy. Never commit the key.
- Use a dedicated feedback key with **hCaptcha enabled** in the Web3Forms dashboard — it is the only anti-spam layer a direct API caller cannot skip. Rotate the key if it gets abused.
- Logic checks: `node scripts/check-feedback.mjs` (from `landing-page-svelte/`).

## Aviation Lab Index

`/labs/` (`labs/index.html` → `src/labs/hub/`) lists every trainer; the home page shows only the ones with `home: true` (keep it to a few) and links to it. Trainers go back to `/labs/`.
- `catalog.js` is the only list. A new trainer needs: an entry there (group, `phase` of the flight, texts in es/en), `img/<id>.webp` (800 × 500, under 40 KB, a real capture of the trainer without its interface), its entry in `vite.config.js`, `public/sitemap.xml` and the redirects of `vercel.json`. Use the same id as `shared/pilot/items.js` so that its points show.
- The page loads no trainer and no `three`. The score is downloaded only if the browser has stored progress. English head: `seo.hub`.
- Check: `node scripts/check-labs-hub.mjs`.

## Search engines and link previews (lab pages)

- `src/seo.js` holds name, title, description and picture text of each page. After changing it run `node scripts/localize-heads.mjs --source`, which writes the Spanish head of `labs/**/index.html`; the build stops if they differ.
- The build (`scripts/localize-heads.mjs` with `scripts/lib/lab-pages.mjs`) writes both languages: head, structured data and a text that can be read without JavaScript, taken from the lessons, levels and glossaries. `src/labs/shared/boot.js` removes that text when the trainer starts. The English MCDU page is translated there with `STATIC_EN`.
- A new lab page also needs: its texts in `seo.js` with the id of `catalog.js`, a case in `outline()`, `appRoot()` in its `main.js`, `public/images/labs/<id>.jpg` (1200 × 630, a capture without interface), `Course` in `PAGES` if it is a course, and the date in `public/sitemap.xml`.
- Check: `node scripts/check-seo.mjs`.

## MCDU Trainer

`/labs/mcdu-trainer/` is a vanilla-JS Vite entry (`labs/mcdu-trainer/index.html` → `src/labs/mcdu/`). Plan of the training content: `docs/superpowers/plans/2026-12-25-mcdu-training.md`.

- `engine.js` is the pure model (state `S`, pages `P`, fuel, vertical predictions, `lsk()` and `key()`); no DOM, and only it assigns `S`. `trainer.js` is the page. `navdb.js` holds the fictional navigation data, `i18n.js` the interface and the English page help (Spanish help lives in `engine.js`), `glossary.js` both glossaries.
- Exercises: contract in `levels.js`, content in `levels/`. Every task needs `t`, `h`, `w` in es/en, `ok(d)` and `demo`, the keys that solve it (`demo.js` explains the tokens). "Show me", "Skip" and the check all play the demo. `vary(r)` gives other data for "Repeat without hints"; put every value that varies in the texts as `{key}`.
- `setAir()` places the aircraft in flight; then position, time and fuel count from `S.air`.
- Secondary plan: while it is edited, `S` holds the secondary and `S.act` the active one (`enterSec`/`leaveSec`), so every page works on both. Read the active plan through `onActive(fn)`.
- A task may have `pre(d)`: it runs when the task starts and moves the aircraft. `pages-air.js` (HOLD, WIND, STEP ALTS) and `engine.js` import each other: use the engine there only inside functions.
- `levels/judge.js` (find the error, messages) picks its cases from pools with `{ of(d) }`; always read a task through `taskOf()`. Graded flights: list in `flight-list.js`, content in `flights.js` (lazy, `loadLevel()`), marks in `score.js`. Their phases have `items` and only advance with Check.
- Progress: `localStorage` `qubits.mcdu.progress.v1` (`progress.js`).
- Check: `node scripts/check-mcdu.mjs` (model, every level solved by its demos with standard and varied data, texts in both languages).

- 3D map tab ("Mapa 3D"): `trainer.js` publishes a plain-data `mcdu:plan` snapshot after every interaction (also `window.__mcduPlan`) and fires `mcdu:tab` from `setTab`. `src/labs/mcdu/fpln3d/`: `route.js` (pure projection + simplified profile, `node scripts/check-mcdu-fpln3d.mjs`), `camera.js` (pure orbit/zoom/chase view math), `map.js` (the only module importing `three`, lazy; renders on demand), `tab.js` (eager, three-free wiring: gestures, Follow / Reset, progress slider). Renders only while the tab is selected, on screen and visible; `?debug3d` exposes `window.__mcduMap()`, `?debug3d=nowebgl` forces the fallback.

## Cockpit Intro

Both trainers play a short 3D fly-in on first visit (`localStorage` `qubits.labs.introSeen`, shared) and from a header "Intro" button. `src/labs/shared/intro/`: `intro.js` (eager overlay + decision via `decide.js`), `flyin.js` (the only intro module importing `three`, lazy), `path.js` (pure camera path); flight deck model in `src/labs/shared/three/cockpit.js`. Skipped without WebGL, with reduced motion (auto only) or if three takes > 2 s. `?intro=0` suppresses, `?intro=1` forces, `?debug3d` exposes `window.__intro()`. The fly-in ends framed on the real screen's box in the page (`path.js` `handoff`, selectors in `intro.js`). Checks: `node scripts/check-intro.mjs`. Smoke tests that load a trainer should add `intro=0`. Overlay classes are `labs-intro*` (`.intro` is taken by the level cards).

## PFD Trainer

`/labs/pfd-trainer/` is a Svelte 5 page (Vite entry `labs/pfd-trainer/index.html` → `src/labs/pfd/`); the MCDU trainer is a vanilla-JS Vite entry (`src/labs/mcdu/`). Design: `docs/superpowers/specs/2026-10-09-pfd-trainer-design.md`; plan: `docs/superpowers/plans/2026-10-09-pfd-trainer.md`.

- Contracts: `lib/schema.js` (flight state shape) and `lib/layout.js` (SVG regions, scales, Airbus colours). Instruments in `components/pfd/` are pure views of the state and draw only in their region; clickable parts carry `data-part="<id>"` (content in `content/parts.js`).
- Simulation is plain JS (`lib/sim.js`, `lib/autoflight.js`, `lib/scenarios.js`); `lib/flight.svelte.js` is the only reactive store and runs the fixed-step loop.
- Desktop panel collapses to a right-edge rail (`components/PanelRail.svelte`, state in `localStorage` `qubits.pfd.panelCollapsed`); starting a Fly/Automation level collapses it so PFD and controls sit side by side (≥ 1100px, PFD sticky).
- 3D exterior view: header "3D" toggles `components/Exterior3d.svelte`, which lazy-loads `view3d/exterior.js` (the only module importing `three`, by name so it tree-shakes); pose math in `view3d/pose.js`, procedural model in `src/labs/shared/three/aircraft.js` (takes `THREE` as a parameter, reusable by vanilla pages). Renders only while open, on screen and with the tab visible. `?debug3d` exposes a frame counter, `?debug3d=nowebgl` forces the fallback. Opening it docks it beside the PFD (≥ 1100px, panel collapsed) or scrolls to it; the ground sits at the real radio altitude (`pose.js` `groundDrop`), with runway, gear and shadow near the ground. Shared ground shader: `src/labs/shared/three/ground-grid.js`.
- Manoeuvres mode (third panel tab): `lib/maneuvers.js` (pure: manoeuvre phases with targets, tolerances and scan order, the `instructor` that flies them with stick and lever, `createRun`/`scoreRun`, best grades in `localStorage` `qubits.pfd.maneuvers.v1`), `lib/maneuver.svelte.js` (session store `mv`), `components/Maneuvers.svelte` (list), `ManeuverBar.svelte` (live deviations, debrief charts) and `components/pfd/Bands.svelte` (tolerance bands on the tapes). The scan highlight reuses the `highlight` prop. Above 33° of bank the manual law stops compensating the turn (`sim.js`).
- The PFD draws `displayed` (render-interpolated view of `flight`, `lib/interp.js`); logic reads `flight`.
- The English page is written by `scripts/localize-heads.mjs` from `seo.pfd`; in `vite dev`, `/en/labs/pfd-trainer/` falls back to the landing, so test English on a build (`npm run build && npm run preview`).
- Feedback: with `VITE_WEB3FORMS_FEEDBACK_KEY` set, the page lazy-loads the shared panel (`src/labs/shared/feedback/`).
- The MCDU trainer promotes the PFD from a left-edge tab (`src/labs/shared/pfd-promo.js`, expands once per session; `?pfdPromo=expand` forces it).
- Checks (from `landing-page-svelte/`): `node scripts/check-pfd.mjs` (flight model/autoflight), `node scripts/check-pfd-content.mjs` (ES/EN content coverage), `node scripts/check-pfd-exercises.mjs` (plays every Fly/Automation exercise against the sim), `node scripts/check-pfd-3d.mjs` (3D pose math + procedural model), `node scripts/check-pfd-maneuvers.mjs` (the instructor flies every manoeuvre, scoring, storage).

## E6B Trainer

`/labs/e6b-trainer/` is a Svelte 5 page (Vite entry `labs/e6b-trainer/index.html` → `src/labs/e6b/`), a mechanical E6B flight computer (both faces) built as interactive SVG. Docs: spec `docs/superpowers/specs/2026-10-09-e6b-trainer-design.md`, plan `docs/superpowers/plans/2026-10-09-e6b-trainer.md`, traditional use `docs/e6b/uso-tradicional-e6b.md`.

- Structure: `lib/` (pure JS: `scales.js` log scales + ISA, `wind.js` wind triangle and wind-face geometry, `answers.js` typed-answer parsing/tolerance, `practice.js` seeded problem generator), `content/` (`parts.js`, `guide.js`, `glossary.js`, `exercises.js`), `components/` (instrument `E6b.svelte`, `CalcFace`, `WindFace`, `Lupa`; shell `Panel`, `PanelRail`, `Exercises`, `Practice`, `TaskBar`, `AnswerFields`, `DemoBar`, `ExplainCard`, `Glossary`).
- Store: `lib/e6b.svelte.js` (`e6b`: face, rot, cursor, dir, slide, dots, pencil, dragging; `applyState`, `resetState`, `animateTo`) is the only reactive module. Instruments are pure views of it and mark clickable parts with `data-part="<id>"`.
- Exercise contract: `{ id, level, setup?, part?, explain?, task, hint, why, check?(s, ctx) | quiz | answers[], demo? }`. `check` is evaluated by `App.svelte` in an `$effect` only while `e6b.dragging` is false (and on part clicks, `ctx.lastPart`); typed `answers` use `parseAnswer`/`isClose`; `demo` (Show me) is a list of state patches with a caption, played by `DemoBar.svelte` through `animateTo` (also used by Practice).
- Practice: `lib/practice.js` `generate(kind, seed)` is deterministic per seed (kinds tsd, fuel, conv, tas, da, wind, navlog); streak and best streak live in `localStorage` `qubits.e6b.practice.v1`, progress in `qubits.e6b.progress.v1`, panel state in `qubits.e6b.panelCollapsed`.
- Shell mirrors the PFD trainer (header, collapsible panel/rail, bottom sheet ≤ 980px, glossary, toast, lazy feedback panel with `VITE_WEB3FORMS_FEEDBACK_KEY`). English head is written by `scripts/localize-heads.mjs` from `seo.e6b`.
- Checks (from `landing-page-svelte/`): `node scripts/check-e6b.mjs` (scales, atmosphere, wind, answers, generator), `node scripts/check-e6b-content.mjs` (content coverage, exercises and demos against the model).

## G1000 Course

`/labs/g1000-trainer/` is a Svelte 5 page (Vite entry `labs/g1000-trainer/index.html` → `src/labs/g1000/`): a guided Garmin G1000 (C172 NAV III) course with a live 2D G1000 and 3D scenes. Docs: spec `docs/superpowers/specs/2026-10-09-g1000-course-design.md`, plan `docs/superpowers/plans/2026-10-09-g1000-course.md`, syllabus sources `docs/g1000/pensum.md`.

- Model (pure JS, `lib/`): `world.js` (fictional airports/VORs/fixes, variation 0), `nav.js`, `state.js` (`createState(scenario)`), `guidance.js`, `sim.js` (instructor-flown kinematic C172, power-up timeline, FPL sequencing), `softkeys.js`, `pages.js`, `avionics.js` (`dispatch(state, event)` for every control → toast key). `g1000.svelte.js` is the only rune store (`g`, `send`, `reset`, loop).
- 2D G1000: `components/gdu/` are pure SVG views of the store; colours are presentation attributes (the 3D cockpit serializes `#gdu-pfd > svg` / `#gdu-mfd > svg` into textures). Clickable regions carry `data-part` (content in `content/parts.js`).
- Lessons: `content/lessons.js` (steps scene / explain / task / quiz; a task has `setup`, `check(s, ctx)` and a replayable `demo`). Progress in `localStorage` `qubits.g1000.progress.v1`, position `qubits.g1000.pos.v1`, unit view (All / PFD / MFD / Audio) `qubits.g1000.view.v1`, panel `qubits.g1000.panelCollapsed`. "Ampliar" makes the course column full-window (Esc exits). MVP2/MVP3 roadmap in the spec.
- 3D: `view3d/director.js` is the only module importing `three` (lazy). Renders on demand (scene cross-fade, hover highlight, screen textures redrawn only when their SVG changes). Cockpit model `src/labs/shared/three/c172-panel.js`, LRU data `content/lru.js`. SVG fallback without WebGL; `?debug3d` exposes `window.__g1000_3d()`, `?debug3d=nowebgl` forces the fallback.
- English head written by `scripts/localize-heads.mjs` from `seo.g1000`.
- Checks (from `landing-page-svelte/`): `node scripts/check-g1000.mjs` (world, nav, sim, avionics), `node scripts/check-g1000-content.mjs` (content coverage, every task solved by replaying its demo, progress storage), `node scripts/check-g1000-3d.mjs` (framing, explosion maths, procedural panel).


## Real airports (landing simulator)

- Free flight in `src/labs/ldg/` can be flown at the fictional SQ07 or at real runways: KSFO 28R, KJFK 31L, KSAN 27, MROC 07. Lessons always use SQ07. Test URL: `?airport=KSFO` (with `?scenario=`, `?autopilot=1`, `?debug`).
- `src/labs/shared/world/airports.js` is the catalogue. Its numbers are in `airports.data.js`, written by `scripts/import-airports.mjs` from the FAA CIFP file (28-day cycles); do not edit them by hand. `Runway.hdg` is the true course; displays show `magnetic(hdg, runway)`.
- `src/labs/shared/world/terrain/*.png` (sea near, sea far, height) come from `scripts/build-airport-terrain.mjs`; `terrain.js` reads them. One picture is loaded, only when its airport is chosen.
- `src/labs/shared/three/site.js` draws sea, hills, city and the other runways; `outdoor.js` `place(runway, layout, airport)` swaps airports. Houses, terminal and towers are approximate.
- `RUNWAY` in `ldg/lib/sim.js` keeps its identity; change it with `setRunway()`. Scenario winds are written for course 070 and turned with the runway; touchdown bands move with `aimM`. Best results use the key `KSFO:final3`; SQ07 keeps the plain scenario id.
- Radio altitude is the height above the runway, also over hills.
- The page's legal note must keep the FAA date, the USGS credit and "not for navigation".
- Costa Rica (MROC here; MRPV 10 in the C172, `LIGHT_AIRPORTS`): numbers are typed by hand in `airports-cr.data.js` from the Costa Rican AIP (`AIP_AMENDMENT`, `AIP_EFFECTIVE`; index https://www.cocesna.org/aipca/history.html). To renew, compare runway names, thresholds, elevations and frequencies, then change the amendment. No reuse terms were found: restate facts, never copy charts or text. `CrNotice.svelte` (text in `cr-notice.js`) must be visible wherever one of these airports is chosen; this is the owner's condition.
- Airports with `RELIEF` in `terrain.js` store signed heights around the runway and draw all the land from them (valleys below the runway). `rural`, `taxi`, `grass`, `clear`, `hangars` and `hall` in `airports.js` shape the surroundings. The runway itself is level; the MROC text says so.
- Check: `node scripts/check-airports.mjs`.

## Published Departures (737 MAX takeoff)

The takeoff page can fly three FAA departures instead of the straight climb: KSFO 28R TRUKN TWO, KJFK 31L SKORR SIX (YNKEE), KSAN 27 ZZOOO FOUR (CENZA). Test URL: `/labs/takeoff-trainer/?departure=KJFK` (with `?autopilot=1&rate=8`, `?debug`).

- Data: `src/labs/shared/world/departures.data.js`, written by `scripts/import-airports.mjs` together with the airports, from the same FAA CIFP file; do not edit by hand. Names, top altitudes and texts are in `departures.js`, read from the charts: compare them again when the data is renewed.
- `src/labs/shared/flight/route.js` (pure) draws the line to follow and says which track, height and speed apply; the line is laid again from the aircraft's position when the first turn begins. KSAN has no coded height for the first turn: the general 400 ft rule is added (`added: true`). `departure-run.js` records and grades: one letter less for each fault.
- Views in `src/labs/shared/departures/` know nothing of the 737. The link to the simulator is `src/labs/tko/lib/departure.svelte.js` (`choose`, `begin`, `pilot`, `tick`, `publish`, `finish`, `nav`), called from `session.svelte.js` and `App.svelte`. Free flight only: lessons and the takeoff grade stay on the practice runway. The 737's displays draw the route and its director follows it (`nav`). A departure never ends at 3,000 ft but at its last fix, 6 NM off the route, or in a hill.
- The chart must keep the cycle and "not for navigation". Best grades: `localStorage` `qubits.tko.departures.v1`.
- Check: `node scripts/check-departures.mjs`.

## C172 Simulator

`/labs/c172-trainer/` is a Svelte 5 page (Vite entry `labs/c172-trainer/index.html` → `src/labs/c172/`): a hand-flown Cessna 172S with the analogue panel, lessons and graded manoeuvres. Docs: spec `docs/superpowers/specs/2026-12-24-c172-simulator-design.md`, plan `docs/superpowers/plans/2026-12-24-c172-simulator.md`.

- Model (pure JS, `lib/`): `aircraft.js` holds every number; `sim.js` (`step` at 1/60 s, setters, `trimFor`), `world.js` (fictional SQ01, runway 09), `scenarios.js`, `instructor.js` (flies the demos through the same setters as the visitor), `maneuvers.js`, `outside.js` (windshield projection), `layout.js` (panel geometry and scales), `input-profile.js`. A state with `crashed` set stops time.
- Airport: free flight can use MRPV (`settings.airport`, `?airport=MRPV`); lessons and manoeuvres always go back to SQ01 (`setUp`). `AIRPORT`, `RUNWAY` and `PATTERN` in `world.js` keep their identity, change them with `setAirport()`. The simulation always flies in SQ01's frame (runway 09): `toTrue`, `asSeen` and `compass` turn it to the real one for maps and dials. `groundFt` gives the relief; hitting it is the crash `'hill'`. Check: `check-c172-airport.mjs`.
- Store: `lib/flight.svelte.js` steps a plain object and mirrors it to `flight` (reactive) once per frame; views draw `displayed` (render-interpolated). Never write to the mirror: use the exported functions. `onTick` passes the simulation object itself. `lib/maneuver.svelte.js` is the manoeuvre session on top of the shared run engine `src/labs/shared/maneuvers/run.js`.
- Input: keyboard, controllers and the on-screen pad all go through `src/labs/shared/input/` (`C172_PROFILE` changes the defaults; airliner actions are unbound). The yoke gets lighter with speed and reaches full travel when held.
- Panel: `components/panel/` are pure SVG views in one 960 × 640 drawing; clickable parts carry `data-part` (text in `content/parts.js`), outlines in `layout.js` `outlineOf`.
- Lessons: `content/lessons.js` (`setup`, `check(s, ctx)`, `hold`, `lost`, `quiz`, `demo` flown by the instructor in the checks).
- Pedals and wind: the ball (`slip`) is also a sideslip angle (`BETA_MAX`), so `hdg` and `track` differ in a slip or a crosswind. Lessons and manoeuvres with `pedals: true` turn `autoRudder` off on the state only; `restoreRudder()` gives the visitor's setting back. Read `flight.autoRudder`, not `settings.autoRudder`. Winds of the picker in `scenarios.js` (`WINDS`, `setCrosswind`); windsock in `src/labs/shared/world/windsock.js` (pure) and `three/windsock.js`. Plan: `docs/superpowers/plans/2026-12-25-c172-pedals-crosswind-sound.md`.
- Sound: off by default (`settings.sound`, header button or `M`). `lib/sound.svelte.js` creates the AudioContext in a gesture and lazy-loads `audio/audio.js` (all synthesised; `mix` is pure). `?debug` also exposes `window.__c172sound()`.
- 3D outside view: `components/World3d.svelte` lazy-loads `view3d/world3d.js` (the only module importing `three`); aircraft `src/labs/shared/three/c172.js`, world `outdoor.js` with the camera at the origin. Dragging goes around the aeroplane (`touch-action: pan-y`, so a page swipe still scrolls). Renders only while open, on screen and with the tab visible.
- 3D cockpit: header button "Cabina" (`components/Cockpit3d.svelte`, full window) lazy-loads `view3d/cockpit3d.js`: deck `src/labs/shared/three/deck-c172.js`, dial faces `view3d/faces.js` (painted once from the scales in `layout.js`; only needles move), poses and views `lib/deck-pose.js`, drawn with the shared `cockpit-view.js`. That scene has no lamps: use flat materials. The ailerons and flaps on the visible wings, the magnetic compass and the oil gauge follow the state; the fuel and vacuum gauges are painted. The strip, messages and controls are the page's own, passed as snippets. Without WebGL or on a lost context it goes back to the panel, paused. `?cockpit=1&scenario=runway` opens it directly; `?debug3d` exposes `window.__c172_cockpit()`.
- `localStorage`: `qubits.c172.settings.v1`, `.progress.v1`, `.maneuvers.v1`, `.view3d`, `.cockpit`, `.panelCollapsed`. Debug: `?debug` (`window.__c172()`), `?debug3d` (`window.__c172_3d()`), `?debug3d=nowebgl`.
- Checks (from `landing-page-svelte/`): `check-c172.mjs` (performance figures, handling), `check-c172-maneuvers.mjs` (the instructor passes every manoeuvre), `check-c172-content.mjs` (texts, lessons solved by their demo), `check-c172-3d.mjs` (scales, windshield, input, 3D model), `check-c172-cockpit.mjs` (needles against the panel, poses, view, weight), `check-labs-motion.mjs` (what moves in the 3D views).

## Shared 3D Look and Motion (C172 and 737)

- Opt-in, so the A320 cockpit stays as it is: `outdoor.js` / `cockpit-view.js` take `rich: true` (clouds `clouds.js`, runway lamps `lamps.js`); `deckKit(THREE, group, finish, glass)` takes `sunlit` and `glazed` from `gloss.js` when the deck gets a `sun`.
- `gloss.js`: sky reflection and markings drawn in the shader (doors, windows, livery) without textures; keep `sunlit` per vertex, per pixel is too slow for phones. `airframe.js`: wings, bodies and wheels. `shadow.js`, `propeller.js` (blades blurred by rpm), `lamps.js` (beacon, strobes, landing lights).
- `shared/flight/feel.js`: head movement (acceleration, runway, load, buffet, touchdown), bounded by `FEEL_MAX`, off with `prefers-reduced-motion`, still while paused. It goes in as `view.head` plus a small turn; it never touches the simulation.
- 737 levers: `handle()` in `tko/lib/deck-pose.js` moves them at the speed of a hand; `setPose` itself stays immediate. The MAX gear lever has two positions (UP, DN), no OFF: FAA FSB report of the 737, "New Two-Position Landing Gear Control Lever".
- Both cockpits lower their sharpness on slow devices with `ldg/lib/quality.js` (`?quality=` fixes it on the 737).

## Takeoff Simulator (737 MAX)

`labs/takeoff-trainer/` (`src/labs/tko/`): 737 MAX takeoff from the 3D cockpit, with eight lessons, grade and replay. Published on 2026-12-25. Plan and status: `docs/superpowers/plans/2026-12-24-takeoff-simulators.md`.
- Shared with the A320 landing simulator: flight model `src/labs/shared/flight/{jet,jet-systems}.js` (`createJet({ aircraft, runway, laws, outcomes })`), cockpit and outside view `src/labs/shared/three/{cockpit-view,outdoor,deck-shape}.js`, replay scene `src/labs/ldg/view3d/replay-scene.js` (its 4th parameter is the aircraft), cameras, sound engine, styles and the HUD. After changing the flight model run `check-jet.mjs`, which compares ten A320 flights with a recording (`scripts/record-ldg-trace.mjs` redoes it, only for an intended A320 change).
- Stores: `lib/flight.svelte.js` (state, loop, events, recording), `lib/session.svelte.js` (what the visitor is doing), `lib/replay.svelte.js`, `lib/cockpit.svelte.js` (head, sound, captions). The moments of a run (80 kt, V1, lift-off, gear up…) come from `lib/events.js`; calls, grade, lessons and replay marks all use them.
- 737 only: `lib/aircraft-737.js` (every number), `shared/three/deck-737.js` (cockpit), `view3d/displays.js`, `shared/three/aircraft-737.js` (outside), `audio/voice/` (synthetic voice). The tail of the model must touch the runway at the angle of the simulation: a check covers it.
- V speeds are derived, not book values. Lessons and grade only use the fictional runway. On the touch screen one button does what comes next (`lib/touch-action.js`) and the yoke also steers on the ground.
- `localStorage`: `qubits.tko.settings.v1`, `.progress.v1`, `.lessons.v1`. Address options: `?scenario=`, `?lesson=`, `?view=`, `?debug` (`window.__tko()`), `?autopilot=1&rate=8`, `?debug3d=nowebgl`.
- Overhead panel ("Superior") and its study page: see the next section. State in `tko/lib/overhead.js`; loaded when the view is first opened; the flight waits meanwhile and nothing in the panel changes it. Test URL: `?view=overhead`.
- Checks: `check-tko.mjs` (aircraft and handling), `check-tko-cockpit.mjs` (cockpit, displays, outside model), `check-tko-content.mjs` (lessons solved by their demonstration, grade, replay, texts).

## Overhead panels (737 MAX and A320)

One engine, two aircraft. Specs and plans: `docs/superpowers/*/2026-12-25-{737,a320}-overhead-panel*`. Both are published (the A320 is `labs/a320-overhead/`, and "Superior" in the landing simulator).
- Engine, `src/labs/shared/overhead/`: `panel.js` (how a panel is described), `controls.js`, `engraving.js` (drawing), `view.js`, `gestures.js`, `sound.js`, `desk.js` (what a tap does), `cockpit.svelte.js` (the panel in a simulator), `ItemCard.svelte`, `OverheadBar.svelte`. 3D in `shared/three/overhead.js` (`setState` says where things go, `tick` moves them), shapes in `overhead-parts.js`.
- One folder for each aircraft, `overhead737/` and `overhead320/`, put together in its `kit.js`: `panel.js` (place and label of each item, mm; `source: 'M'` = not confirmed), `systems.js` (rules of the lights), `faces.js` (gauges), `content/{es,en}.js` (short text), `content/more.{es,en}.js` (long help, loaded after the card), `help.js` (related items and sources). The A320 also has `art.js`: panels that are only drawn (`still: true`); what changes on them, such as the radio frequencies, is in their `windows`. Draw changing pictures from `SCREENS`, not from `GAUGES`.
- A320: CFM56 engines, neo differences on the cards. Its buttons are of kind `korry`, with up to two legends, whose ids are the button's plus the word (`bleed1Off`). Whether the engines run is not decided on the panel: it comes in `ctx.engines`. MCAS is named only in SPEED TRIM FAIL of the 737.
- Study page, `src/labs/ovh/`, without `three`: one entry for each aircraft (`main.js`, `main-a320.js`, `aircraft/*.js`, `content/tours-*.js`); questions in `lib/quiz.js`, printed sheets in `lib/print.js` (SVG in mm of paper; the cuts of the poster look for the place where they cross least, and a check makes sure that no control of the A320 is cut). After changing the print styles, print to PDF and look at every page. Test URLs: `?mode=learn|quiz|print`, `?debug` (`window.__ovh`).
- Checks: `check-overhead{,-content,-3d,-page}.mjs` and `check-a320-overhead{,-content,-3d,-page}.mjs`; `-page` plays every tour: run it after changing the rules of the lights. After changing the engine, run all eight.

## Weather course

`labs/weather-course/` (`src/labs/wx/`): aviation weather for private and commercial level, eight modules, 25 lessons, practice, eight graded flights and a glossary. Published on 2026-12-26. Spec and status: `docs/superpowers/specs/2026-12-25-weather-course-design.md`.
- No `three`: each picture is a canvas 2D scene in `art/`, listed in `art/scenes.js` and loaded when needed: `{ id, draw(g, W, H, state, t, env), labels(state, lang, W, H), controls, ready?, report? }`. `components/Stage.svelte` glides the numbers, places the labels as HTML inside the picture and off each other, and stops drawing out of sight. With reduced motion a scene must still teach its idea as a fixed picture.
- Text drawn on the canvas is 12 px or more. Give shorter labels when `W < 420`, and look at 320 px wide and at 844x390.
- The rules are pure files in `lib/` (`metar.js` reads METAR and TAF, `air.js` the standard atmosphere, `fuel.js`, `warned.js` the SIGMET, `case.js` the grade of a flight). Pictures, practice and grade use the same functions, so a drawing cannot disagree with its text.
- Lessons in `content/m1.js` to `m8.js`; a task has its goal, its hint and a solution that "Muéstrame" sets. Reports are invented for training and say so. Rain figures: `content/climate.js` (IMN averages). Nothing is copied from Jeppesen; sources in `content/sources.js`.
- Relief maps `img/{cr,region}.webp` come from `scripts/build-weather-maps.py`; their limits must match `lib/map.js`.
- `localStorage`: `qubits.wx.progress.v1`. Address options: `?lesson=<id>`, `?mode=practice|flights|words`, `?debug` (`window.__wx.set({ id, ...values }, keys)`).
- The tabs come with the page, and lessons and scenes are fetched when the page is idle (`shared/reload.js`). A click must not depend on the network: the security check of the host answers 429 to files too, and only a full visit passes it, so a lesson that does not load opens the page again once.
- Checks: `check-wx.mjs` (reports, air, fuel, practice, grade), `check-wx-content.mjs` (every task solved by its solution, both languages, flights). After changing a scene, look at it with the visual reviewer.

## Navigation Chart Course

`labs/chart-trainer/` (`src/labs/chart/`), plan `docs/superpowers/plans/2026-12-25-chart-course.md`. Eight lessons, four graded flights, free look and a route measurer.
- The board is flat metres east/north of KSAN (`lib/geo.js`), the frame of the real airports, so chart, terrain (`shared/world/terrain`) and airspace lie on each other. Heights are drawn ×3 (`RAISE`), and the page says so.
- Data: `data/*.webp` is the FAA San Diego terminal chart (public domain) resampled by `scripts/import-chart.py`; `data/airspace.js` comes from the FAA CIFP by `scripts/import-airspace.mjs`. The chart expires (`EDITION` in `geo.js`): a new edition means both imports, `EDITION`, the dates in `i18n.js` `legal`, a look at the positions in `content/places.js`, and the numbers quoted in the lesson texts. Never retouch the chart; keep the credit and "not for navigation".
- `view3d/board3d.js` is the only module with `three`, loaded by `Board.svelte`; it draws on demand. Each airspace class is depth first and then tint, so volumes do not pile up; the aeroplane and its route go in a second pass over everything. `Flat.svelte` shows the same in SVG and is the fallback without WebGL. Both read only `lib/store.svelte.js` (`board`).
- A step of `content/lessons.js` asks one thing (`tap`, `pick`, `alt`, `dial`, `clock` or `round`); in `pick` the first option is the right one and the page shuffles. "Muéstrame" finishes a lesson without points (`own`). After adding a lesson: `node scripts/build-pilot-items.mjs`.
- Lessons 5–8 are in `content/navigation.js`; their figures come from `lib/plotter.js` (`navlog`, `drift`, `arrowsOf`, `planeOf`; wind from the E6B's `solveWind`), and the check compares the texts with them, also the class B floors over the practice route. What a step draws is data in `Show` (`route`, `rose`, `wind`, `trip`, `lines`, `labels`); `then` adds to it once solved and `fit` frames it on any screen. A new kind of line needs its colour in `board3d.js` and `Flat.svelte`. Spanish terms as in the E6B trainer: derrota = course, rumbo = heading.
- Flights: `content/flights.js` (plan questions, first option right; `legs`, `forecast` against `real` wind, `events` that stop the flight: `fix`, `divert`, `pick`) flown by the pure `lib/flight.js` (`advance`, `warning`, `review`, `gradeOf`: one letter less per fault, two for class B without a clearance, D without arriving). `Fly.svelte` moves the aeroplane through `board.me`, `board.track` and `board.follow`, never by replacing `board.show` on every frame, because that rebuilds the rings. In the flight `where` the aeroplane must not be drawn before the end; `Sights.svelte` shows what is around. The check flies every flight over the real relief. Best grades are in `flights` of the progress key.
- `Cut.svelte` is the side view of the flat chart (on a phone, inside the card). `Board.svelte` places every name over the drawing: they avoid each other, the marks and the buttons, so look at 320 and 390 px after touching a view. A route counts a mast (`withMast`, 500 ft over its tip) because the relief is smoothed. Reviewed with `revisor-visual` (3 rounds).
- Checks: `check-chart.mjs`, `check-chart-content.mjs`. Test URLs: `?mode=explore`, `?lesson=scale|terrain|airports|airspace|course|wind|pilotage|lost`, `?mode=fly`, `?flight=first|gust|where|plans` (with `mode=fly`), `?view=flat`, `?debug` (`window.__chart`, and `window.__flight` with `aim()`, which sets the right heading), `?debug3d` (`window.__chart3d`), `?debug3d=nowebgl`.

## Points, ranks and badges (all trainers)

`src/labs/shared/pilot/` and the page `/labs/logbook/` (`src/labs/logbook/`). Plan and rules: `docs/superpowers/plans/2026-12-25-points-and-badges.md`.
- The score (`localStorage`, `qubits.pilot.v1`: best points per item, badges, stamps) is worked out from the progress that each trainer stores; `sources.js` holds those keys and their valid shapes, `points.js` the points and ranks, `badges.js` the badges, `medals.js` their drawings, `store.js` `sync()`.
- A new badge needs its entry in `ART` of `medals.js` (check-pilot fails without it): shape by family (shield: flights; octagon: instruments and panels; hexagon: courses; circle: all the simulators), enamel, and one simple picture inside about ±44 units, with no fonts, filters or files, because the same SVG is painted into the pictures to download (`logbook/share.js`). Look at it at 36 px too. The trainers load `medals.js` only when a badge is won.
- After adding a lesson, exercise, graded flight or airport: `node scripts/build-pilot-items.mjs` (writes `items.js` and `names.js`). A new function that stores progress must call `noteProgress()` from `note.js` once, never in the simulation loop. A new trainer: its key in `sources.js`, its cases in `points.js`, its list in the build script, its name in `logbook/i18n.js` and `mountPilot()` in its `main.js`.
- Points are never taken away. What the instructor flies must not be stored as progress; the MCDU levels keep `own` and `aid` for that. The tours of the overhead page do the same: `tours` is finished, `own` is finished without "Hazlo por mí" (keys `qubits.ovh.progress.v1` and `qubits.ovh320.progress.v1`, `createProgress` in `ovh/lib/progress.js`; it takes over the progress kept earlier in `qubits.ovh.v1`).
- Check: `node scripts/check-pilot.mjs`.

## Landing Simulator: touch controls and settings

On-screen controls in `src/labs/ldg/components/TouchControls.svelte`: a new action that a lesson needs also needs a button there and its id in `TOUCH_KEYS` (`content/controls.js`; checked by `check-ldg-content.mjs`). Settings in `components/Settings.svelte` (texts in `content/settings.js`, valid values in `lib/settings.js`), controller set-up in `components/Bindings.svelte`. Details: the plan, section "Touch controls, settings and links".

## Landing Simulator: guide and glossary

`src/labs/ldg/content/guide.js` and `content/glossary.js`, shown by `components/Guide.svelte` (lazy; opened from the header, the start and the pause screens) with the drawings of `GuideFigure.svelte`. In the guide, `[[id|words]]` is a glossary term that the page explains in place. Limits come from `lib/scoring.js`; the measured figures are in `GUIDE_FACTS`, which `check-ldg-content.mjs` compares with a landing of the reference pilot.

## Landing Simulator: tower radio

`/labs/landing-trainer/` (`src/labs/ldg/`; plan `docs/superpowers/plans/2026-12-24-landing-simulator.md`, section "Tower radio"). Messages and winds in `content/atc.js`, timing in `lib/radio.js`, clips in `audio/radio/` made by `scripts/generate-atc-voices.py` (Kokoro, Apache-2.0). A new wind in a situation or lesson, or a new airport, needs new clips. Check: `node scripts/check-ldg-atc.mjs`. Do not use LiveATC.net audio: its terms do not allow it.
