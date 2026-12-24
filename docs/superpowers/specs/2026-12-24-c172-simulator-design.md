# C172 Flight Simulator — design

Date: 2026-12-24
Status: approved; MVP built on 2026-12-24 (not merged). Implementation plan: `docs/superpowers/plans/2026-12-24-c172-simulator.md`.

## Goal

A fifth Qub-its Lab: a **simulator the visitor actually flies**, of the aeroplane most student pilots learn on. It
opens from its own link in the landing's Labs section, like the other trainers. Same audience and tone (student
pilots, sim enthusiasts), bilingual ES/EN, fictional data, not for real flight training.

It teaches what the first hours of a private-pilot course teach: the six basic instruments and their scan, the
power / attitude / airspeed relationship, trim, climbs, descents, turns, slow flight, stalls, takeoff, the approach
and the landing. It does not teach avionics: that is the G1000 course.

## Aircraft choice

### Recommendation

**Cessna 172S Skyhawk SP with the conventional analogue panel (the "six-pack"), as built from 1998 to the
mid-2000s; reference configuration: model year about 2000, 180 hp, fixed-pitch propeller, 2,550 lb.**

Reasons, strongest first:

1. **It is the reference trainer and the variant still in production.** The 172 is described by every source
   found as the most common flight-school aeroplane and the most-produced aircraft (44,000+ built). The 172S
   has been built since 1998 and is the variant large schools operate, so its numbers are the ones published in
   school standard-operating-procedure documents and V-speed cards, which makes the model checkable.
2. **It has the fewest controls of any realistic choice.** Fuel-injected (no carburettor heat), fixed-pitch
   propeller (no propeller lever), fixed gear, electric flaps with four positions. Yoke, throttle, flaps, trim
   and rudder are everything, which is what fits a browser and a phone.
3. **The analogue panel complements what the site already has.** The site covers glass cockpits twice (A320 PFD,
   G1000 course). The six-pack is where the instrument scan is learned, each dial is a clean, clickable SVG
   teaching object, and it is the same airframe as the G1000 course's C172: a visitor can fly it here and then
   learn its glass version there. A G1000 panel here would duplicate that course's screens and need its
   avionics model to be credible.

### Alternatives considered

| Aircraft | For | Against | Verdict |
|---|---|---|---|
| **C172S, G1000 (NAV III, 2005 on)** | What new 172s ship with. | Duplicates the G1000 course; a glass PFD is already taught twice on the site. | Rejected for MVP. A later "glass panel" skin could reuse `src/labs/g1000/components/gdu/`. |
| **C172N / C172P (1977–1986)** | Very common in older fleets, including Latin America; cheapest to rent. | Carburetted (carb heat is one more control and failure mode), 160 hp, numbers vary by year and by the many 180 hp conversions; 40° flaps on the N. Less consistent public data than the S. | Rejected; second choice if the owner wants "the old school Skyhawk". Only the constants table changes. |
| **Cessna 152** | Classic two-seat trainer, still common in Latin America and the UK. | Out of production since 1985; less recognisable to new students; lower performance leaves less to show (climb, cruise). | Later skin (MVP3). |
| **Piper PA-28 Warrior / Archer** | The other dominant family; low wing. | Extra systems to explain (fuel pump, tank selector, manual flap bar); second in recognisability. | Later skin (MVP3). |
| **Diamond DA40** | Common in European academies (Spain included). | Stick instead of yoke, constant-speed propeller on most, almost always glass. | Rejected. |
| **Tecnam P2008 / P-Mentor** | Growing in European academies; one large Spanish school lists eight P2008. | Less public performance data, low recognition outside Europe, Rotax engine management. | Rejected. |

Spain and Latin America: no fleet census was found. The evidence found is anecdotal (a Spanish academy operating
Tecnam, Diamond and Cirrus; a Mexican regulator list of approved training devices naming C172, C182, PA-28,
DA20/DA40 and SR20/22). The 172 is the one type present in both worlds, which supports the choice but does not
prove dominance in any one country.

### Reference numbers

