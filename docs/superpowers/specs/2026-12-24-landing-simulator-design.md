# Landing Simulator — research and design

Date: 2026-12-24
Status: proposed (not approved, nothing built). Implementation plan: `docs/superpowers/plans/2026-12-24-landing-simulator.md`.

All paths are relative to `landing-page-svelte/` unless stated.

## Goal

A new Qub-its Lab in which the visitor **hand-flies the last minutes of an approach, flares, touches down and stops**,
seen from the cockpit in full screen, with a keyboard, a game controller, a flight stick, a mouse or a touch screen.
After each landing the visitor gets a graded debrief and can **watch the landing again from outside** (chase,
runway side, tower, wheel close-up, orbit) with a timeline, slow motion and event markers.

Same audience and tone as the other labs (student pilots, sim enthusiasts), bilingual ES/EN, fictional airport, not
for real flight training, no manufacturer artwork. It is an original simulator, not a recreation of any existing
product. The rest of the site must not pay for it: nothing of this page is loaded by the landing page or by the
other labs.

## How this was researched

- **Code read:** `src/labs/pfd/lib/*`, `src/labs/pfd/components/**`, `src/labs/pfd/view3d/*`,
  `src/labs/shared/three/*`, `src/labs/shared/intro/*`, `vite.config.js`, `scripts/localize-heads.mjs`,
  `src/seo.js`, `scripts/check-pfd-3d.mjs`, `src/App.svelte`, both `vercel.json`, `public/sitemap.xml`, and the two
  documents of the C172 simulator (`2026-12-24-c172-simulator-design.md` and its plan).
