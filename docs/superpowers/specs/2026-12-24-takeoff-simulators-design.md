# Takeoff simulators (737 MAX 8 and Cessna 172) — research and design

Date: 2026-12-24
Status: approved by the owner on 2026-12-24 (737 first). Plan: `docs/superpowers/plans/2026-12-24-takeoff-simulators.md`.
Paths are relative to `landing-page-svelte/`.

## Request

The owner asked: check whether the site already has a takeoff simulator (perhaps a 737 MAX); if not, plan a takeoff for a
Boeing 737 MAX and one for the Cessna, **with a 3D view from the cockpit**.

## What exists today (checked on `main`, 311046c, in code and in a browser)

| Lab | Takeoff? | 3D cockpit? |
|---|---|---|
| 737 of any kind | no: no such aircraft on the site | — |
| A320 landing (`src/labs/ldg/`) | no: every scenario starts in the air | yes, complete flight deck |
| C172 (`src/labs/c172/`) | **yes**: scenario `runway`, lesson `takeoff`, graded manoeuvre `takeoff` | **no**: flat windshield above a flat SVG panel; the 3D window only has outside cameras (behind, side, tower) |
| PFD trainer (`src/labs/pfd/`) | a `takeoff` scenario to read the instrument; not hand-flown from a cockpit | no |
| MCDU, E6B, G1000 | no | G1000 has a cockpit scene for study, not flown |

So the 737 is a new simulator, and the Cessna needs a cockpit, not a new flight.

## Goals

1. **737 MAX 8:** line up, set thrust, keep the centre line, rotate at VR, climb, gear up, flaps up, from the left seat in 3D.
   Rejected takeoff too. Lessons, a grade, replay from outside.
2. **Cessna 172:** the takeoff that already exists, flown from a 3D cockpit with working analogue instruments.
3. Nothing the A320 or the C172 does today changes.

**Non-goals:** engine failure with asymmetric thrust (second version), FMC and preflight, taxi, autopilot, landing the 737,
copying Boeing or Cessna artwork, real flight training. **MCAS and the MAX accidents are not simulated or alluded to.** The aircraft
is presented as an ordinary 737-8.
**Real airports and published departures** belong to a separate plan (see "Boundary").

## Approaches

| | For | Against |
|---|---|---|
| **A. New 737 page on a core shared with the A320; cockpit view added to the C172 page** (chosen) | Reuses gear, wind, input, replay, sound, world. Each aircraft keeps one home. The Cessna's lessons work in the cockpit at once | Needs a careful extraction from the A320, guarded by its checks |
| B. One takeoff page with an aircraft selector | One address | Two unrelated flight models in one page; duplicates the C172's lessons; heavier on phones |
| C. Copy the A320 folder and edit | Fastest start | About 3,000 duplicated lines; every later fix done twice |

The owner has not picked between these yet: approving the plan approves A.

## Findings

### The A320 core can take off
A throwaway copy with 737 numbers (65 t, 127 m², 249 kN, fly-by-wire pitch law still in place) started from standstill, in Node:

| Rotation | Lift-off | 35 ft | Then |
|---|---|---|---|
| 140 kt, 2.5°/s | 157 kt, 7.4°, 1,176 m, 29 s | 163 kt at 1,382 m | steady 15°, 165 kt, about 3,300 ft/min |
| 140 kt, 4°/s | 157 kt, 7.7°, 1,170 m | 162 kt at 1,354 m | same |
| 125 kt (early) | 149 kt, 9.1°, 1,038 m | 155 kt at 1,223 m | same |

The forces and gear work from zero speed. This is a feasibility result, not a validated 737. What has to change:

- Aircraft and runway are module constants (`AC`, `SQ07`, imported in `sim.js`, `laws.js`, `camera.js`, `events.js`, `pilot.js`, `tape.js`).
- The flap tables assume five positions; the 737 has nine.
- `outcome` logic is written for landings (`goAround` at full thrust, `landed` when stopped).
- Pitch law is Airbus fly-by-wire. The 737 has a **yoke and trim**: a released yoke returns to the trimmed speed.
- Thrust does not fall with altitude. Harmless on an approach, wrong for a climb.