All speeds are indicated (KIAS) at 2,550 lb, sea level, standard day, unless noted. **V** = confirmed by a web
search result during this research (secondary sources: school V-speed cards and SOPs, copies of the pilot's
operating handbook, EASA/CAA data sheets; the pages themselves could not be opened from the research session,
only their search summaries). **M** = from memory, not verified: check against a handbook before pinning a
check to it tighter than the tolerances below.

| Item | Value | Conf. |
|---|---|---|
| Engine | Lycoming IO-360-L2A, 180 BHP at 2,700 rpm, fuel injected | V |
| Propeller | Fixed pitch, two blades, 76 in | M |
| Weights | Ramp 2,558 lb; takeoff and landing 2,550 lb | V |
| Wing area / span | 16.3 m² (175.5 ft², EASA sheet; handbooks print 174 ft²) / 11.0 m (36 ft 1 in, M) | V / M |
| Fuel | 56 US gal total (V), 53 usable (M) | V / M |
| Flap positions | 0°, 10°, 20°, 30° | M |
| V<sub>S0</sub> (flaps 30°) | 40 | V |
| V<sub>S1</sub> (flaps up) | 48 | V |
| Stall, flaps 10° / 20° | 45 / 42 (interpolated for the model, not handbook values) | — |
| V<sub>R</sub> | 55 | M |
| V<sub>X</sub> | 62 (sea level) | V |
| V<sub>Y</sub> | 74 (sea level) | V |
| Best glide | 68 | V |
| Glide ratio | about 9:1 (1.5 NM per 1,000 ft) | M |
| V<sub>A</sub> | 105 at 2,550 lb, 98 at 2,200 lb, 90 at 1,900 lb | V |
| V<sub>FE</sub> | 110 (flaps 10°), 85 (flaps 20°–30°) | V |
| V<sub>NO</sub> / V<sub>NE</sub> | 129 / 163 | V |
| Airspeed arcs | white 40–85, green 48–129, yellow 129–163, red line 163 | V (follows from the above) |
| Tachometer | green arc 2,100–2,700 rpm, red line 2,700; static full throttle about 2,300–2,400 | M |
| Rate of climb, sea level | 730 ft/min | V |
| Service ceiling | 14,000 ft | V |
| Maximum level speed, sea level | 126 kt | V |
| Cruise, 75 % power at 8,500 ft | 124 KTAS | M |
| Takeoff (short-field technique, flaps 10°) | ground roll 960 ft, 1,630 ft over 50 ft | V |
| Landing (short-field technique, flaps 30°) | ground roll 575 ft, 1,335 ft over 50 ft | V |
| Normal approach | 60–70 flaps 30° (V); 65–75 flaps up (M); short field 61 (M) | V / M |
| Normal climb | 75–85 | M |
| Maximum demonstrated crosswind | 15 kt | V |
| Traffic-pattern practice | downwind about 2,100 rpm / 90 kt; abeam 1,500 rpm, flaps 10°, 85 kt; base flaps 20°, 75 kt; final flaps 30°, 65 kt | M (typical school practice, varies by school) |
| Test tolerances (FAA private-pilot standards) | altitude ±100 ft, heading ±10°, airspeed ±10 kt; slow flight airspeed +10/−0 kt; steep turns 45° ±5° | slow flight V, rest M |

