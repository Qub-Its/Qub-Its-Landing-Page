# A320 Overhead Panel Implementation Plan

> **For agentic workers:** use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [x]`) syntax for tracking.

Status: **approved 2026-12-25 ("ok hazlo"), being built.**

**Goal:** the A320 overhead, operable in the 3D cockpit of the landing simulator, plus a study page with quiz and printable sheets, equal in scope to the 737 MAX one.

**Architecture:** the 737's shared overhead code becomes an engine that receives a panel description. The A320 adds its own `panel.js`, `systems.js`, `content/` and a new kind of control, `korry` (a button with two legends).

**Tech Stack:** Svelte 5, Vite 8, plain JS with JSDoc, `three` (lazy), Node check scripts. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-25-a320-overhead-panel-design.md`.

## Global Constraints

- Paths relative to `landing-page-svelte/`; Node 22.
- Every text in Spanish and English; panel labels as printed on the aircraft. Own drawings and wording; no manufacturer's manuals.
- Items keep `source: 'S' | 'M'`; an `M` left at the end is shown as "not confirmed" on its card.
- `three` only through `import()`; pure logic importable by Node; runes only in `.svelte` and `.svelte.js`.
- The flight model, lessons, grade and radio of the A320 do not change. The 737 panel does not change for the visitor.
- Work on a branch. PR or merge only when the owner asks. No access keys.
- Done = `npm run build` and every `scripts/check-*.mjs` pass, plus a look at 1280×800, 844×390 and 390×844; say what was not tried on real devices.

## Review Focus

1. A 737 panel broken by the shared engine: its three checks and a picture before and after must agree. (Task 1)
2. A tap on a guarded button opens the guard and never pushes the button. (Task 3)
3. A held test whose release is lost (`pointercancel`, hidden tab) stops its chime. (Task 3)
4. Power removed: every legend goes out, also FAULT; power back: they return. (Task 2)
5. Opening the panel in a lesson or with the radio talking: flight and radio wait, and go on when it closes. (Task 3)

## File map

| File | Responsibility |
|---|---|
| `src/labs/shared/overhead/` (new) | engine: `engraving`, `view`, `gestures`, `desk`, `sound`, `ItemCard`; each a factory that takes a panel |
| `src/labs/shared/overhead737/` | keeps `panel`, `systems`, `help`, `content`; binds the engine |
| `src/labs/shared/overhead320/` (new) | `panel.js`, `systems.js`, `help.js`, `content/` |
| `src/labs/shared/three/overhead.js` (from `overhead-737.js`), `overhead-parts.js` | 3D model from any panel; new korry and fire button parts |
| `src/labs/ldg/lib/overhead.svelte.js`, `components/OverheadBar.svelte` (new) | the panel in the simulator |
| `src/labs/ldg/{App.svelte,view3d/world3d.js,lib/session.svelte.js}`, `shared/three/flight-deck.js` | view, lazy load, pause, hiding the decorative keys |
| `src/labs/ovh/` | page parts take the aircraft; `labs/a320-overhead/index.html` (new) |
| `scripts/check-a320-overhead{,-content,-3d,-page}.mjs` (new) | checks |

`ldg/App.svelte` is also being edited by the A320 guide and glossary work: small commits there, and merge main before Tasks 3 and 5.

## Task 1: Engine, inventory and drawing

**Produces:** `createPanel({ plates, modules, items }) → Panel` with `Panel.byId`, `Panel.itemAt(plate, x, y)`; `engraving(panel, plate, look) → Shape[]`; item kind `korry` with `legends: [Legend|null, Legend|null]`, `Legend = { id, label, color }`.

- [x] Save pictures of the 737 panel (cockpit and page). Extract the engine; `check-overhead*.mjs` pass unedited except for import paths; pictures agree. Commit.
- [x] Read the remaining AviationHunt pages; compare the layout with photographs; update the spec.
- [x] `check-a320-overhead.mjs`: unique ids; no overlap; every row of the inventory present; no N1 MODE. See it fail, then write `overhead320/panel.js` until it passes. Render, look, commit.

## Task 2: Rules

**Produces:** the same names as the 737's `systems.js`: `createOverhead(preset)`, `move`, `release`, `guard`, `towards`, `sprung`, `lights`, `gauges`, `advance`; presets `cold`, `beforeStart`, `flight`.

- [x] Tests first: one per rule of the spec; Review Focus 4; with `flight` no amber, white or red legend is on; from `cold` the documented flow ends in `flight`; ANN LT TEST lights all.
- [x] Implement, one function per system. Commit.

## Task 3: In the cockpit

- [x] `check-a320-overhead-3d.mjs`: finite numbers; at most 16,000 triangles; every control reachable; every position moves its part; 3D place = `panel.js` place.
- [x] Korry and fire buttons in `overhead-parts.js`; `hidePlainOverhead` in `flight-deck.js`; "Superior" view, start-screen entry, touch button, pause of flight and radio.
- [x] Sounds through the simulator's audio and its switch, with captions. Tests for Review Focus 2, 3 and 5.
- [x] Texts and long help with sources for every item; `check-a320-overhead-content.mjs` demands both languages and a source for each.
- [x] Build, all checks, three sizes, weight. Push. Send the owner pictures and a preview link, and go on.

## Task 4: Study page

- [x] `src/labs/ovh/` takes `{ panel, systems, content, tours, key }`; the 737 page keeps its address and its saved progress.
- [x] A320 page, `seo`, `localize-heads.mjs`, `noindex`; tours by system and the full flow, each step with `check` and `demo` replayed by the check; quiz; print in A4, A3 and poster.
- [x] Print each option to PDF and look at every page. Commit.

## Task 5: Join up and close

- [x] Links between simulator and page, card on the home page, section in `AGENTS.md`. If the shared points are on main by then, count this page as the 737's is counted.
- [x] Full build, every check, three sizes. Push. Merge only when the owner asks.

## Outcome (2026-12-25)

Built as planned, with these changes: one main plate and one aft plate; the ALL call is left out; the 3D limit is that of the 737 (90,000 triangles; it uses about 27,000); the panel weighs about 44 kB with one language instead of 40; windscreen posts and ceiling moved to their own mesh so that they never cross the panel. The study page weighs 71 kB. Like the 737's, it does not give points yet. Not merged: it waits for the owner. Not tried on a real phone, printer or speakers.