### The cockpit
- `shared/three/flight-deck.js` is an A320 (sidestick, FCU, six displays). Its geometry collector, engraving and lever helpers are generic but
  private. The 737 needs its own deck: yoke, four large landscape displays, mode panel, gear lever, thrust levers, trim wheels.
- `world3d.js` of the A320 has the good outside world (sky, fields, runway, scenery) and the two-pass drawing that skips the ground behind the
  panel. The C172 has a simpler grid. Both should use the A320's.
- Analogue dials: **face painted once on a canvas, needles as small moving meshes.** No texture upload per frame, which suits phones. Redrawing the
  SVG panel into a texture, as the G1000 course does, is too slow for flight.

### 737-8 numbers
**V** = opened source, **D** = derived here, **M** = memory. No official 737-8 speed table could be opened: V speeds are plausible, not book values.

| Item | Value | | Source |
|---|---|---|---|
| Takeoff weight used | 65,000 kg (maximum 82,644 kg) | V for maximum | [Boeing airport planning document, rev. K](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737MAX_RevK.pdf) |
| Span | 35.92 m | V | [AeroCorner](https://aerocorner.com/aircraft/boeing-737-max-8/) |
| Wing area | 127 m² | M | |
| Thrust | 2 × 130 kN listed; 249 kN total used | V / M | AeroCorner; rating used is LEAP-1B27 from memory |
| Wheelbase / track | 15.6 m / 5.72 m | M | in the Boeing drawings, which have no readable text |
| Flaps | UP, 1, 2, 5, 10, 15, 25, 30, 40; takeoff with 5 | M | |
| V1 / VR / V2 at 65 t, flaps 5 | 134 / 136 / 148 kt | D | 737-800 at 55 t: 125 / 125 / 136 ([IVAO](https://wiki.ivao.aero/en/home/training/documentation/Use_of_takeoff_charts_B737)), scaled by √(65/55), V1 kept 2 kt below VR |
| Rotation | 2–2.5°/s, continuous, towards 15° | V | [AAIB, G-TAWY](https://assets.publishing.service.gov.uk/media/62cd75cdd3bf7f3008697add/Boeing_737-8K5_G-TAWY_08-22.pdf) (a 737-800) |
| Lift-off attitude, 737-8 flaps 5 | 8.0°, tail 51 cm clear | V | [b737.org.uk](http://www.b737.org.uk/tailstrikes.htm) (enthusiast site) |
| Tail strike | 11° | V | same page and AAIB, for the 737-800 |
| Thrust setting | about 40 % N1, stabilise, then takeoff thrust | V | [Flaps 2 Approach](https://www.flaps2approach.com/journal/2014/8/4/boeing-737-800-takeoff-procedure-simplified.html) (simulator site) |
| Climb | V2 + 15 to 20; gear up at positive rate; no flap retraction below 1,000 ft | V | same page |
| Flap limits | 1–5: 250; 10: 210; 15: 200; 25: 190; 30: 175; 40: 166 kt | V | [study cards](https://www.brainscape.com/flashcards/737-max-14798019/packs/21792536), unofficial |
| Gear | retract below 235 kt | V | same |
| Reject | many reasons at low speed; at high speed only fire, engine failure, unsafe to fly. Brakes, idle, speedbrakes, reverse | V | [FAA Takeoff Safety Training Aid](https://www.icao.int/sites/default/files/sp-files/SAM/Documents/2014-UNSTAPPCH/FAA%20Takeoff%20Safety%20Training%20Aid.pdf) |

A pilot's review of these numbers is recommended before publishing.

### Cessna 172S
The existing model already passes its takeoff check: 864 ft of roll and 1,674 ft over 50 ft (reference used: 960 and 1,630), VR 55, VY 74. Power
already pulls the nose left, hidden by the automatic rudder. The FAA's
[Airplane Flying Handbook, chapter 6](https://www.faasafety.gov/files/events/SO/SO15/2022/SO15112841/Chapter6TakeoffsAndDepartureClimbs.pdf) lists as common errors
abrupt throttle, not anticipating the left turn, and forcing the aeroplane off. Short-field speeds at 2,550 lb: 51 kt lift-off, 56 kt at 50 ft
([University of Dubuque checklist](https://www.dbq.edu/media/Academics/Aviation/Forms/Cessna-172S---Normal-and-Emergency-Checklists.pdf)).

## Design

### 737 page: `/labs/takeoff-trainer/` and `/en/labs/takeoff-trainer/`, "737 MAX Takeoff Simulator"
- Same shape as the A320 page: full window, briefing, fly, result, replay. Views: cockpit, runway, controls; drag to look.
- **Sequence:** lined up, brakes on → thrust to 40 % → takeoff thrust → "80 knots" → "V1" → "Rotate" → "Positive rate" → gear up → 1,000 ft: lower
  the nose, accelerate, flaps 1, flaps UP → 3,000 ft: result.
- **Reject:** thrust idle on the ground at speed starts it; the RTO autobrake and the spoilers act above 90 kt (M), reverse is held by the pilot.
- **Aids, on at first:** automatic centre-line steering, on-screen prompts, a pitch target on the display.
- **Controls:** the shared input layer. Keyboard, controller and touch; touch shows only the buttons that apply at that moment (TOGA, gear, flaps, brakes).
- **Lessons:** centre line and thrust; rotation; positive rate and gear; cleaning up; reject at low speed; reject just before V1; 10 kt crosswind; graded takeoff.
- **Grade:** start and rate of rotation, lift-off attitude, tail margin, centre line, speed at 35 ft, climb speed, gear, flaps. A tail strike, runway exit or overrun gives no grade.

### Cessna: "Cabina" on the page it already has
- A header button switches to a full-window 3D cockpit: six dials, tachometer, flap, trim and throttle controls, yoke, window frame, wing and strut,
  cowling and propeller. Lessons and manoeuvres keep running, with their prompt on top.
- The SVG panel stays the default and the fallback without WebGL; explain mode stays there.
- One new lesson: short-field takeoff. Pedal lessons and sound remain in the C172's approved second version; the cockpit does not depend on them.

### Shared pieces
`createJet({ aircraft, runway })` (flight core), `buildDeckShape` (geometry collector), `createCockpitView` (two-pass drawing and outside world). The A320
moves onto them **with identical results**.

### Speed on phones
`three` stays in its lazy chunk (146.6 kB gzip today, shared). The 737's own lazy 3D code at most 25 kB gzip; the C172's entry grows by at most 3 kB gzip and the
cockpit loads only when opened. The landing page gains one card and nothing else.

## Boundary with "real runways and published departures"

Agreed between the two threads on 2026-12-24:
- This plan: aircraft, cockpits, runway roll to initial climb, on the fictional runways SQ07 and SQ01.
- The other: airport and runway catalogue, terrain, departure data, lateral route, airport picker.
- Real departures often turn at 400–1,000 ft, so a departure **replaces** the straight climb. Therefore: 3,000 ft is the end of the lesson, not a limit of the model, which
  must turn, clean up and climb to about 10,000 ft; guidance reads heading or track, altitude and speed targets given from outside; the runway is a parameter; the roll
  starts at the physical end of the runway (`-displacedM` when present). The other plan may add optional fields to `Runway`.

## Risks

| Risk | Answer |
|---|---|
| Rotation by keyboard feels wrong or always strikes the tail | It is built first and flown by the owner before anything else |
| Extraction changes the A320 | Recorded flights compared number by number before and after |
| Another thread edits the A320's sound | Extraction touches flight and drawing only; sound is imported, not moved |
| Phone smoothness | Same technique as the A320, but that has not been measured on a real phone either |
| Numbers not official | Marked here; pilot review recommended |