Sources (search results, December 2026): Southeastern Oklahoma State University "V-Speed Charts" and "Cessna 172
Maneuvers Guide"; University of Dubuque "C172S Private and Commercial SOP"; AOPA Cessna 172 fact sheet; copies of
the 172S pilot's operating handbook hosted by flying clubs and Civil Air Patrol wings; EASA and UK CAA type data
sheets; AVweb "What's the best flight school trainer?"; Wikipedia "Cessna 172"; FAA Private Pilot Airplane ACS.
The simulator states its own numbers in its own words; no handbook text, tables or artwork are copied.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Name | ES "Simulador C172", EN "C172 Simulator"; landing label "C172 Simulator" | Short, matches "PFD Trainer" / "G1000 Course" in the list. |
| Route | `/labs/c172-trainer/` and `/en/labs/c172-trainer/` | Mirrors the other labs (`-trainer` suffix, redirects, `/en/` copy). |
| Stack | Svelte 5 page as a sixth Vite entry (`labs/c172-trainer/index.html` → `src/labs/c172/`) | Same pattern as PFD/E6B/G1000. |
| Panel | Analogue six-pack + tachometer in reactive **SVG**, every element `data-part` | See "Aircraft choice", reason 3. |
| Outside view (always on) | A **windshield strip in SVG** above the panel: horizon, ground lines and the runway in perspective, from pure projection maths | Landing needs a runway picture. SVG works without WebGL, is cheap on phones and is testable in Node. |
| 3D | One lazy module `view3d/world3d.js` (the only one importing `three`): chase / side / tower cameras, procedural C172, runway, ground | Same rule as every lab; 3D explains, never blocks. |
| Flight model | Point mass with angle of attack, bank and sideslip states ("6-DOF-lite"); plain JS, fixed 1/60 s step | Enough for honest power/pitch/speed, trim, stall, flaps, ground roll, flare; checkable against the table above. |
| Rudder | Modelled (ball, left-turning tendency, adverse yaw) with **auto-rudder on by default** | Rudder is real first-hours content but unusable for a first visit on a phone. Rudder lessons come in MVP2. |
| Mixture / magnetos / fuel | Not simulated in MVP (engine always running, mixture rich, fuel constant) | Procedures, not flying; MVP2/3. |
| Scoring | A shared, aircraft-agnostic manoeuvre run/score engine in `src/labs/shared/maneuvers/`, modelled on the PFD trainer's | Reuse the idea without coupling to A320 code. |
| World | The G1000 course's fictional airport `SQ01 PUERTO ALBA`, runway 09/27, 5,200 × 100 ft, elevation 45 ft; flat ground; no real data | Coherent with the course; no navigation database. |
| Intro | No cockpit fly-in in MVP (the shared one is the A320 flight deck) | A C172 variant is MVP2. |
| Branding | "Cessna 172", "C172", "Skyhawk" only as nominative references; no logos, liveries, handbook text or artwork | Trademark and copyright safety. |
| Feedback | Shared lazy panel, `VITE_WEB3FORMS_FEEDBACK_KEY` | One implementation, one key; never committed. |

## How it becomes "a new link within the site"

Every place that must change (the plan assigns each to a task):

| Where | Change |
|---|---|
| `landing-page-svelte/labs/c172-trainer/index.html` | New entry: Spanish head (title, description, canonical, hreflang ×3, Open Graph, Twitter, JSON-LD `WebApplication` + `BreadcrumbList`), fonts, `<div id="app">`, module script. |
| `landing-page-svelte/vite.config.js` | `c172` input. |
| `landing-page-svelte/src/seo.js` | `seo.c172.es` / `seo.c172.en`. |
| `landing-page-svelte/scripts/localize-heads.mjs` | Block writing `dist/en/labs/c172-trainer/index.html`. |
| `landing-page-svelte/src/App.svelte` | Fifth item in `copy.labs` (ES and EN). |
| `landing-page-svelte/public/sitemap.xml` | Two `<url>` entries with hreflang alternates. |
| `vercel.json` (root, used in production) | Trailing-slash redirects for `/labs/c172-trainer` and `/en/labs/c172-trainer`. |
| `landing-page-svelte/vercel.json` | The three rewrites the other labs have. |
| G1000 course (`src/labs/g1000/i18n.js`, `App.svelte`) | Header link "C172 →" (it is the same aeroplane). |
| E6B trainer (`src/labs/e6b/i18n.js`, `App.svelte`) | Footer link "Vuela el C172 →" / "Fly the C172 →". |
| C172 header | Links "G1000 →" and "E6B →", language switch, "← Qub-its" to `/#labs`. |
| `AGENTS.md` | "C172 Simulator" section and the multi-page note. |

`robots.txt` needs no change. No promo tab in MVP (the landing link and two cross-links are enough).

## Page and modes