- **Sources opened in full** (marked **V** below): the W3C Gamepad specification source
  (<https://github.com/w3c/gamepad>, published at <https://w3c.github.io/gamepad/>); the MDN pages for the Gamepad,
  Fullscreen, Screen Orientation, Screen Wake Lock, Pointer Lock, WebHID, Device Orientation and autoplay topics
  (sources at <https://github.com/mdn/content>, published under <https://developer.mozilla.org/en-US/docs/Web/API>);
  the MDN browser-compat-data package `@mdn/browser-compat-data` 8.1.14 of 2026-12-17; the Web IDL extracts in
  `@webref/idl`; the JSBSim README and its `aircraft/A320/A320.xml` (<https://github.com/JSBSim-Team/jsbsim>); one
  FlyByWire documentation page (autobrake); the npm registry (versions, licences, publish dates).
- **Sources seen only as search summaries** (marked **S**): the session could not open `www.w3.org`,
  `developer.mozilla.org`, `safetyfirst.airbus.com`, `skybrary.aero`, `atsb.gov.au` and similar hosts directly, so
  regulator, manufacturer and forum pages were read through search-result summaries only. Every aviation number
  marked S should be checked against the document before a check is pinned tighter than the bands given here.
- **From memory or inference** (marked **M**): stated as such. None of them drives a tight check.
- **Measured here** (marked **X**): bundle sizes with esbuild 0.28.2 (`--bundle --minify`, gzip level 9) against
  `three@0.186.1`; the current production build of this repository; a throwaway longitudinal flight-dynamics
  prototype in Node 22; headless Chrome 159 WebGL availability. Scripts are not in the repository.

## Findings

### 1. What the existing code can and cannot do

| Existing module | Reuse | Why / limit |
|---|---|---|
| `src/labs/pfd/lib/sim.js` | **No** as the flight model. Reuse its ISA helpers (`iasToMach`, `tasOf`), the roll-law numbers (15°/s per unit of stick, attitude hold, 33° spiral limit, 67° maximum) and the thrust spool idea. | It is a guidance-level kinematic model: the stick commands a **flight-path rate** that is integrated directly (`s.fpa += m.fpaRate * dt`); lift is never computed; `track = hdg` (no wind, no sideslip, no drift); position is only a pair of nautical-mile coordinates; at `alt <= groundElev` the model clamps the altitude, zeroes `fpa` and `vs`, forces the thrust lever to idle and switches to a ground branch with a fixed pitch rate. There is no sink rate at touchdown to grade, no ground effect, no landing gear, no bounce, no crab, no braking, no flare. It steps at 30 Hz. It is right for teaching the PFD and wrong for a hand-flown flare. |
| `src/labs/pfd/lib/flight.svelte.js`, `lib/interp.js` | **Pattern**: fixed-step loop, `prev`/`shown` snapshots, `displayed` proxy, `onTick`, `resync`, pause when hidden. | Copy the structure; the step becomes 1/120 s. |
| `src/labs/pfd/lib/autoflight.js` | **No** (ILS capture, FMA, FD, A/THR). Reuse the ILS deviation scaling: localizer 1.25° per dot, glideslope 0.35° per dot, ±2 dots. | It keeps its memory in a `WeakMap` keyed to the PFD state and drives the kinematic model's `fpa`/`bank` commands; it cannot fly a force-based model. |
| `src/labs/pfd/lib/scenarios.js` | Pattern only (`SCENARIO_LIST`, `applyScenario` deep-assigning in place). The `approach` scenario's fictional ILS (ident `IMRC`, 109.30, course 070) is reused as the landing runway's ILS. | |
| `src/labs/pfd/lib/maneuvers.js`, `maneuver.svelte.js` | The **ideas**: phases, time-in-tolerance grade A–D, one tip per axis out of tolerance, best grade in `localStorage`, an instructor that flies with the trainee's controls and that the Node checks use. | The instructor's laws assume the kinematic model. The generic part is being re-created by the C172 plan as `src/labs/shared/maneuvers/run.js` (see "Relationship with the C172 simulator"). |
| `src/labs/pfd/components/pfd/*.svelte`, `lib/layout.js` | **Yes, unchanged.** `Pfd.svelte` takes `{ s }` and reads only `pitch, bank, ias, iasTrend, mach, alt, vs, hdg, track, radioAlt, groundElev, simTime, baro, speeds, fcu.{spd, mach, spdIsMach, spdManaged, hdg, hdgManaged, alt}, fma, ils, fd`. | A small adapter builds that object from the landing state. The sideslip index of the PFD is static (always centred) and stays so. The component's `.bezel` style is scoped, so it can be mounted on another page. |
| `src/labs/pfd/components/Controls.svelte` | The pointer-capture drag pad and the arrow-key ramp (2.4 /s in, 8 /s back) as reference. | Its key handling is local to the component; the landing simulator needs one input layer for all devices. |
| `src/labs/pfd/view3d/exterior.js`, `pose.js` | `poseFrom`, `rotate`, `toBody`, `cameraOffset` and the conventions (y up, −z north, +x east, Euler `'YXZ'`). The lazy-load / render-gating / dispose / context-loss pattern of `Exterior3d.svelte`. | `exterior.js` keeps the aircraft at the origin and scrolls a decorative grid; the runway strip is 1,600 m of dashes that follows the heading. Not to scale, not reusable as a world. |
| `src/labs/shared/three/aircraft.js` | **Yes** for the exterior replay: `buildA320(THREE)` and `setControls(model, { aileron, elevator, flaps, gear })`. | It has no spoilers and no reverser doors; two additive named nodes are needed. Other users (PFD exterior view, intro) are covered by `check-pfd-3d.mjs` and `check-intro.mjs`. |
| `src/labs/shared/three/ground-grid.js` | The shader technique (lines drawn in the fragment shader, thinned with `fwidth`, faded with distance). | The runway markings use the same technique in runway coordinates. |
| `src/labs/shared/three/motion.js` | **Yes**: `damp`, `easeInOut`, `lerp3`, `angleDelta`, `lerpAngle`. | |
| `src/labs/shared/three/cockpit.js` | Dimensions only (glareshield at y ≈ 0.86–0.92 m, panel at z ≈ −15.2 m in the aircraft model frame). | Built for the fly-in intro seen from behind the seats: a closed shell with dark screens. From the pilot's eye it would be a wall. A dedicated, very light window-frame model is needed. |
| `src/labs/shared/three/c172-panel.js`, `src/labs/shared/intro/*` | No. | G1000 panel and A320 fly-in; not part of this page. A fly-in into the landing simulator is a possible later nicety. |
| Site plumbing (`vite.config.js`, `src/seo.js`, `scripts/localize-heads.mjs`, `public/sitemap.xml`, both `vercel.json`, `src/App.svelte` `copy.labs`) | **Yes**: a new lab is one more entry in each (listed in "Site integration"). | |

Current production build (X): the shared lazy `three` chunk is 577.76 kB minified / 145.52 kB gzip; the PFD page's
entry is 206.93 kB / 72.81 kB gzip; the landing page's entry is 41.89 kB / 14.59 kB gzip plus `seo` 46.80 kB /
17.98 kB gzip. The landing page loads no `three`.

### 2. Aircraft

| Option | For | Against |
|---|---|---|
| **A320-type airliner** | The site already teaches its MCDU and PFD; the SVG PFD, the procedural exterior model with moving surfaces and gear, the ILS scaling and the speed-tape logic are reusable. A fly-by-wire sidestick is **spring-centred and holds attitude when released**, which is exactly how a gamepad stick behaves, and there is no trim to manage. The landing has rich, teachable systems: flare law, RETARD, ground spoilers, reversers, autobrake, radio-altitude callouts. The published flare and limit numbers are specific and checkable. | Heavier model to explain (energy, spool-up lag). The eye is 5 m above the wheels and far ahead of them. Needs a long runway and a larger world. |
| **Light trainer (C172)** | Simplest systems; the landing every student learns first. | A separate C172 simulator is already designed and its owner decisions are taken (172S, analogue panel, landing as one of its lessons and manoeuvres). A second C172 page would duplicate it. Without trim a gamepad stick is tiring to hold at approach attitude; with trim, the control set grows. Its plan deliberately has no gamepad, no gear model and no ground effect in its first version. |
| Both in the first version | | Two flight models, two cockpits, two sets of numbers to verify before anything ships. |

**Recommendation: the A320 for the MVP.** It reuses the most code, it is the aircraft whose controls map best to a
game controller, it does not overlap the C172 simulator, and its landing systems are what makes the result look
professional. The flight core is written against a constants table and a law module, so the **light trainer is added
later as an aircraft profile shared with the C172 simulator**, not as a second simulator (see the phases).

Reference numbers used by the model, at 64 t landing weight, flaps FULL, sea level, ISA. Every number lives in one
file (`lib/aircraft-a320.js`).

| Item | Value | Conf. | Source |
|---|---|---|---|
| Wing area / span / mean chord | 122.4 m² (1,317 ft²) / 33.9 m (111.3 ft) / 4.3 m (14.1 ft) | V | JSBSim `A320.xml` (a public-data model, itself partly "guesses") |
| Landing weight used | 64,000 kg | — | Design choice; matches the PFD trainer's 64 t |
| VLS, flaps FULL / flaps 3, 64 t | 134 kt / 139 kt | S | Forum posts quoting the quick-reference tables (pprune.org threads 329312, 349968). The PFD trainer's table uses 124 kt for FULL: it is "tuned for believable behaviour", left untouched |
| VAPP | VLS + 5 kt in calm air = 139 kt; plus one third of the headwind component, at most +15 | M | Usual A320 practice |
| Approach path | 3.0°, about 740 ft/min at 139 kt ground speed | computed | |
| Approach pitch attitude, flaps FULL | about +2.5° to +3° | M | Falls out of the model: α ≈ 5.6° on a −3° path |
| Flap lever positions | 0, 1, 2, 3, FULL; limit speeds 230 / 215 (1+F) / 200 / 185 / 177 kt | M | Same values as `SPEED_TABLE` in the PFD trainer |
| Flare height | about 30 ft radio altitude in a stabilised approach; earlier with a steep path, tailwind, rising runway, high elevation | S | Airbus Safety First, "A focus on the landing flare" (<https://safetyfirst.airbus.com/a-focus-on-the-landing-flare/>) |
| "RETARD" callout | 20 ft; a reminder, not an order | S | Same article |
| Flare law | at 50 ft RA the pitch attitude is memorised; from 30 ft the law lowers the reference to −2° over 8 s, so the pilot must pull gently to flare | S | Forum posts quoting the flight-crew manual (pprune.org threads 548625, 623011); wording disputed there; newer variants differ |
| Forward stick after flare start | raises the risk of a nose-gear-first hard landing | S | Safety First article above |
| Tail strike pitch | 11.7° with main gear compressed, 13.5° with it extended | S | ATSB report AO-2016-046 (<https://www.atsb.gov.au/sites/default/files/documents/2026-08/ao-2016-046-final-report.pdf>) |
| Hard landing | ≥ 2.6 g at the centre of gravity or about 600 ft/min (10 ft/s); "severe" from about 2.86 g / 14 ft/s | S | Forum posts quoting maintenance-manual text (pprune.org threads 510634, 408083); values differ between revisions |
| Operator monitoring trigger | 1.75 g "high severity" | S | Airbus flight-data deck hosted by ICAO (`FDAP-P03.pdf`) |
| Normal touchdown sink | about 100–300 ft/min | M | No source found; an FAA study exists (DOT/FAA/AR-07/7, <https://hf.tc.faa.gov/people/andrew-cheng/2007-a-study-of-normal-operational-landing-performance/>) but its numbers were not retrieved |
| Crosswind | maximum demonstrated for landing 38 kt including gusts (older text: 33 gusting 38) | S | pprune.org threads 342060, 159074 |
| Crosswind technique | crabbed approach, de-crab in the flare; touching down with up to about 5° of crab and about 5° of bank; full de-crab in a strong crosswind needs more bank than the geometry allows | S | Airbus flight-operations briefing note via SkyBrary (<https://skybrary.aero/sites/default/files/bookshelf/179.pdf>) |
| Ground spoilers | extend at main-gear touchdown when armed; **inhibited while a thrust lever is above idle**; autobrake needs the spoilers | S | EASA SIB 2008-10 |
| Autobrake | MED: 3 m/s², brake pressure 2 s after spoiler extension; LO: 2 m/s² (M: 1.7 m/s², 4 s); DECEL light at 80 % of the rate; anti-skid off below 20 kt | V | FlyByWire documentation, autobrake page (<https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/front/autobrake-gear/>): a community document, not the manufacturer |
| Reversers | selected at main-gear touchdown; back to idle reverse by about 70 kt | S / M | Safety First "Is it a loss of braking?" mentions REV IDLE around 70 kt |
| Landing gear | main legs 150,000 lbf/ft (2.19 MN/m) and 12,000 lbf·s/ft (175 kN·s/m) each; nose 100,000 lbf/ft (1.46 MN/m) and 5,000 lbf·s/ft (73 kN·s/m); nose gear 12.1 m ahead of the centre of gravity, mains 0.42 m behind it, track 7.3 m; rolling friction 0.02 | V | JSBSim `A320.xml` |
| Landing distance | about 1,300–1,500 m from 50 ft on a dry runway with MED autobrake | M | Order of magnitude only |
| Stabilised approach | stabilised by 1,000 ft above the airport in instrument conditions, 500 ft in visual conditions; sink rate not above 1,000 ft/min; otherwise go around | S | Flight Safety Foundation ALAR Briefing Note 7.1 via SkyBrary (<https://skybrary.aero/articles/stabilised-approach>) |
| Other stabilised-approach elements | speed between VAPP − 5 and VAPP + 10, landing configuration, within one dot of localizer and glideslope, only small corrections | M | The usual wording of the same criteria |

### 3. Flight and ground dynamics

**The kinematic PFD model is not good enough** (table in section 1). A flare is the exchange of angle of attack for
lift over about five seconds in ground effect while the speed decays; a model without lift cannot produce the sink
rate the visitor is graded on.

Options compared:

| Option | Licence | Size (X unless noted) | Fit |
|---|---|---|---|
| **Custom model in plain JS** | own code | a few kB | Exactly the states needed; testable in Node; step cost measured at **0.11 µs** in the longitudinal prototype (so the full model stays in the low microseconds); no loading; fly-by-wire laws are easy to express. |
| Rapier (`@dimforge/rapier3d` 0.21.0) | Apache-2.0 | WebAssembly 3,082 kB / **1,169 kB gzip** | A rigid-body and collision engine. It has no aerodynamics; the aircraft needs three spring legs on a flat runway, which is 60 lines. Its ray-cast vehicle is a car. |
| cannon-es 0.20.0 | MIT | 92 kB / 26.7 kB gzip | Same remark; last published 2022-08. |
| JSBSim compiled to WebAssembly | LGPL-2.1 (V: README) | not measured (no official build; could not be compiled here) | No official browser or npm build (`npm view jsbsim` → 404; a community package `jsbsim.js` 0.0.4 from 2022 is a Node command-line port). It needs its XML aircraft, engine and system files through an emulated file system. Its bundled A320 is marked "BETA", built from "publicly available data … and guesses", "not to be sold". Linking an LGPL library into one WebAssembly binary brings relinking obligations. A fly-by-wire law, flare mode and autobrake would still have to be written, in XML. Oversized and a poor fit; used here only as a source of gear constants. |

**Decision: a custom "model-following" six-degree-of-freedom model.** Translation is integrated from real forces
(lift, drag, thrust, weight, side force, three gear legs). Rotation in flight follows the control laws through
first-order rate dynamics (which is what a fly-by-wire aircraft looks like from the stick); on the ground the gear
moments act on real pitch, roll and yaw inertias. It is specified completely in the plan ("Flight model"); the
essentials:

- **State:** position (m east, m north, height of the centre of gravity above the runway), earth-frame velocity,
  pitch / bank / heading and their rates, thrust and reverse per engine pair, flap, gear and spoiler positions,
  gear-leg compressions, law memory, wind filters.
- **Aerodynamics:** `CL = CLα·(α − α0(flaps))` capped at `CLmax(flaps)`, parabolic drag with flap, gear and spoiler
  increments, side force from sideslip. `CLmax` is derived from the stall speed implied by VLS (VLS / 1.23).
- **Ground effect:** induced drag multiplied by `φ = (16h/b)² / (1 + (16h/b)²)` (h = wing height, b = span) and lift
  raised by up to 8 % as φ → 0. Source for the factor: McCormick's relation as discussed by Phillips and Hunsaker
  (<https://core.ac.uk/download/32571419.pdf>; S: a later edition adds a correction factor; good enough here).
- **Pitch law:** *normal* above 50 ft: the stick commands a load factor (the aircraft holds its flight path when the
  stick is released, with alpha protection: the commanded angle of attack never exceeds alpha-max); *flare* below
  50 ft: direct stick-to-pitch-rate with the nose-down bias described above; *ground*: direct, authority
  proportional to dynamic pressure.
- **Roll law:** roll-rate demand with attitude hold, as the PFD trainer. **Yaw:** pedals command sideslip in flight
  (turns are coordinated automatically); on the ground they act on the rudder (fading in with speed) and on
  nose-wheel steering (fading out with speed).
- **Landing gear:** three legs, each a spring-damper along the body vertical, pushing only; tyre forces: rolling
  resistance, braking up to `μ·N` on the main wheels, cornering force from slip angle saturating at `μside·N`. A crabbed
  touchdown therefore produces a side load and a yaw toward the track, and a touchdown with residual lift (no
  spoilers, power on) bounces, without any special case.
- **Wind:** steady wind with a power-law reduction near the ground, first-order filtered gusts from a seeded
  generator, and later scripted shear.
- **Integration:** semi-implicit Euler at a **fixed 1/120 s**, at most 8 steps per frame, render interpolation
  between the two latest steps.

Prototype (X): a 120-line longitudinal version of this model (lift, drag, thrust lag, ground effect, flare law, two
lumped gear legs, spoilers) was flown in Node by simple pilot laws. Without a flare it touches down at −801 ft/min
with a 2.9 g gear peak and skips; a closed-loop flare from 30 ft with thrust idle at 20 ft touches down at −213 to
−286 ft/min, 131 kt, 5–6° of pitch, with no bounce; an early or excessive pull balloons and drops in at more than
1,500 ft/min. The results at steps of 1/30, 1/60, 1/120 and 1/240 s were essentially the same (the exact spread was not recorded). The gear natural frequency
with the JSBSim constants is about 1.3 Hz with a damping ratio of about 0.33, far below the step rate. So the
approach is feasible; whether a person can flare it is the first thing the plan builds and measures.

Not modelled: engine failure, asymmetric thrust, fuel, weight change, hydroplaning, brake temperature, structural
damage beyond "the run ends", stall beyond the alpha protection (the fly-by-wire law prevents it; low energy shows
as sink).

### 4. Input

Gamepad API facts (V unless noted; W3C specification source, MDN, compat data):

- `navigator.getGamepads()` returns a **snapshot**; poll it once per animation frame just before stepping the
  simulation (the specification's own example does this). Axis values are normalised to −1…1, button values to
  0…1 with `pressed` and, where known, `touched`.
- **User gesture:** to limit fingerprinting, `getGamepads()` returns an empty list until a gamepad button has been
  pressed (or an axis moved past a browser-chosen threshold) while the page is visible; `gamepadconnected` fires
  then. The page must therefore say "press any button on your controller" and never assume a controller is listed
  at load.
- **Standard mapping:** `mapping === 'standard'` guarantees the layout below. Anything else (`mapping === ''`: most
  flight sticks, yokes, throttle quadrants and pedals) is passed through as the driver reports it, in an order
  chosen by the browser. A set of flight hardware usually appears as **several** `Gamepad` objects.

  | Index | Standard button | Index | Standard button |
  |---|---|---|---|
  | 0 | bottom of right cluster (A / ✕) | 9 | right of centre cluster (Start / Menu) |
  | 1 | right of right cluster (B / ○) | 10 | left stick press |
  | 2 | left of right cluster (X / □) | 11 | right stick press |
  | 3 | top of right cluster (Y / △) | 12–15 | D-pad up / down / left / right |
  | 4 / 5 | left / right bumper | 16 | centre button |
  | 6 / 7 | left / right trigger (analogue value) | axes 0, 1 | left stick: right +, **down +** |
  | 8 | left of centre cluster (Back / View) | axes 2, 3 | right stick: right +, down + |

- **Context:** the specification's interfaces are not marked secure-context-only in the current IDL, and the
  permissions-policy feature `gamepad` has the default allowlist `*`. The site is HTTPS in any case.
- **Support** (compat data): `getGamepads` in Chrome 35, Firefox 29, Safari 10.1, iOS Safari 10.3, Chrome and
  Firefox for Android. Firefox exposes gamepads only after interaction with the page visible (MDN).
- **Haptics:** `gamepad.vibrationActuator.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude })`
  in Chrome 68 and desktop Safari 16.4; not in Firefox, not on iOS. `'trigger-rumble'` exists in the specification.
  Rejected while the document is hidden. `navigator.vibrate` (phone body) works in Chrome for Android after a user
  gesture, not in Safari, disabled in Firefox for Android.
- **Quirks to design for** (M, not verified here): triggers of a non-standard device may be axes resting at −1; a
  hat switch may be one axis with discrete values; Chrome, Firefox and Safari can order the axes of the same
  non-standard device differently; Bluetooth controllers can report at a lower rate than the display. A forum
  report of a Saitek X52 in Firefox (S, <https://discourse.mozilla.org/t/the-gamepad-api-works-in-chrome-but-not-in-firefox/61466/>)
  shows dead axes and a hat on an axis.
- **WebHID** is Chrome and Edge desktop only and still experimental in the compat data. It would only add what the
  Gamepad API hides (extra axes beyond the driver mapping, LEDs, displays). **Not justified.**
- **Phone tilt** (device orientation): needs a secure context and, on iOS, a permission prompt opened from a user
  gesture (`DeviceOrientationEvent.requestPermission()`, iOS 14.5 in the compat data). Honest assessment: no
  centring feel, noisy, tiring, and **banking the phone rotates the page** on iPhones because
  `screen.orientation.lock()` is not supported there (compat data: Safari and iOS Safari: no). It also fights the
  need to see the screen squarely during the flare. Offered later as an experiment behind a setting, never the
  default.

Consequences for the design:

- One **shared input layer** maps devices to named **actions**; the simulator only reads actions. Keyboard by
  `event.code` (layout independent; MDN notes `code` is empty on Android virtual keyboards, which do not matter
  here).
- Standard gamepads work with the default table below. Non-standard devices need a **"move the control to bind"**
  screen and **per-axis calibration** (rest, minimum, maximum, invert); bindings are stored per device `id`.
- Dead zone (radial for a two-axis stick, default 0.08, rescaled so the output still reaches 1), response curve
  (`out = (1 − e)·x + e·x³`, default e = 0.35 for pitch and roll), trigger threshold 0.05, all adjustable.
- Disconnect while flying pauses the simulator with a message. Hot-plug is handled by device `id` and `index`.

Default bindings. **R** = required in the MVP, **O** = optional or later.

| Action | | Standard gamepad | Keyboard (`event.code`) | Mouse | Touch |
|---|---|---|---|---|---|
| Pitch (+ = pull) | R | Left stick Y (down = pull) | `ArrowDown` pull / `ArrowUp` push | Mouse-yoke mode: Y motion | Left virtual stick Y |
| Roll (+ = right) | R | Left stick X | `ArrowLeft` / `ArrowRight` | Mouse-yoke mode: X motion | Left virtual stick X |
| Rudder and nose-wheel steering (+ = right) | R (assist on by default) | Right trigger minus left trigger | `KeyQ` left / `KeyE` right (hold) | — | Bottom slider, spring-centred |
| Throttle up / down | R | Right bumper / left bumper (hold = 35 %/s, tap = 5 %) | `KeyA` up / `KeyZ` down (hold) | Wheel | Right vertical lever |
| Thrust idle | R | Left bumper double-tap | `Shift`+`KeyZ` | — | Lever fully down |
| Reverse thrust (ground, at idle) | R | Left bumper held on the ground | `KeyX` (hold) | — | Hold button "REV" |
| Go-around thrust (TOGA) | R | Y / △ | `Shift`+`KeyA` | — | Button "TOGA" |
| Flaps one step down / up | R | D-pad down / D-pad up | `KeyF` / `KeyR` | — | Stepper |
| Landing gear | R | D-pad left | `KeyG` | — | Button |
| Ground spoilers arm / disarm | R | X / □ | `KeyV` | — | Button |
| Speedbrake in flight | O | X / □ held | `Shift`+`KeyV` | — | — |
| Brakes, both | R | A / ✕ (hold; ramps to full in 0.5 s) | `KeyB` (hold) | — | Hold button |
| Differential brakes | O | (alternative preset: triggers = left / right brake, rudder on right stick X) | `Comma` left / `Period` right | — | — |
| Autobrake OFF → LO → MED | R | B / ○ | `KeyK` | — | Button |
| Autothrust on / off | R | D-pad right | `KeyT` | — | Button |
| Autopilot disconnect | O (no autopilot in the MVP) | — | `Backspace` | — | — |
| Pitch trim | not on this aircraft (auto-trim); reserved for the light trainer | — | `KeyW` / `KeyS` | — | — |
| Look around | R | Right stick (returns to centre) | `Shift`+arrows | Drag on the view | Drag on the view |
| Recentre view | R | Right stick press | `Backquote` | Double click | Double tap |
| View / camera cycle | R | Back / View | `KeyC` | — | Button |
| Beginner aids (HUD) on / off | R | Left stick press | `KeyH` | — | Button |
| Pause / menu | R | Start / Menu | `KeyP`, `Escape` | — | Button |
| Restart scenario | R | Start + Back held 1 s | `Shift`+`KeyR` | — | Menu |
| Replay (after landing) | R | A / ✕ on the debrief | `Enter` | Button | Button |
| Mute | R | — | `KeyM` | Button | Button |
| Mouse-yoke mode | O | — | `KeyY` | Click the view (pointer lock) | — |
| Replay: play / pause, scrub, event, speed, camera, exit | R | A; left stick X; D-pad left / right; bumpers; Back; B | `Space`; arrows; `Comma` / `Period`; `BracketLeft` / `BracketRight`; `Digit1`–`Digit6`; `Escape` | Timeline | Timeline |

Keys follow the C172 design where the control is the same (arrows, `KeyA`/`KeyZ`, `KeyF`/`KeyR`, `KeyQ`/`KeyE`,
`KeyB`, `KeyP`, `KeyC`, and `KeyW`/`KeyS` kept free for trim). Keys are ignored while a form field has focus or with
Ctrl / Meta / Alt.

The **on-screen inceptor**: a sidestick indicator (a cross in a box, as in the PFD trainer's pad) shows the applied
pitch and roll order from whatever device is in use; on touch screens it is the control itself. A thrust-lever
gauge with the IDLE / CL / TOGA marks, the flap position, gear lights, spoiler and autobrake state and the reverse
flag form a status strip that is always visible and operable with a pointer or the keyboard.

### 5. Cockpit view in full screen

Platform facts (V: MDN and compat data):

- `element.requestFullscreen()` needs a transient user activation. Desktop Chrome 71, Firefox 64, Safari 16.4;
  Chrome for Android 71. **iPhone: not available** (compat data: iOS Safari 16.4 "partial: only on iPad, not on
  iPhone; shows an overlay button that cannot be disabled; swiping down exits"). S: WebKit closed the request for
  element fullscreen on iPhone in 2026 (<https://developer.apple.com/forums/thread/133248>).
- `screen.orientation.lock('landscape')`: Chrome for Android (in fullscreen), Firefox 144; desktop Chrome always
  rejects with `NotSupportedError`; Safari and iOS Safari: no.
- Screen Wake Lock (`navigator.wakeLock.request('screen')`): Chrome 84, Firefox 126, Safari 16.4, iOS Safari 18.4;
  secure context; released by the system when the page is hidden, so it is re-requested on `visibilitychange`.
- Pointer Lock: desktop browsers and Chrome for Android 144; not on iOS. Leaving with Esc is the browser's own
  gesture. In fullscreen, Esc exits fullscreen in most browsers.

Design:

- **"Immersive" is a layout, fullscreen is an enhancement.** The stage is `position: fixed; inset: 0; height: 100dvh`
  with `viewport-fit=cover` and safe-area padding; pressing "Fly" enters it and then *tries* the Fullscreen API,
  the landscape lock and the wake lock, each in its own `try`. On an iPhone the result is the fixed layout with
  Safari's bars; a one-line hint suggests landscape. A `fullscreenchange` or `pointerlockchange` out of the mode
  pauses the simulator and opens the menu, so Esc always behaves.
- **Portrait phones:** the world on the upper 55 % and the controls below; playable, with a "rotate for a better
  view" hint, never blocked.
- **Cockpit and instruments: hybrid.** The world and a very light **3D window frame** (glareshield, side posts,
  centre post: under 2,000 triangles) are WebGL. The **instruments are the existing SVG PFD and HTML status strip
  docked over the glareshield**. Alternatives rejected for the MVP: rendering the PFD into a texture on a 3D panel
  (the G1000 scenes do this through SVG → image → canvas every 250 ms: too slow for a primary flight display at
  60 Hz, blurred at oblique angles, not accessible) and a fully modelled cockpit (asset, licence and weight cost
  for geometry that sits below the view).
- **Eye point and view angle.** The camera is rigidly fixed to the aircraft body at the left-seat eye point
  (0.53 m left, 1.25 m above and 14.55 m ahead of the model origin; tunable). It follows pitch, bank and heading,
  so the picture down the glide path is correct by construction: on a 3° path at +2.7° of pitch, the aiming point
  sits 5.7° below the aircraft's longitudinal axis and the horizon 2.7° below it. The camera looks 6° below the
  body axis so the runway is in the upper-middle of the screen and the lower third is free for the glareshield
  and instruments. Vertical field of view 50° on a 16:9 screen (80° horizontal), widened on narrow aspect ratios
  so the horizontal field never drops below 70°; adjustable 40–65°.
  The eye is about 5.4 m above the ground at rest and more than 6 m at touchdown attitude: the debrief and the
  guide say so, because it is the main reason first flares are late.
- **Depth and precision.** Two render passes: the world with near 2 m / far 60 km, then the window frame after
  clearing depth with near 0.05 m / far 20 m. Runway markings are **drawn in the runway's fragment shader** (one
  quad, no coplanar geometry, anti-aliased with screen-space derivatives), so there is no z-fighting and no
  logarithmic depth buffer (which disables early depth rejection and costs fill rate on phones). **Camera-relative
  rendering**: the world group is positioned at minus the eye position computed in double precision, the camera
  stays at the origin, so there is no single-precision jitter 15 km out.
- **Head movement.** Look ±110° yaw and −30…+25° pitch, returning to centre on release; a small head response to
  touchdown and braking, scaled by a "camera motion" setting (0, 50, 100 %).
- **Motion comfort.** With `prefers-reduced-motion`: camera motion 0 %, no shake, replay cameras cut instead of
  easing, slow motion only on request. Independent settings: camera motion, field of view (narrower reduces
  vection), and **horizon lock** (the outside view stays level and the window frame banks instead). The simulation
  itself keeps running: it is the content.
- **Beginner aids (HUD-style, one toggle, on by default in the first scenario):** a flight-path marker (where the
  aircraft is going, from the velocity vector), a 3° reference bracket on the aiming point, large radio-altitude
  digits below 200 ft, a "FLARE" cue at 30 ft and "IDLE" at 20 ft, a sink-rate bar with the smooth / firm / hard
  bands, a crosswind arrow, PAPI state as text ("2 white, 2 red"). Drawn as an SVG overlay from a pure projection
  function, so they are crisp and testable in Node.
- **Interactive levers by ray-casting: not in the MVP.** In a forward view the thrust levers, flap lever, speedbrake
  and gear lever are below and behind the field of view; operating them would mean looking down during the flare,
  and their touch targets would be tiny. The status strip does the job and is keyboard-accessible. A paused
  "look down at the pedestal" teaching view with clickable levers is a later phase.

### 6. Outside world

- **Fictional and procedural: decided.** Real terrain is available without a key (S: the AWS Open Data "Terrain
  Tiles" bucket, <https://registry.opendata.aws/terrain-tiles/>, with per-source attribution listed at
  <https://github.com/tilezen/joerd/blob/master/docs/attribution.md>; Copernicus DEM is free to use), but imagery
  that looks right from 500 ft is not (keyed or paid services, or large downloads), real airports bring a database
  and a currency problem, and tile streaming costs requests and memory during the approach. A procedural airport
  costs nothing to download, has no licence, and can be designed for teaching (a coast for the horizon, hills that
  give scale). Commercial terms of hosted globe services were not verified.
- **Airport:** `SQ07 PUNTA CORAL`, runway 07/25, 2,800 × 45 m, elevation 0 ft, ILS `IMRC` 109.30 on 070 (the PFD
  trainer's fictional ILS), aiming point 400 m from the threshold.
- **Runway markings** (M: ICAO Annex 14 / FAA AC 150/5340-1 conventions; S: aiming point at 400 m for long runways):
  threshold bars (12 stripes, 30 m long), designation numbers, centre line (30 m stripes, 20 m gaps), aiming-point
  blocks (45 × 10 m at 400 m), touchdown-zone pairs every 150 m to 900 m, side stripes, rubber deposits darkening
  the touchdown zone (a strong visual cue for the flare). All in one shader, driven by a layout object from a pure
  module.
- **Lighting:** PAPI of four units left of the runway abeam the aiming point, each switching white ↔ red at its
  own elevation angle (2.50°, 2.83°, 3.17°, 3.50° for a 3° path: M); approach lights (900 m centre-line barrettes
  with a crossbar at 300 m), green threshold and red end bars, white edge lights at 60 m (yellow over the last
  600 m), centre-line lights, touchdown-zone lights. One `Points` draw call (about 900 points) with a shader that
  keeps a minimum on-screen size and scales intensity with time of day and visibility; no bloom pass.
- **Terrain:** flat airport plateau, sea on one side, a 128 × 128 height grid of seeded value-noise hills starting
  3 km from the runway (about 32,000 triangles), drawn with the ground shader and fog.
- **Sky and haze:** a gradient sky shader with a sun disc; exponential fog tied to a visibility value. **Cloud
  base** is a per-frame fog density that depends on eye height: inside the layer the view is white, and the runway
  appears when descending through the base. No volumetric clouds. Presets: day, dusk, night (night is cheap
  because the lights carry the picture), and visibility from 10 km down to 800 m.
- **Scenery:** terminal, tower and hangars as one merged static mesh in the MVP; trees and buildings as two
  `InstancedMesh` batches (up to 2,000 instances, in four culled sectors) in a later phase.
- **Shadows:** no shadow maps in flight. The exterior replay uses the existing blob shadow, sized and skewed by
  bank and height; one 1,024-pixel shadow map for the wheel close-up is a high-tier option later.

### 7. Playback

- **Record state, not inputs: decided.** Replaying inputs through the model would be smaller, but (a) the
  language specification leaves the precision of `Math.sin`, `Math.exp` and similar functions to each engine (M),
  so a replay would diverge between browsers and versions; (b) any change to the model would break old replays;
  (c) scrubbing backwards would mean re-simulating from the start or keeping key frames anyway. Recorded state is
  exact, scrubbable, and independent of the model. The Node checks still use scripted inputs (same engine, same
  result).
- **Format:** a `Float32Array` of frames with a fixed field list (time, position in runway metres, attitude,
  speeds, the applied controls, engine, flap, gear, spoiler and brake state, the three leg compressions, load
  factor, wind): 26 floats = 104 bytes per frame. **30 Hz above 200 ft, 60 Hz below**; each frame carries its own
  time. A six-minute approach is about 1.3 MB; the buffer is capped at ten minutes. Events are a separate list
  `{ t, id, data }` with exact (sub-frame) values. Kept in memory for the session only (too large for
  `localStorage`).
- **Interpolation:** linear between frames, shortest-arc for heading; the same code feeds the exterior cameras
  and the debrief plots.
- **Cameras** (pure rigs, unit-tested): chase (lagging the heading), runway side (a tripod 80 m from the centre
  line abeam the touchdown point, tracking with a long lens), tower, wheel close-up (low, near the touchdown
  point, used automatically around the touchdown), orbit (drag), top view (shows crab and centre-line drift), and
  the cockpit itself. A "director" mode cuts between them at the events.
- **Timeline:** scrub bar with **event markers** (1,000 ft and 500 ft gates, 100 / 50 / 30 / 20 / 10 ft, threshold,
  flare start, thrust idle, touchdown, bounce, spoilers, nose wheel, reversers, 60 kt, stopped, go-around), speeds
  0.1× to 2×, frame step, jump to previous / next event.
- **Effects and overlays:** tyre smoke puffs at each main-gear touchdown scaled by sink and crab (64 instanced
  quads), spoilers and reverser doors on the model, a trajectory ribbon coloured by sink rate with the 3° line,
  an attitude / sink / speed readout, and a control-input widget.
- **Video export and sharing:** `MediaRecorder` with `canvas.captureStream()` exists everywhere relevant (compat
  data: Chrome 47 / 51, Firefox 25 / 43, Safari 14.1 / 11), but it records only the canvas (the HTML overlays would
  have to be drawn into it), the container differs by browser, and encoding while rendering costs frames on
  phones. WebCodecs would add a muxing library. **Not in the MVP.** Worth doing later: a **result card** (a canvas
  image with grade, sink rate, touchdown point and a profile plot) shared through `navigator.share` where
  `canShare` accepts files (compat data: Safari 12.1+, Chrome for Android, Chrome 128 desktop) and downloadable
  elsewhere; then a ten-second clip around the touchdown.

### 8. Scoring and teaching

- **Approach gate** at 500 ft above the runway (and 1,000 ft in the low-visibility scenario): speed within
  VAPP −5 / +10 kt, sink not above 1,000 ft/min, within one dot of localizer and glideslope, landing configuration,
  bank within 7°. An unstable gate followed by a go-around scores as a correct decision.
- **Touchdown** (the bands are in the plan): sink rate and gear load, distance from the threshold, distance from
  the centre line, pitch (tail strike at 11.7° with the gear compressed; flat or nose-first below 1°), bank, crab
  and sideways drift, speed relative to VAPP, time from 50 ft to touchdown (float).
- **Rollout:** bounces, time to lower the nose wheel and its sink rate, spoilers, reversers, staying within the
  runway, stopping distance and runway remaining.
- **Result:** a score of 0–100, a grade A–D from the weighted score, capped at C when any category is D, named outcome (smooth,
  firm, hard, bounced, long, short, off centre, tail strike, off the runway, go-around), and one **cause-and-remedy
  tip per fault**, worst first. The debrief shows the table, a height-against-distance plot with the 3° line, a
  plan view, the stick and thrust traces, the best result per scenario, and the "Watch replay" button.
- **Scenarios**, progressive: short final in calm air with every aid; 3 NM final; 5 NM with manual thrust;
  headwind with gusts; crosswind 10 kt then 20 kt; low cloud and visibility flown on the PFD's ILS until the lights
  appear; night; an unstable start that should end in a go-around; configure-it-yourself from 8 NM; later, wind
  shear on short final.
- **Assists** (each can be switched off; the debrief states which were on): automatic rudder and de-crab,
  autothrust speed hold, beginner aids, autobrake, slow time (0.75×). "Show me": a reference pilot flies the
  scenario; it is the same pilot the Node checks use to prove every scenario can be landed.
- **Tie-in with the existing debrief:** grade letters, tips and best-grade storage follow the PFD manoeuvres mode;
  the approach phase can be scored with the shared run engine planned by the C172 simulator.

### 9. Libraries and performance

Versions, licences and dates from the npm registry on 2026-12-24 (V); sizes measured (X) with `three@0.186.1`.

| Library | Version, licence, last publish | Measured size | Decision |
|---|---|---|---|
| three.js, `WebGLRenderer` | 0.188.0 latest (repo pins `~0.186.1`), MIT, 2026-12 | 577.7 kB / **146.8 kB gzip** for the set of classes this page needs: the same as the chunk the site already ships, so tree-shaking gains nothing | **Use**, same version, same shared lazy chunk (already cached for visitors of the other labs) |
| three.js, `WebGPURenderer` (`three/webgpu`) | same package | 790.9 kB / **216.5 kB gzip** for a minimal scene | **No.** It is a second renderer build beside the one the other labs use. WebGPU is absent in Firefox for Android and partial on Linux and Firefox desktop (compat data), so most code would run on its WebGL 2 fallback anyway; S: forum reports of higher CPU cost per draw and slower first frame (<https://discourse.threejs.org/tag/webgpu-renderer/1686>). Nothing here needs compute shaders. Revisit when the whole site moves. |
| Babylon.js (`@babylonjs/core`) | 9.40.0, Apache-2.0, 2026-12 | 2,113 kB / **492.7 kB gzip** for engine + scene + camera + lights + box + ground + two materials (deep imports); 7.6 MB / 1.69 MB gzip for the whole package | **No.** A second engine, three times the size, no shared code with the other labs. |
| Rapier / cannon-es | see section 3 | 1,169 kB gzip / 26.7 kB gzip | **No** (custom dynamics). |
| JSBSim | see section 3 | — | **No.** |
| Post-processing | three's `EffectComposer` + bloom: 19.5 kB / 4.7 kB gzip; `postprocessing` 6.39.6 (Zlib): 159.9 kB / 73.8 kB gzip | | **None.** A full-screen pass is the most expensive thing one can add on a phone. Light glow is done in the light shader; anti-aliasing by the context's MSAA. |
| Sky | three's `Sky` add-on: 9.9 kB / 3.8 kB gzip | | **No**: a 30-line gradient shader does it. |
| Audio | Web Audio API (built in); `howler` 2.2.4, MIT, last publish 2023-09: 37.3 kB / 10.2 kB gzip; `tone` 15.1.22, MIT: 242.9 kB / 62.5 kB gzip | | **Web Audio directly.** The sounds are synthesised; a sample player adds nothing. |
| glTF pipeline | `GLTFLoader` + `DRACOLoader` + `KTX2Loader` + Meshopt decoder: 140.8 kB / 48.3 kB gzip, plus Draco decoder 285.7 kB / 88.2 kB gzip and Basis transcoder 527.3 kB / 245.4 kB gzip (WebAssembly) | | **Not in the MVP**: everything is procedural, so there are no assets, no loaders and no asset licences. If a modelled cockpit or airliner is wanted later: glTF with Meshopt compression (small decoder), KTX2 only if texture memory requires it, never Draco and Basis together. |
| Simulation in a worker | — | step cost ≈ 0.1 µs measured for the prototype | **No.** The model costs microseconds per frame; a worker would add a frame of input latency and message traffic. |
| `OffscreenCanvas` rendering in a worker | Chrome 69, Firefox 105, Safari 16.4 | | **No** for now: the overlays and input live on the main thread, and with under 100 draw calls the renderer is not the main-thread problem. Reconsider only if profiling shows the Svelte overlays delaying frames. |

**Budget** (enforced by a build check and measured in the browser):

| Item | Budget |
|---|---|
| Landing page and other labs | byte-identical chunks except the landing entry (+ one list item) and the PFD entry (+ one link); **no new preload or import** of this page's chunks |
| This page's entry JS (shell, PFD components, simulation, input) | ≤ 110 kB gzip, no `three` |
| Lazy chunks | shared `three` 146 kB gzip (existing); 3D world ≤ 35 kB gzip; audio ≤ 6 kB gzip; debrief + replay UI ≤ 18 kB gzip |
| JavaScript to the first flyable frame | ≤ 300 kB gzip; first frame within 2.5 s of pressing "Fly" on a mid-range phone on 4G with a cold cache |
| Binary assets | 0 in the MVP (≤ 150 kB if recorded callouts are added) |
| Simulation | ≤ 0.2 ms per frame; no allocation per step or per frame |
| Mid-range phone (2022–2023 Android, or an iPhone of the same years) | 60 fps target, never below 30; frame ≤ 16.6 ms at an adaptive pixel ratio of 0.75–1.5; ≤ 60 draw calls in the cockpit view and ≤ 90 in replay; ≤ 150,000 triangles; ≤ 32 MB of textures and buffers; no shadow maps |
| Integrated-GPU laptop at 1080p | 60 fps at pixel ratio 1 (up to 2 if there is headroom); ≤ 120 draw calls; ≤ 300,000 triangles; ≤ 64 MB |
| Main thread | ≤ 6 ms of script per frame at the 95th percentile (4× CPU throttle on the laptop as a proxy); no long task over 50 ms while flying |

**Adaptive quality:** an initial tier (low / medium / high) from the device (touch + small screen, `hardwareConcurrency`,
software renderer string) and then a controller on the measured frame time: above 20 ms for one second, the pixel
ratio drops by 15 % (floor 0.75 on phones, 1.0 on desktop, never below 0.6 × CSS pixels); below 12 ms for three
seconds, it rises to the cap (1.5 phones, 2 desktop). If the floor is reached, the tier drops: scenery instances
off, every second edge light, PFD refresh at 30 Hz. The simulation rate never adapts. A manual override is in the
settings.

**Measuring:** `?debug` shows frames per second, frame-time percentiles, simulation time, `renderer.info` (calls,
triangles, geometries, textures), pixel ratio and tier, and exposes them through `window.__ldg()`. Chrome's
performance panel with CPU throttling for main-thread cost; two real reference devices for the go/no-go; headless
Chrome renders through a software rasteriser (X: WebGL 2 is available there), which is good for functional smoke
tests and **meaningless for frame rate**. A Node script reads `dist/` after the build and fails on any budget or
isolation breach.

### 10. Audio

- **Rules** (V: MDN autoplay guide): an `AudioContext` created before a user gesture starts suspended; it is
  created or resumed in the click handler of the "Fly" button. The mute state is stored; a mute control is always
  visible and bound to `KeyM`.
- **Synthesised, no samples:** engines (two detuned tonal stacks plus band-passed noise following N1, with a spool
  lag), airflow (filtered noise following dynamic pressure, louder with gear and flaps), touchdown (a short low
  thump plus a noise burst scaled by gear load), tyre chirp, rollout rumble following ground speed, spoiler and
  reverser roar, a simple chime for warnings. No licences, a few kB of code.
- **Callouts** ("one hundred", "fifty", "thirty", "twenty", "retard", "ten", "minimum"): the timing matters (three
  callouts in two seconds). The browser's speech synthesis is free but its latency and voices vary and it is
  unreliable on iOS, so it cannot be the primary path. Options: (a) **always captions** (large, high-contrast,
  `aria-live`), which the MVP does; (b) original recordings made for the site (about ten clips, under 100 kB),
  recommended once the owner provides or approves a voice; (c) speech synthesis as a stop-gap where it is fast
  enough. Manufacturer callout audio is never copied.
- Sound events are also captioned ("touchdown", "spoilers", "reverse"); nothing is conveyed by sound alone.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Name | ES "Simulador de aterrizaje A320", EN "A320 Landing Simulator"; landing-page label "Landing Simulator" | Matches "PFD Trainer", "C172 Simulator". |
| Route | `/labs/landing-trainer/` and `/en/labs/landing-trainer/` | Same `-trainer` pattern, redirects and `/en/` copy as the other labs. |
| Code location | `src/labs/ldg/`, Vite input key `ldg`, storage prefix `qubits.ldg.` | "landing" already means the home page in this repository. |
| Aircraft | A320-type, 64 t, flaps FULL; light trainer later as a profile | Section 2. |
| Dynamics | Custom model-following 6-DOF, 1/120 s, plain JS | Section 3. |
| Renderer | three.js `WebGLRenderer` from the existing shared chunk; one module imports `three` (`view3d/world3d.js`) | Section 9. |
| Instruments | Existing SVG PFD through an adapter, HTML status strip, SVG aids | Section 5. |
| World | Fictional procedural airport `SQ07 PUNTA CORAL` | Section 6. |
| Input | Shared action layer (`src/labs/shared/input/`): keyboard, Gamepad API, mouse, touch; bindings and calibration stored | Section 4. |
| Replay | Recorded state, exterior cameras, timeline; no video export in the MVP | Section 7. |
| Audio | Web Audio, synthesised, captions always; default on after "Fly" with a visible mute | Section 10. |
| Without WebGL | The page explains it and offers an instrument-only mode (PFD, status strip and a side-profile plot): still flyable on the ILS | 3D explains, never blocks, as in every lab. |
| Intro | No cockpit fly-in in the MVP | The page opens on a briefing screen; the fly-in can be reused later. |
| Branding | "A320" only as a nominative reference; no logos, liveries, manual text or manufacturer audio | As the other labs. |
| Disclaimer | Same wording as the PFD trainer, with "simulator" | |

## Relationship with the C172 simulator

Both documents of the C172 simulator exist and were read; the owner has confirmed its aircraft (172S, analogue
panel), auto-rudder by default and sound as an opt-in second version. Those are that simulator's decisions. The two
simulators are complementary: the C172 one teaches the first hours on instruments drawn in SVG, with landing as
one lesson; this one is a full-screen 3D landing trainer on an airliner.

### What should be shared

| Shared module | Content | Used by this simulator | What the C172 plan would change |
|---|---|---|---|
| `src/labs/shared/flight/atmosphere.js` | ISA density ratio, IAS ↔ TAS | yes | Its planned `src/labs/c172/lib/atmosphere.js` (spec structure) becomes this file or re-exports it. |
| `src/labs/shared/flight/wind.js` | steady wind, near-ground profile, seeded gust filter | yes | Its state has `wind: { dir, kt }` (constant). No change for its MVP; its second version (crosswind lessons) calls `windAt()` instead of adding its own. |
| `src/labs/shared/flight/gear.js` | spring-damper leg, tyre friction and cornering | yes | Its MVP ground model (step 7: `N = max(0, W − L)`, one scripted bounce in step 8) stays. Its second version (ground effect, crosswind landings) replaces steps 7–8 with the shared legs and a C172 constants row instead of growing the special cases. |
| `src/labs/shared/flight/touchdown.js` | the touchdown record and its classification | yes | Its `touchdown` record is `{ t, vs, ias, pitch, bank, crab, cross, along, kind }`. This design uses the **same field names** and adds `gs`, `g`, `drift`. The C172 plan should state that `vs` is the sink rate as a positive number of ft/min and take the classifier (with its own `TOUCHDOWN` bands) from here. |
| Flight dynamics core | — | — | **Not one shared `step()`**. The C172 model is an angle-of-attack-command point mass at 1/60 s (the right tool for "pitch for airspeed, power for altitude"); this one is force-based with control laws at 1/120 s. They share the helpers above and the conventions (degrees, knots, feet; `x` east and `y` north in metres from the landing threshold; pitch + up; bank + right), which is why this design adopts the C172 plan's axes. A common `step()` is worth it only when the light-trainer profile is added here: then the C172 lab can switch to it behind its existing `lib/sim.js` exports (`step`, `setYoke`, `setThrottle`, `setTrim`, `setFlaps`, `setRudder`, `setBrake`, `refresh`, `trimFor`) without touching its instruments, lessons or checks. |
| `src/labs/shared/input/` | actions, keyboard, Gamepad API, curves, bindings, calibration | yes | Its plan handles keys inside `Controls.svelte` and leaves "gamepad and tilt" to its second version. Change: its Task 4 reads actions from the shared layer with a `c172` profile (its key table already matches this design's defaults), which gives it controllers in its first version for free and one remapping screen for both labs. Storage key `qubits.input.v1` is common. |
| `src/labs/shared/world/runway.js` | runway frame, markings layout, PAPI, ILS / glidepath deviation (pure) | yes | Its `src/labs/c172/lib/world.js` keeps its exports (`AIRPORT`, `RUNWAY`, `PATTERN`, `runwayFrame`, `onRunway`, `glidepathDev`) and implements the last three by calling the shared functions with its own runway (`SQ01`, 1,585 × 30 m, aim 300 m). Its SVG windshield takes the number of white lights from `papiState()`. |
| `src/labs/shared/three/runway.js`, `sky.js`, `lights.js` | runway shader mesh from a layout, sky, light points | yes | Its Task 9 (`view3d/world3d.js`: "the runway at its true place and length with threshold marks and centre line") calls `buildRunway(THREE, layout)` instead of building its own strip. |
| `src/labs/shared/replay/recorder.js` | fixed-field ring recorder, events, interpolated sampling | yes | Nothing in its MVP (its debrief uses the run samples). Its 3D view can later replay a landing with the same recorder and camera rigs. |
| `src/labs/shared/maneuvers/run.js` | phases, deviations, time-in-tolerance grade, best-grade store | yes, for the approach phase | **No change: this design adopts the C172 plan's contract as written** (`createRun(man, { axes, sampleS })`, `scoreRun(run, { tol })`, `createBestStore`, `GRADES`). Whichever plan is implemented first creates the file; the other imports it. The touchdown score is specific to this lab (`lib/scoring.js`). |
| `src/labs/shared/three/aircraft.js` | A320 exterior model | yes (+ spoiler and reverser nodes) | Nothing. |
| `src/labs/shared/three/c172.js` (planned by the C172 plan) | C172 exterior model | later, for the light-trainer profile | Nothing. |

Both plans add an entry to the same seven integration files (`vite.config.js`, `src/seo.js`,
`scripts/localize-heads.mjs`, `src/App.svelte`, `public/sitemap.xml`, both `vercel.json`) and a section to
`AGENTS.md`. These are append-only edits; whichever lands second rebases on the first.

### Which to build first

**Recommended order:**

1. **This simulator's Phase 0 (the flare spike)**: it answers the one question that can sink the project (can a
   visitor flare a force-based model at 60 fps in a full-screen 3D cockpit, on a phone and with a controller), and
   its answer also tells the C172 simulator whether a forward 3D view should be its default instead of the SVG
   windshield (a risk its own spec lists).
2. **This simulator's Phase 1 (shared foundations: input layer, runway and flight helpers)**, small and mostly pure
   code.
3. **The C172 MVP and this simulator's Phases 2–4 in parallel.** Their files are disjoint apart from the
   integration files above. The C172 MVP then starts on the shared input and runway modules instead of writing
   throw-away versions.

If only one thing can ship first and risk matters more than reuse, ship the **C172 MVP first**: it is SVG-first,
needs no new 3D, and every number in it is already pinned by checks. The cost is that it writes its own keyboard
handling, runway maths and ground model, which are then replaced.

## Site integration

| Where | Change |
|---|---|
| `labs/landing-trainer/index.html` | New entry: Spanish head (title, description, canonical, three hreflang links, Open Graph, Twitter, JSON-LD `WebApplication` + `BreadcrumbList`), `viewport-fit=cover`, fonts, `<div id="app">`, module script. |
| `vite.config.js` | Input `ldg`. `chunkSizeWarningLimit` unchanged. |
| `src/seo.js` | `seo.ldg.es` / `seo.ldg.en`. |
| `scripts/localize-heads.mjs` | Block writing `dist/en/labs/landing-trainer/index.html`. |
| `src/App.svelte` | One more item in `copy.labs` (ES and EN). |
| `public/sitemap.xml` | Two `<url>` entries with hreflang alternates. |
| `vercel.json` (repository root, production) | Trailing-slash redirects for `/labs/landing-trainer` and `/en/labs/landing-trainer`. |
| `landing-page-svelte/vercel.json` | The three rewrites every lab has. |
| PFD trainer (`src/labs/pfd/i18n.js`, `App.svelte`) | Header link "Aterrizaje →" / "Landing →" and a footer link "Aterriza el A320 →" / "Land the A320 →". |
| This page's header | "PFD →", "MCDU →", language switch, "← Qub-its" to `/#labs`. |
| `AGENTS.md` | A "Landing Simulator" section and the multi-page note. |

`robots.txt` needs no change. No promo tab.

## Structure

```
landing-page-svelte/
  labs/landing-trainer/index.html
  src/labs/ldg/
    main.js, App.svelte, ldg.css, i18n.js
    lib/
      aircraft-a320.js    constants and coefficients (the only place numbers live)
      schema.js           state shape + createInitialState()
      laws.js             pitch / roll / yaw laws, autothrust, autobrake, spoiler and reverser logic (pure)
      sim.js              step(state, dt), control setters, refresh, trimFor (pure)
      scenarios.js        SCENARIO_LIST, applyScenario(state, id, seed)
      events.js           gates, callouts, touchdown, bounce, rollout events (pure)
      scoring.js          scoreLanding(...) → result, tips
      pilot.js            reference pilot: demo and Node checks
      pfd-adapter.js      landing state → the object the SVG PFD reads
      camera.js           eye pose, field of view, replay camera rigs (pure)
      hud.js              projection for the beginner aids (pure)
      quality.js          adaptive-quality controller (pure)
      interp.js           render interpolation fields
      flight.svelte.js    the flight store + fixed-step loop + input application
      session.svelte.js   mode machine: briefing / flying / paused / debrief / replay
    components/           Stage, PfdDock, StatusStrip, Aids, TouchControls, Captions, Briefing, PauseMenu,
                          Settings, Bindings, Debrief, ReplayBar, ProfileView (.svelte)
    content/              scenarios.js (texts), tips.js, guide.js, glossary.js
    view3d/world3d.js     the ONLY module importing three (lazy)
    audio/audio.js        Web Audio synthesis (lazy)
  src/labs/shared/
    input/                actions.js, curves.js, bindings.js (pure); gamepad.js, keyboard.js, pointer.js, input.js
    flight/               atmosphere.js, wind.js, gear.js, touchdown.js (pure)
    world/runway.js       (pure)
    replay/recorder.js    (pure)
    maneuvers/run.js      (pure; created here only if the C172 plan has not created it)
    three/                runway.js, sky.js, lights.js, deck-frame.js, fx.js (take THREE as a parameter);
                          aircraft.js gains spoiler and reverser nodes
  scripts/                check-ldg.mjs, check-ldg-input.mjs, check-ldg-world.mjs, check-ldg-replay.mjs,
                          check-ldg-content.mjs, check-ldg-budget.mjs
```

## Storage

`localStorage`, every access in try/catch: `qubits.ldg.progress.v1` (best result per scenario),
`qubits.ldg.settings.v1` (assists, quality, field of view, camera motion, horizon lock, audio, units),
`qubits.input.v1` (bindings and calibration per device, shared with other labs). Replays stay in memory. No
account, no server, no cookies.

## i18n, accessibility, motion

- Language from the path, strings in `i18n.js`, content objects `{ es, en }`, English head written at build time.
- Everything can be done from the keyboard: menus are real buttons with focus management, the status strip is
  operable, the timeline is a slider. Focus is never trapped by the canvas.
- Callouts and sound events are captioned; warnings use `aria-live="assertive"`, the rest polite. Colour is never
  the only carrier (PAPI and sink bands have text).
- Pause at any time; no timed menus; slow-time assist.
- The debrief is plain HTML (table and text), usable with a screen reader.
- Motion: section 5. The page loop stops when the tab is hidden.

## MVP and later

- **MVP:** the A320, three scenarios (short final calm, 3 NM final, crosswind 10 kt), keyboard + standard gamepad +
  touch + mouse look, remapping and calibration for other devices, full-screen cockpit view with the PFD dock,
  status strip and beginner aids, day and dusk with visibility presets, runway with markings, PAPI and lights,
  synthesised audio with captions, go-around, scoring and debrief, exterior replay with seven cameras (six exterior plus the cockpit), timeline and
  event markers, "Show me", adaptive quality, instrument-only fallback.
- **Later:** more scenarios (gusts, 20 kt crosswind, low cloud on the ILS, night, unstable start, configure
  yourself, wind shear); instanced scenery; result card and sharing; clip export; controller haptics; the paused
  pedestal view with clickable levers; a coupled approach with autopilot disconnect; recorded callouts; the
  light-trainer profile shared with the C172 simulator; an installable web-app manifest for a chrome-less iPhone
  experience; device tilt as an experiment.

## Risks

- **The flare may not be flyable by a newcomer.** It is the first thing built, with go/no-go criteria in the
  plan; mitigations in order: tune the flare law and ground effect, keep the flare cue on by default, add an
  assisted flare.
- **Phones.** Fill rate at high pixel densities, heat, Safari's lack of fullscreen and orientation lock.
  Mitigation: adaptive pixel ratio, no post-processing, no shadows, a layout that works without fullscreen.
- **Unverified numbers.** Most aviation figures are search summaries or memory (table in section 2). Mitigation:
  wide bands, one constants file, the disclaimer; a pilot's review before launch is recommended.
- **Non-standard controllers** vary by browser and operating system and could not be tested here. Mitigation:
  calibration and binding by moving the control; nothing depends on a guessed axis order.
- **Reusing the PFD components across pages** couples the two labs. Mitigation: the adapter is the only contact
  point and a check asserts the fields the PFD reads.
- **Scope.** This is the largest lab so far. Mitigation: the phases are shippable one by one and the MVP is three
  scenarios.
- **Concurrent work.** The C172 plan creates `shared/maneuvers/run.js` and edits the same integration files.
  Mitigation: identical contract, append-only edits.

## Owner decisions (2026-12-24)

- A320 for the first version; light trainer later as a shared profile. Confirmed.
- Light window frame with docked instruments instead of a fully modelled cockpit. Confirmed, then **changed after flying
  Phase 0**: the owner wants to see the interior and the controls. See "Cockpit and sound added after Phase 0" in the plan.
- Order: this simulator's Phases 0 and 1, then both simulators in parallel. Confirmed.
- Sound on by default after "Fly", with a visible mute. Confirmed.

## Open questions for the owner

1. Which two devices are the performance references, and who flies the human flare test? Needed before Task 0.3.
2. Name and URL: "A320 Landing Simulator" at `/labs/landing-trainer/` (default)?
3. Callout voice: captions and optional browser speech for now (default), or original recordings?
4. Should a licensed pilot review the numbers and the feedback texts before launch (recommended)?
5. Is a real-world airport ever wanted? The design assumes no.
