# 737 MAX Overhead Panel Implementation Plan

> **For agentic workers:** use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: **approved by the owner on 2026-12-25 (full scope). Tasks 1 to 6 built on 2026-12-25; not merged, not published.**

**Goal:** the forward and aft overhead of the 737-8, operable in the 3D cockpit of the takeoff simulator, plus a flat study page with a printable sheet.

**Architecture:** a pure description of the panel (`panel.js`), pure rules (`systems.js`) and texts (`content/`) feed three views: a lazy 3D
overhead for `src/labs/tko/`, an SVG panel for a new page and a print layout. Static engraving is a list of primitives painted on a canvas
(3D) or as SVG (page, print).

**Tech Stack:** Svelte 5, Vite 8, plain JS with JSDoc, `three` (lazy, already used), Node check scripts. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-25-737-overhead-panel-design.md` (inventory, sources, doubts).

## Global Constraints

- Paths relative to `landing-page-svelte/`; commands run there on Node 22.
- **Stop after Task 3 and show the owner the panel in the cockpit.** Tasks 4 to 6 follow his go-ahead.
- Every text in Spanish and English; panel labels stay as printed on the aircraft. Own drawings and wording; no manufacturer's manuals or posters.
- Every item of the inventory keeps its mark: `source: 'S' | 'M'`. An `M` that stays unconfirmed is shown to the visitor as "varies / not confirmed".
- `three` only through `import()`; pure logic importable by Node; runes only in `.svelte` and `.svelte.js`.
- The flight model, the lessons, the grade and the A320 do not change.
- Work on a branch. PR or merge only when the owner asks. No access keys.
- Done = `npm run build` and every `scripts/check-*.mjs` pass, plus a look in a browser at 1280×800, 844×390 and 390×844; say what was not tried on real devices.

## Review Focus

1. A drag that starts on a switch must look around and never move the switch. (Task 3)
2. A sprung switch whose release is lost (finger leaves the screen, tab hidden, `pointercancel`) must return to its place. (Task 3)
3. Battery off: every light goes out, also the ones whose fault is present; battery back on: they return. (Task 2)
4. A guard closed over a moved switch puts it back in the guarded position, as the real one does. (Task 2)
5. Restart, new lesson or replay with the panel altered: it goes back to the takeoff setting; the replay never reads the live panel. (Task 3)

## File map

| File | Responsibility |
|---|---|
| `src/labs/shared/overhead737/panel.js` (new) | modules, controls, lights: id, label, kind, positions, place in mm, guard, source mark |
| `src/labs/shared/overhead737/systems.js` (new) | state, moves, light rules, presets |
| `src/labs/shared/overhead737/engraving.js` (new) | static drawing as primitives; painters for canvas and SVG |
| `src/labs/shared/overhead737/content/{parts,tours,quiz}.js` (new) | texts, guided tours, questions |
| `src/labs/shared/three/overhead-737.js` (new) | 3D overhead; takes `THREE` as a parameter |
| `src/labs/tko/lib/overhead.svelte.js`, `components/OverheadBar.svelte` (new) | state in the simulator; name line and card |
| `src/labs/shared/three/deck-737.js`, `tko/lib/{deck-pose,cockpit.svelte}.js`, `tko/view3d/world3d.js`, `tko/App.svelte` | "Superior" view, taps, lazy load |
| `labs/737-overhead/index.html`, `src/labs/ovh/` (new) | study page |
| `scripts/check-{overhead,overhead-content,overhead-3d}.mjs` (new) | checks |

## Task 1: Inventory and drawing

**Produces:** `MODULES: Module[]`, `ITEMS: Item[]`, `itemAt(panel, x, y) → Item|null`, `engraving(panel) → Primitive[]`.
`Item = { id, module, panel: 'fwd'|'aft', kind: 'toggle'|'rotary'|'button'|'light'|'gauge', label, x, y, w, h, positions?, rest?, guard?, color?, source }` (mm; `rest` = position a sprung control returns to).

- [ ] Resolve the spec's doubts as far as possible: rest of the FAA minimum equipment list, photographs of a 737-8 overhead (to compare, not to copy). Update the spec with what is found.
- [ ] Write `check-overhead.mjs`: unique ids; nothing overlaps or leaves its module; every row of the inventory present; the MAX-only lights present and the removed ones (APU MAINT, EGT gauge, RAM DOOR FULL OPEN, PSEU) absent. See it fail.
- [ ] Write `panel.js` and `engraving.js` until it passes. Render both panels to SVG, look at them beside the photographs, correct, commit.

## Task 2: Rules

**Produces:** `createOverhead(preset) → State`, `move(state, id, position)`, `release(state, id)`, `guard(state, id, open)`, `lights(state) → Record<id, 'off'|'dim'|'bright'>`; presets `cold`, `beforeStart`, `takeoff`.
`State.context = { onGround, engines: [bool, bool], apu, groundPower }` is given from outside.

- [ ] Tests first, one per rule of the spec, plus Review Focus 3 and 4, plus: with `takeoff` no amber light is on; from `cold`, the documented flow ends in `takeoff`.
- [ ] Implement as plain functions, one per system. Commit.

## Task 3: In the cockpit

**Consumes:** Tasks 1 and 2. **Produces:** `buildOverhead737(THREE, { textTexture, size }) → { group, setState(state, lights), pick(ray) → Item|null, half(ray) }`.

- [ ] `check-overhead-3d.mjs`: finite numbers; at most 14,000 triangles and 10 meshes (switches, knobs, guards and lights are instanced); every control reachable by a ray from the eye; every position moves it the right way; 3D place = `panel.js` place.
- [ ] Build it: two plates with the engraving as a texture, instanced controls. Picking is ray against plate, then `itemAt`: no mesh ray casting.
- [ ] `VIEWS.overhead`, upper look limit 35° → 80° in that view only, closer zoom; `deck-737.js` hides its decorative panel once the real one is loaded.
- [ ] Taps: under 8 px and 350 ms = tap; otherwise look. Hold for sprung switches, released on `pointerup`, `pointercancel` and blur. Tests of the gesture logic as a pure function.
- [ ] `OverheadBar.svelte`: name, position, "Explain", note that it does not change the flight. Keyboard: Tab through the controls of the module, arrows to move.
- [ ] Sound (spec, "Sound"): `src/labs/shared/overhead737/sound.js`, `soundOf(item, from, to) → id|null` (pure, tested for every control) and synthesised voices; in the simulator they go through the existing audio context and sound switch. A held test stops its warning on release, on a lost release, on pause and on restart. Captions for the warnings.
- [ ] Texts of every item in `content/parts.js`; `check-overhead-content.mjs` demands both languages for each id, forbids unmarked doubtful items, and allows MCAS only in SPEED TRIM FAIL.
- [ ] Run the A320 and 737 checks unchanged, build, look in a browser at the three sizes, measure frame time and weight. Commit and push.
- [ ] **Stop: pictures to the owner and wait for his go-ahead.**

## Task 4: Study page, Explore and Learn

- [x] Page, entry in `vite.config.js`, `seo.ovh`, `localize-heads.mjs`, sitemap; `noindex` until he asks to publish.
- [x] SVG panel from the same data, with zoom; controls are real buttons with names and states for screen readers. Bottom sheet for the card on phones. Same sounds, with a switch; the audio context starts in the first gesture.
- [x] Tours by system and the cold-to-takeoff flow: each step has `check(state)` and a `demo`, replayed by the content check. Progress in `localStorage` `qubits.ovh.progress.v1`.

## Task 5: Quiz and print

- [x] Quiz drawn from `parts.js`, repeatable by seed; labels hidden; best streak saved.
- [x] Print: `@page` for A4 and A3, poster of A4 pages with joining marks, colour or ink-saving, names or numbers with a key. The notice and the date on every sheet.
- [x] Print each option to PDF with Chromium, look at every page, check the smallest text (as built: capitals of 1.7 mm on the poster, 0.8 to 1.2 mm on A3, so the poster is the default and the page says so). Commit.

## Task 6: Join up and close

- [x] Links between simulator and page, card on the home page, "Overhead" section in `AGENTS.md`.
- [x] Full build and every check, three screen sizes, weight against the spec. Push. Merge only when the owner asks.

To publish (only when the owner asks): remove `noindex` from `labs/737-overhead/index.html`, add both languages to `public/sitemap.xml`, and merge.