Shell as the PFD trainer: header (plate `LABS`, title, subtitle, buttons), simulator on the left, panel on the
right (tabs **Guía / Lecciones / Maniobras**), collapsible to a rail on desktop, bottom sheet ≤ 980 px, glossary
dialog, toast, footer disclaimer.

- **Vuelo libre / Free flight** — the default. Scenario picker: *En pista* (runway 09, engine running), *Crucero*
  (3,000 ft, 100 kt, trimmed), *Final 3 NM* (1,050 ft, 70 kt, flaps 20°), *Tramo de viento en cola* (downwind,
  1,045 ft, 90 kt). Pause, reset.
- **Modo explicar / Explain mode** — clicking a dial, an arc or a control explains what it is, how to read it and
  why it matters.
- **Lecciones / Lessons** — level-based tasks checked live against the flight state (task, hint, why), as in the
  PFD trainer.
- **Maniobras / Manoeuvres** — flown against tolerances with phases, scan cue, live deviation gauges, grade A–D and
  a debrief with traces; "Ver demostración" lets the instructor fly it first.

## Instrument panel (SVG, pure views of the state)

One SVG, `viewBox 0 0 960 640`: windshield strip on top (230 px), panel below.

| Instrument | Content | Part ids |
|---|---|---|
| Airspeed indicator | 0–200 kt dial (non-linear start at 40), arcs and red line from the table, needle | `asi`, `asiWhiteArc`, `asiGreenArc`, `asiYellowArc`, `asiRedLine` |
| Attitude indicator | sky/ground disc, pitch marks 5/10/15/20°, bank scale 10/20/30/60/90, miniature aeroplane | `attitude`, `attHorizon`, `attBankScale`, `attMiniature` |
| Altimeter | three pointers, Kollsman window (inHg; hPa by setting) | `altimeter`, `altNeedles`, `altKollsman` |
| Turn coordinator | aeroplane symbol with standard-rate marks, inclinometer ball, "2 MIN" | `turnCoordinator`, `tcAircraft`, `tcBall` |
| Heading indicator | rotating compass card, lubber line, heading bug | `headingIndicator`, `hiBug` |
| Vertical speed indicator | ±2,000 ft/min, with the real instrument's lag | `vsi` |
| Tachometer | 0–3,500 rpm, green arc, red line | `tachometer`, `tachGreenArc` |
| Flap and trim indicators | flap position 0/10/20/30, trim wheel position with takeoff mark | `flapIndicator`, `trimIndicator` |
| Stall warning | annunciator + text ("PÉRDIDA" / "STALL"), `aria-live` | `stallWarning` |
| Windshield | horizon, ground lines, runway, glidepath lights | `windshield` |
| Controls (explainable) | yoke, throttle, mixture (fixed), flap lever, trim wheel, rudder pedals, brakes | `yoke`, `throttle`, `mixture`, `flapLever`, `trimWheel`, `rudderPedals`, `brakes` |

A "Lecturas digitales / Digital readouts" toggle shows IAS, altitude, heading, V/S and rpm as numbers under the
panel (beginners, small screens, screen readers).

## Controls

| Control | Keyboard (by `event.code`, layout independent) | Pointer / touch |
|---|---|---|
| Yoke | Arrows (↓ pull, ↑ push, ← → roll), spring-centred | Drag pad, spring-centred (as the PFD sidestick) |
| Throttle | `A` more, `Z` less (hold) | Vertical slider |
| Elevator trim | `W` nose down, `S` nose up (hold) | ▲ ▼ buttons (hold) and a wheel readout |
| Flaps | `F` one notch down, `R` one notch up | Four-position stepper |
| Rudder | `Q` left, `E` right (hold); only when auto-rudder is off | Horizontal slider, spring-centred |
| Brakes | `B` (hold) | Hold button |
| Pause / view | `P` / `C` | Buttons |

Keys are ignored while an input has focus or with Ctrl/Meta/Alt. Phone: landscape is recommended (hint, not
enforced); in portrait the simulator stacks SVG, then yoke pad (right thumb) and throttle (left thumb). A
standard gamepad works from the MVP through the shared input layer; remapping and device tilt are MVP2.

## Flight model

