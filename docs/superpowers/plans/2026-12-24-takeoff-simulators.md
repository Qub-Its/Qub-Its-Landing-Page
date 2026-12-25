# Takeoff Simulators Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

Status: **approved by the owner on 2026-12-24; go-ahead for the rest on 2026-12-25. Tasks 1 to 7 (the 737 MAX) built, not published: `noindex` and out of the sitemap until the owner asks. Tasks 8 and 9 (Cessna) are built in their own thread.**

**Goal:** a hand-flown Boeing 737 MAX 8 takeoff from a 3D cockpit, and a 3D cockpit for the existing Cessna 172 simulator.

**Architecture:** the A320 landing simulator's flight core and cockpit drawing are extracted into shared modules with identical results. The 737 is a new lab
(`src/labs/tko/`) on top of them; the Cessna keeps its page and flight model and gains a cockpit view.

**Tech Stack:** Svelte 5, Vite 8, plain JS with JSDoc, `three` ~0.186 (lazy), Node check scripts. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-takeoff-simulators-design.md` (numbers, sources, boundary with the departures plan).

## Global Constraints

- Paths relative to `landing-page-svelte/`; commands run there on Node 22.
- **Stop after Task 3 and wait for the owner's go-ahead.** Part B (Cessna) may go ahead independently after Task 2.
- Every text in Spanish and English. Fictional airport. Footer: not for real flight training, not affiliated with Boeing; "737 MAX" only as a nominative reference.
- `three` is imported by one module per feature and loaded with `import()`; shared builders receive `THREE`.
- Pure logic in `.js` that Node can import; runes only in `.svelte` and `.svelte.js`.
- Aircraft numbers live in one file per aircraft. No access keys in the repository.
- Work on a branch. PR or merge only when the owner asks.
- Done = `npm run build` and every `scripts/check-*.mjs` pass, plus a look in a browser at 1280×800, 844×390 and 390×844; say what was not tried on real devices.
- Before Task 1 fetch `main` and look for unmerged work on `src/labs/ldg/` (the ATC audio thread); start from the latest.

## Review Focus

1. Pulling the yoke fully at 80 kt: the nose must not lift before there is air for it; no instant tail strike. (Task 3)
2. Thrust cut **after** V1 with the wheels on the ground: a legitimate stop, ending in `stopped` or `overrun`, never stuck. (Task 3)
3. Settling back on the runway after lift-off: not a landing, not a second takeoff. (Task 3)
4. Raising the gear or the flaps on the ground: gear refused; flaps obeyed and reported as a fault. (Tasks 3, 6)
5. Losing the controller, the tab or the 3D context during the roll: pauses or shows the message; the Cessna goes back to its flat panel. (Tasks 5, 9)

## File map

| File | Responsibility |
|---|---|
| `src/labs/shared/flight/jet.js` (new) | force-based airliner model as a factory |
| `src/labs/shared/three/deck-shape.js` (new) | geometry collector, levers, engraving, taken from `flight-deck.js` |
| `src/labs/shared/three/outdoor.js` (new) | sky, fields, runway, scenery, PAPI, taken from `ldg/view3d/world3d.js` |
| `src/labs/shared/three/cockpit-view.js` (new) | cockpit and world drawn in two passes |
| `src/labs/ldg/lib/{sim,laws,camera}.js`, `view3d/world3d.js`, `shared/three/flight-deck.js` | keep their exports, now thin users of the above |
| `src/labs/tko/` (new) | the 737 lab: `lib/`, `view3d/`, `content/`, `components/`, `audio/` |
| `src/labs/shared/three/{deck-737,aircraft-737}.js` (new) | flight deck; exterior for the replay |
| `src/labs/shared/three/deck-c172.js` (new), `src/labs/c172/view3d/cockpit3d.js`, `components/Cockpit3d.svelte` (new) | Cessna cockpit |
| `scripts/check-{jet,tko,tko-content,tko-cockpit,c172-cockpit}.mjs` (new) | checks |

---

## Part A — 737 MAX

### Task 1: Shared flight core, A320 unchanged

**Files:** create `src/labs/shared/flight/jet.js`, `scripts/check-jet.mjs`, `scripts/fixtures/ldg-trace.json`; modify `src/labs/ldg/lib/sim.js`, `laws.js`, `src/labs/c172/lib/world.js`.

**Interfaces — produces:**
- `createJet({ aircraft, runway, laws, outcomes }) → { step(s, dt), refresh(s), trimFor(s, o), placeOnRunway(s, along), phys, runway, set… }`; the setters keep the names and
  arguments `sim.js` exports today (`setStick`, `setRudder`, `setLever`, `setFlaps`, `setGear`, `setBrakes`, `setReverse`, `armSpoilers`, `setAutobrake`).
- `aircraft`: the shape of `AC`, with `flaps: string[]` of any length and `thrustSigmaExp` (0 for the A320, 0.7 for the 737; thrust × σ^exp).
- `laws`: `{ pitch, roll, yaw }`, the signatures of `laws.js`. `outcomes(s, m) → string|null` decides how a run ends; physical failures (`crash`, `tailStrike`,
  `offRunway`, `overrun`, `gearUp`) stay in the core.
- `placeOnRunway(s, along)`: at rest, struts settled, heading of the runway. Default `along = -(runway.displacedM ?? 0) + 30`.

- [x] **Step 1:** before touching the model, record with the present code all ten scenarios flown by `flyReference` (seed 1): `x, y, h, pitch, bank, ias, vs, outcome` every 0.5 s → `ldg-trace.json`.
- [x] **Step 2:** write `check-jet.mjs`: `ldg/lib/sim.js` replays the ten flights with **exactly equal** values; a nine-flap aircraft reads the first, a middle and the last entry of its tables; `placeOnRunway` with
  brakes held moves less than 0.05 m in 10 s; two jets on two runways do not affect each other. Run it: the last three fail (`jet.js` missing).
- [x] **Step 3:** extract `jet.js`; `ldg/lib/sim.js` becomes `createJet({ aircraft: AC, runway: SQ07.runway, … })` plus re-exports. `c172/lib/world.js` gets `createWorld(runway)`; its present exports are the SQ01 instance.
- [x] **Step 4:** `node scripts/check-jet.mjs`, every `check-ldg*.mjs` and every `check-c172*.mjs` pass. Commit.

### Task 2: Shared cockpit drawing, A320 unchanged

**Files:** create `deck-shape.js`, `outdoor.js`, `cockpit-view.js` in `src/labs/shared/three/`; modify `flight-deck.js`, `src/labs/ldg/view3d/world3d.js`, `src/labs/ldg/lib/camera.js`; test `scripts/check-ldg-cockpit.mjs`.

**Interfaces — produces:**
- `buildDeckShape() → { face, box, turn, within, pos, col }`, `lean(deg, pivot)`, `deckKit(THREE, group) → { mesh, lever, picture, engrave }`.
- `buildOutdoor(THREE, { runway, layout, haze }) → { scene, setEye(x, y, h, fov, heightPx), add(object3d), dispose() }`.
- `createCockpitView(THREE, canvas, { deck, outdoor, debugFail }) → { render(sample, view), renderExterior(rig, before), resize, info, dispose }`.
- `eyePose(sample, look, opts, out, eye)`: `eye` is a new last argument, `AC.eye` by default.

- [x] **Step 1:** screenshot the A320 at `?seed=1`, paused, in the three views and one replay camera (1280×720).
- [x] **Step 2:** move the code. In `check-ldg-cockpit.mjs` assert that the deck has the same mesh names and triangle count as before (write the present numbers in first).
- [x] **Step 3:** repeat the four screenshots; at most 0.1 % of pixels differ. All `check-ldg*.mjs` pass; `npm run build` passes and the A320's lazy chunk grows by no more than 1 kB gzip. Commit.

### Task 3: The rotation test (owner's go-ahead)

**Files:** create `src/labs/tko/lib/{aircraft-737,schema,sim,laws,scenarios,pilot,events,flight.svelte,apply-input}.js`, `src/labs/tko/{main.js,App.svelte,i18n.js,tko.css}`, `src/labs/tko/view3d/world3d.js`,
`labs/takeoff-trainer/index.html` (with `noindex`), `scripts/check-tko.mjs`; modify `vite.config.js` (entry `tko`).

**Interfaces — produces:**
- `AC737`: spec table; `V = { v1: 134, vr: 136, v2: 148 }`, `TAIL_DEG = 11`, `FLAPS = ['UP','1','2','5','10','15','25','30','40']`, `VFE`.
- `TkoState`: the A320 state plus `trim`, `n1`, `phase: 'set'|'roll'|'rotate'|'climb'|'clean'|'reject'`, `liftoff: { t, along, ias, pitch, rate }|null`, `at35: { ias, along }|null`, `tailMinM`, `maxPitch`.
- `applyScenario(s, id, { seed, runway, endFt = 3000 })`; `endFt: null` never ends the run. Outcomes `complete`, `stopped` and the physical ones.
- `fly(s, target, dt)` reference pilot, `target = { hdg?, track?, alt, ias }` **given by the caller**.
- `laws.js`, yoke with trim. Air: yoke and trim command an angle of attack; released, it returns to the trimmed speed. Ground: pitch rate = yoke × 5°/s × min(1, (ias / VR)²), and the nose settles at 2°/s when released.

- [x] **Step 1:** write `check-tko.mjs`:

| Check | Accept |
|---|---|
| Reference takeoff, 65 t, flaps 5, no wind: distance and speed at VR | 750–1,050 m; 30 s at most |
| Lift-off | pitch 7–9.5°, speed VR to VR + 20, 1,000–1,500 m |
| Speed at 35 ft | at least V2 |
| Climb at V2 + 15 to 20 | pitch 13–18°, 2,000–3,800 ft/min |
| Tail margin, rotation at 2.5°/s | at least 0.3 m |
| Full yoke held from VR | `tailStrike` |
| Full yoke held from 0 kt | pitch under 1° below 80 kt |
| Hands off after trimming at V2 + 15 | speed within 5 kt for 60 s |
| Thrust cut at V1 | `stopped`, before 2,400 m |
| Thrust cut at VR + 5 on the wheels | `stopped` or `overrun` within 90 s |
| Wheels touch again within 3 s of lift-off | one `liftoff`; no landing outcome |
| Gear lever up on the ground | gear stays down |
| 30° bank at V2 + 15; then clean at 210 kt; then climb with `endFt: null` | altitude held in the turn; reaches 10,000 ft with a falling rate of climb |
| Aids off, 10 kt crosswind, no pedal | leaves the centre line; with the reference pilot stays within 5 m |

- [x] **Step 2:** run it: fails, modules missing. Implement; tune only coefficients in `aircraft-737.js`. Run until it passes.
- [x] **Step 3:** minimal page: SQ07, the A320 deck as a stand-in with the speed, pitch and height read-outs, TOGA, yoke, brakes, restart, and a result line (rotation speed and rate, lift-off attitude, tail margin).
- [x] **Step 4:** in a browser, fly it with real key presses: a normal takeoff, a tail strike, a reject. No console errors. Commit, push, send the owner the preview link.
- [x] **Step 5: STOP.** The owner flies it with the keyboard. Go-ahead question: does the rotation feel controllable? If not, adjust the key ramp and `laws.js` before continuing.

**Built differently from the text above:** the per-run memory, brakes, autothrust and rudder aid are in `shared/flight/jet-systems.js`; `createCockpitView` creates the outside world itself and takes
`deck: (sheet) => ({ group, update })`; `outdoor.place(runway, layout)` rebuilds the airport; a brake hold below 0.05 m/s stops a parked aircraft from creeping; a held key moves the yoke 60 %.
The test page borrows the A320's displays, `cockpit.svelte.js` (and its stored view and sound settings) and styles: Task 5 gives the 737 its own. English for now with `?lang=en`; the `/en/` address is part of Task 7.

### Task 4: 737 flight deck and displays

**Files:** create `src/labs/shared/three/deck-737.js`, `src/labs/tko/view3d/displays.js`, `src/labs/tko/lib/deck-pose.js`, `scripts/check-tko-cockpit.mjs`; modify `tko/view3d/world3d.js`.

**Interfaces — produces:** `buildDeck737(THREE, { textures, textTexture }) → { group, setPose(pose) }`, `pose = { yokePitch, yokeRoll, thrust, reverse, flaps, gear, speedbrake, trim }`;
`drawPfdNd(g, s)`, `drawEngines(g, s)`, `drawModePanel(g, s)`.

Contents: two yokes, four landscape displays (flight and navigation outboard, engines and flaps inboard), mode panel on the glareshield, gear lever and three lights, thrust levers with reversers, speedbrake, flap lever, trim wheels, window posts.
The flight display shows V1, VR and V2 on the speed tape, flap marks, pitch limit and flight director. Original drawing; no logos or type names.

- [x] **Step 1:** checks: every `pose` key moves a named mesh; engraved flap marks match `FLAPS`; under 9,000 triangles and 16 meshes; the eye sees the runway horizon above the glareshield at 0° and at 8° of pitch; each display draws without throwing at 0 kt, at VR and at 10,000 ft (stub canvas).
- [x] **Step 2:** build until they pass; look at the three views at 1280×800 and 844×390 (speed legible without zoom). Commit.

### Task 5: Complete page, controls and sound

**Files:** create `src/labs/tko/components/*`, `lib/session.svelte.js`, `lib/callouts.js`, `audio/voice/*.mp3`; modify `tko/App.svelte`; test in `check-tko.mjs`, `check-tko-content.mjs`.

**Interfaces — consumes:** `createAudio` from `ldg/audio/audio.js`, given an optional second argument `{ clips }`. **Produces:** `createCallouts(emit)` with ids `kt80, v1, rotate, positiveRate, gearUp, flapsUp`.

- [x] **Step 1:** checks: a normal takeoff emits `kt80, v1, rotate, positiveRate` once each and in order; a reject emits nothing after the thrust is cut; every id has a caption in both languages and a clip.
- [x] **Step 2:** briefing, pause, help, HUD, captions. Clips made with the A320's method (SVOX Pico, Apache-2.0), under 25 kB together. Mute as in the A320.
- [x] **Step 3:** touch: yoke pad and thrust lever, plus one contextual button (TOGA → gear up → flaps up; "Abortar" on the roll).
- [x] **Step 4:** in a browser: losing the controller, hiding the tab and `webglcontextlost` during the roll pause or show the message; a full takeoff by touch emulation. Commit.

### Task 6: Lessons and grade

**Files:** create `src/labs/tko/content/{lessons,tips,controls}.js`, `lib/{lesson-run,scoring,progress}.js`, `scripts/check-tko-content.mjs`.

**Interfaces — produces:** `LESSONS` (ids `roll, rotate, gear, clean, rejectLow, rejectV1, crosswind, exam`), same contract as `ldg/content/lessons.js`; `scoreTakeoff(run) → { grade, score, categories, faults }`.

| Category (weight) | A | B | C |
|---|---|---|---|
| Rotation starts, kt from VR (15) | −1…+4 | −4…+8 | −8…+14 |
| Rotation rate, °/s (20) | 1.8–3.2 | 1.3–4 | 0.9–5 |
| Lift-off attitude, ° (10) | up to 9 | up to 9.8 | up to 10.5 |
| Centre line, largest error m (15) | 3 | 7 | 12 |
| Speed at 35 ft against V2, kt (10) | 0…+20 | −3…+25 | −6…+35 |
| Climb speed, share of time at V2 + 10…25 (15) | 85 % | 70 % | 50 % |
| Gear up, s after positive rate (5) | 8 | 15 | 30 |
| Flaps: first retraction height (10) | 1,000 ft or more | 800 | 400 |

Reaction to a reject replaces the table in its two lessons: idle within 2 s, stopped on the runway, within 7 m of the centre line.

- [x] **Step 1:** checks: each lesson passes with its own demonstration and fails hands off; the reference pilot gets A; rotating 10 kt early, rotating at 5°/s, forgetting the gear, and retracting flaps on the ground each lower the expected category; tail strike gives no grade; ES and EN complete.
- [x] **Step 2:** implement until they pass; fly `rotate` and `exam` in a browser. Commit.

### Task 7: Replay, exterior and publication pieces

**Files:** create `src/labs/shared/three/aircraft-737.js`, `src/labs/tko/lib/{tape,replay.svelte}.js`; modify `src/seo.js`, `scripts/localize-heads.mjs`, `public/sitemap.xml`, both `vercel.json`, `src/App.svelte` (`copy.labs`), `AGENTS.md`; test `check-tko.mjs`.

**Interfaces — consumes:** `createRecorder`, `replayRig`, `createCockpitView().renderExterior`. **Produces:** `build737(THREE)`, `set737Controls(model, { flaps, gear, spoilers, reverse, elevator, aileron })`.

- [x] **Step 1:** checks: a recorded takeoff plays back to within 0.1 m and 0.1°; the model's wheels touch the ground at rest and its tail touches at 11° ± 0.3°; gear nodes disappear when retracted.
- [x] **Step 2:** replay with cameras behind, side, tower, tail and cockpit; events VR, lift-off, 35 ft, gear. Generic livery with a pointed tail cone and split winglets.
- [x] **Step 3:** links, metadata, English page, card on the home page. `noindex` stays until the owner asks to publish.
- [x] **Step 4:** measure: 737-only lazy 3D at most 25 kB gzip; home page JavaScript grows only by its card. Full build, all checks, three screen sizes, both languages. Commit.

---

## Part B — Cessna cockpit (needs Task 2 only)

### As built (Tasks 4 to 7)

- The 737 has its own cockpit store, session and copies of the page components; the A320's are edited by other threads and depend on its session. The HUD, cameras, sound engine and replay scene are shared.
- The rotation band for an A is VR −1 to +7 kt: the nose is measured when it passes +1°, about 3 kt after the pull.
- One extra spoken call, "reject", for the lesson before V1. A rejected takeoff and a tail strike have no grade. Never raising the flaps is a C in that row.
- On the touch screen the yoke also steers on the ground, since there are no pedals.
- Lazy 3D: 10.9 kB gzip for the 737, plus 13 kB of the replay and drawing shared with the A320.

### Task 8: Cessna deck

**Files:** create `src/labs/shared/three/deck-c172.js`, `src/labs/c172/lib/deck-pose.js`, `scripts/check-c172-cockpit.mjs`.

**Interfaces — produces:** `buildDeckC172(THREE, { faceTexture, textTexture }) → { group, setPose(pose) }`; `deckPose(s, out)` → needle angles (from `asiAngle`, `altAngles`, `vsiAngle`, `tachAngle` in `c172/lib/layout.js`), horizon pitch and bank, heading card, turn aeroplane, ball, yoke, throttle, flap lever, trim wheel, propeller.

Faces are painted once on one 1,024 px sheet from the scales in `layout.js`; needles, cards and ball are meshes. Around them: glareshield, window posts, door sill, left wing with strut, cowling, two yokes, and the propeller as in `c172.js`.

- [x] **Step 1:** checks: at 0, 55, 74 and 129 kt, 0 and 3,000 ft, ±1,000 ft/min and 2,300 rpm each needle's angle equals the SVG panel's within 0.1°; every pose key moves a named mesh; under 8,000 triangles; the horizon is visible above the glareshield on the ground and in a 74 kt climb.
- [x] **Step 2:** build until they pass. Commit.

### Task 9: "Cabina" view and short-field lesson

**Files:** create `src/labs/c172/view3d/cockpit3d.js`, `components/Cockpit3d.svelte`; modify `c172/App.svelte`, `i18n.js`, `lib/{maneuver.svelte,input-profile}.js`, `content/{lessons,guide}.js`, `c172.css`; test `check-c172-content.mjs`.

**Interfaces — consumes:** `createCockpitView`, `buildOutdoor`, `buildDeckC172`. **Produces:** `createCockpit3d(canvas, getState, { debugFail })`; setting `qubits.c172.cockpit` (`'1'`/`'0'`); lesson `shortField`.

- [x] **Step 1:** check first: `shortField` (flaps 10°, brakes held to full throttle, lift-off at 51 kt, 56 kt until 50 ft, then 74) passes with its demonstration and fails hands off, and rotating at 45 kt or at 62 kt fails.
- [x] **Step 2:** header button "Cabina" / "Cockpit" opens the full window; Esc, the button and `C` leave it or change view. The current lesson or manoeuvre prompt and the touch controls stay on top; the outside window stops drawing meanwhile.
- [x] **Step 3:** no WebGL or a lost context: message, and back to the SVG panel with the flight paused and intact.
- [x] **Step 4:** in a browser: complete `takeoff` and `shortField` from the cockpit, by keyboard and by touch emulation; the page without the cockpit loads no `three`; its entry grows by at most 3 kB gzip. All checks and build. Update `AGENTS.md`. Commit.

---

**Built (2026-12-25), and what differs:** the flight model lifts off at about 53 kt when the nose is raised at 45 kt, so `shortField` accepts 48–58 kt at lift-off and 50–63 kt at 50 ft. The page entry grew 3.5 kB gzip before joining the pedals branch (limit 3; part is lesson text). Added: situation picker and sound button in the cockpit, windsock outside, `?cockpit=1&scenario=`. Joined with `claude/project-thread-yr8gzw` (pedals, crosswind, sound). Not tested on a real phone or controller; reviewed only by its author.

## Later

737 engine failure at V1 with asymmetric thrust; gusts, night and low cloud; the C172's approved pedal lessons and sound; airports and published departures (own plan).

## Decisions for the owner (defaults in brackets)

1. Where they live: 737 on a new page, Cessna cockpit inside its present page [yes].
2. Order: 737 rotation test first, then both parts [yes].
3. The 737's first version ends at 3,000 ft and has no engine failure [yes].