Plain JS, `step(state, dt)` at a fixed 1/60 s with render interpolation (the PFD trainer's loop pattern).
Conventions as the PFD trainer: degrees, knots, feet, ft/min; position in metres east/north of the runway 09
threshold. The model treats indicated = calibrated = equivalent airspeed and matches the table in indicated terms.

- **Atmosphere:** ISA density ratio σ(alt); TAS = IAS / √σ; engine power falls with σ.
- **Lift:** C<sub>L</sub> linear in angle of attack up to C<sub>Lmax</sub>(flaps), derived from the stall speeds so
  the stall happens at 48 / 45 / 42 / 40 KIAS at 1 g; past the stall angle C<sub>L</sub> falls (nose drops, sink).
  Stall warning 5–8 kt before.
- **Drag:** parabolic polar + flap drag + windmilling-propeller drag at idle (so the power-off glide is 9:1 at
  68 kt while the power-on aeroplane reaches 126 kt) + slip drag.
- **Thrust:** full-throttle thrust table against TAS, scaled by a power fraction from rpm; rpm follows the throttle
  and rises with airspeed (fixed-pitch propeller: about 2,300 static, 2,700 at top speed).
- **Pitch:** yoke and trim command an **angle of attack**, not a pitch rate. Hands off, the aeroplane holds its
  trimmed angle of attack, hence its trimmed speed: add power and it climbs at that speed, reduce and it descends;
  a lightly damped phugoid appears by itself. This is the lesson "pitch for airspeed, power for altitude".
- **Roll and turn:** yoke commands roll rate (less authority when slow); turn rate from the horizontal lift
  component, so a turn at constant angle of attack loses altitude unless the pilot pulls; stall speed rises with
  load factor.
- **Yaw (lite):** one sideslip state shown by the ball: left-turning tendency with high power and low speed, adverse
  yaw with roll rate, rudder opposes; slip adds drag and drifts the heading. Auto-rudder keeps it centred.
- **Ground:** rolling friction, brakes, steering by rudder, rotation with back pressure, lift-off when lift exceeds
  weight; touchdown records sink rate, speed, pitch, bank, drift and centreline offset and classifies it (smooth /
  firm / hard / nose-wheel first / off the runway). One simplified bounce.
- **Wind:** constant wind vector in the state from the start (ground speed and track); calm in MVP lessons.

Not modelled: propeller slipstream on the tail, ground effect (MVP2), spins (a stall with the ball off centre drops
a wing and is recoverable; no developed spin), structural damage, engine failures (MVP2), weight changes (fixed
2,550 lb).

### Checks that pin the model (`scripts/check-c172.mjs`)

| Check | Target | Band |
|---|---|---|
| Power-off stall, flaps up, 1 kt/s deceleration | 48 KIAS | ±2 |
| Power-off stall, flaps 30° | 40 KIAS | ±2 |
| Stall warning leads the stall | 5–10 kt | — |
| Full-throttle climb at 74 KIAS, sea level | 730 ft/min | ±60 |
| Climb at 62 KIAS | steeper angle and lower rate than at 74 | — |
| Maximum level speed, sea level | 126 kt | ±4 |
| Idle glide at 68 KIAS, flaps up | 9:1 | ±0.7; best ratio within 64–72 KIAS |
| Full throttle at 8,500 ft | about 124 KTAS (M) | ±6 |
| Climb rate 100 ft/min at | 14,000 ft | ±1,500 |
| Takeoff roll, flaps 10°, lift-off 51 KIAS | 960 ft | 800–1,150 |
| Takeoff over 50 ft | 1,630 ft | 1,350–1,950 |
| Landing roll from 61 KIAS, flaps 30°, full brakes | 575 ft | 480–700 |
| Trimmed cruise, hands off, 120 s | holds ±100 ft, ±5 kt | — |
| Same trim, −300 rpm | descends at the same IAS ±5 kt | — |
| 30° bank at 100 kt | 6.3°/s; level only with back pressure | ±0.4 |
| Wind 20 kt on the nose | ground speed = TAS − 20 | ±1 |
| Any state after 10 min of random inputs | finite, inside the envelope | — |

## Lessons and manoeuvres (MVP)

Lessons (`content/lessons.js`, checked live, with `hold` seconds):

| Level | Tasks |
|---|---|
| 0 Conoce la cabina / Know the cockpit | Find each of the six instruments (explain mode); read speed, altitude, heading; what the white and green arcs mean; where V<sub>NE</sub> is (quizzes). |
| 1 Efectos de los mandos / Effects of controls | Hold 3,000 ft, 100 kt, heading 090; trim until it flies hands off; add power without touching the yoke and watch it climb at the same speed; climb at 74 kt; level off; descend at 500 ft/min; 30° turn to a heading. |
| 2 Vuelo lento y pérdidas / Slow flight and stalls | Slow to 55 kt with flaps 30° and hold altitude; recognise the stall warning; power-off stall and recovery (lower the nose, full power, flaps up in stages). |
| 3 Despegue y aterrizaje / Takeoff and landing | Takeoff: full power, rotate at 55, climb at 74. Final: hold 65 kt and the glidepath from 3 NM. Land on the runway at less than 350 ft/min. |

Manoeuvres (`lib/maneuvers.js`, scored, each with an instructor demo): straight and level; climb and level-off;
constant-rate descent; turn to a heading (30°); steep turn (45°, 360°); slow flight; power-off stall recovery
(scored on altitude lost and heading); takeoff and climb to 1,000 ft above the field; final approach and landing.

Tolerances: altitude ±100 ft, airspeed ±10 kt (slow flight +10/−5), heading ±10°, bank ±5°, vertical speed
±200 ft/min. Grade from the share of scored time inside tolerance (A ≥ 90 %, B ≥ 75 %, C ≥ 55 %, D below), one
grade lower per rule broken (stalled outside a stall manoeuvre, flap overspeed, hard landing…).

The instructor (`lib/instructor.js`) flies with the same controls the visitor has (yoke, trim, throttle, flaps). It
is also the pilot the Node checks use to prove every lesson and manoeuvre is flyable in this model.

## Structure

```
landing-page-svelte/
  labs/c172-trainer/index.html
  src/labs/c172/
    main.js, App.svelte, c172.css, i18n.js
    lib/
      aircraft.js       constants: speeds, limits, coefficients, tables (the only place numbers live)
      schema.js         state shape + createInitialState()
      layout.js         SVG regions, dial centres, scales, colours
      sim.js            step(state, dt), control setters, derived values (pure)
      scenarios.js      SCENARIO_LIST, applyScenario(state, id)
      world.js          airport, runway, pattern geometry (fictional)
      outside.js        pure projection for the SVG windshield
      interp.js         render interpolation fields
      input-profile.js  this lab's changes to the shared default bindings
      instructor.js     pilot laws (pure)
      maneuvers.js      manoeuvre definitions, tolerances, tips
      flight.svelte.js  the ONLY flight store + fixed-step loop
      maneuver.svelte.js  manoeuvre session store
    components/
      panel/            Panel6.svelte, Asi, Attitude, Altimeter, TurnCoordinator, HeadingIndicator, Vsi,
                        Tachometer, FlapTrim, Annunciator, Windshield, Bands, Readouts (.svelte)
      Controls.svelte, Panel.svelte, PanelRail.svelte, ExplainCard.svelte, Lessons.svelte, TaskBar.svelte,
      Maneuvers.svelte, ManeuverBar.svelte, Glossary.svelte, World3d.svelte
    content/            parts.js, guide.js, glossary.js, lessons.js
    view3d/             pose.js (pure), world3d.js (three, lazy)
  src/labs/shared/maneuvers/run.js     createRun, scoreRun, deviation, grade storage (pure, aircraft-agnostic)
  src/labs/shared/three/c172.js        procedural C172 (takes THREE as a parameter)
  scripts/check-c172.mjs, check-c172-content.mjs, check-c172-maneuvers.mjs, check-c172-3d.mjs
```

## Storage

`localStorage`, every access in try/catch: `qubits.c172.progress.v1` (lessons done), `qubits.c172.maneuvers.v1`
(best grade per manoeuvre), `qubits.c172.panelCollapsed` (`'1'|'0'`), `qubits.c172.view3d` (`{open, camera}`),
`qubits.c172.settings.v1` (`{autoRudder, readouts, baroUnit}`). No account, no server, no cookies.

## i18n, accessibility, motion

- Language from the path (`/en/…`), as the other labs; UI strings in `i18n.js`, content objects `{es, en}`; the
  English head is written at build time. Aviation terms keep their usual Spanish (pérdida, compensador, tramo de
  viento en cola) with the English term in the glossary.
- Every control is a real button / slider with a label and works from the keyboard; the panel SVG has a text
  alternative (digital readouts, `aria-live="off"` except the stall warning, which is polite); colour is never the
  only carrier (arcs are also explained and labelled in explain mode).
- `prefers-reduced-motion`: no camera easing, no touchdown shake, demos do not auto-start; the simulation itself
  still runs (it is the content). The loop pauses when the tab is hidden.

## Performance budget

- No `three` in the page's entry chunk; the 3D view loads on demand in the existing shared three chunk.
- Entry JS for the page (excluding the Svelte runtime shared chunk) ≤ 90 kB gzip; `chunkSizeWarningLimit` unchanged.
- `step()` under 0.05 ms on a laptop (pure arithmetic, no allocation per step); at most 4 catch-up steps per frame.
- Panel SVG: needles rotate with `transform` only; no layout per frame; 60 fps on a mid-range phone in panel view.
- 3D: device pixel ratio capped at 2, renders only while open, on screen and visible; `webglcontextlost` shows the
  fallback message.

## Out of scope for MVP

Engine start and checklists, mixture leaning, magnetos, fuel management, radios and navigation, weather beyond a
constant wind, failures, other traffic, ATC, night, terrain, weight and balance, sound.

## Roadmap

- **MVP2:** rudder lessons (takeoff directional control, coordinated turns, slips), crosswind takeoff and landing,
  full traffic pattern scored leg by leg, ground effect, engine-failure glide to the runway, engine and stall-horn
  sound (opt-in), controller remapping and device tilt, a C172 version of the cockpit intro.
- **MVP3:** VOR tracking and a short cross-country tied to the E6B trainer; a glass-panel skin reusing the G1000
  course's displays; C152 and PA-28 skins (constants table + panel variations); weight and balance.

## Risks

- **Model fidelity versus the table.** A simple model does not hit every handbook number at once; takeoff distance
  is the least trustworthy. Mitigation: bands above, coefficients in one file, the disclaimer.
- **Landing is hard on a phone.** Mitigation: glidepath lights in the windshield, generous touchdown limits, the
  instructor demo, the "Final 3 NM" scenario.
- **The SVG windshield may read as too abstract.** Mitigation: it is the fallback; the 3D view is one click away.
  If testing shows people cannot land with it, a forward 3D camera becomes the default where WebGL exists.
- **Instructor laws for flare and stall recovery** may take tuning; they gate the content checks.
- **Unverified numbers** (marked M) could be slightly off; none drives a tight check.
- **Two manoeuvre engines for a while:** the PFD trainer's manoeuvres mode is new and A320-specific; this design
  re-creates its generic part in a shared module instead of refactoring it, and leaves the migration as a follow-up.

## Owner decisions (2026-12-24)

- Aircraft: 172S with the analogue panel. Confirmed.
- Rudder: auto-rudder on by default, rudder lessons in MVP2. Confirmed.
- Sound: opt-in, in MVP2. Confirmed.
- Order: built after Phases 0 and 1 of the landing simulator, on its shared input, runway, atmosphere and touchdown
  modules (see the plan's "Prerequisite"). Confirmed.

## Open questions for the owner

1. Name and URL: "C172 Simulator" at `/labs/c172-trainer/` (recommended for consistency) or `/labs/c172-simulator/`?
2. Altimeter setting units: inHg by default with an hPa option (recommended; Latin America trains mostly in inHg,
   Spain in hPa)?
3. Should the other trainers promote it with a tab (as the MCDU does for the PFD), or are the links enough?
