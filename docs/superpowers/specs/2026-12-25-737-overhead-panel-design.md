# 737 MAX overhead panel — research and design

Date: 2026-12-25
Status: **approved by the owner on 2026-12-25 (approach A, full scope).** Plan: `docs/superpowers/plans/2026-12-25-737-overhead-panel.md`.
Paths are relative to `landing-page-svelte/`.

## Request

The owner, in his words: the 737 should have its overhead controls ("los que tiene en la cabeza los pilotos") **visible and operable**;
find out which they are and replicate them, **as a guide for students of this aircraft**, "porque muchas veces imprimen todo el panel y lo
pegan en sus paredes para estudiarlo".

Reading chosen: the whole overhead, forward (P5 forward) and aft (P5 aft), of the 737-8 that the site already has. The study page and the
printable sheet are **our proposal**, drawn from the last sentence; he did not order them.

## What exists today

- `/labs/takeoff-trainer/` has a decorative overhead in `src/labs/shared/three/deck-737.js`: 7 × 8 generic switches, no names, nothing moves.
- The head can look up only 35° (`LOOK_LIMITS` in `src/labs/tko/lib/deck-pose.js`), so most of it is never seen.
- Dragging on the picture turns the head. Nothing in the cockpit can be clicked.
- `src/labs/tko/` has no electrical, fuel, bleed or hydraulic systems; the flight starts lined up with everything running.

## Goals and non-goals

1. Every control and light of both panels, in its place, with its real label, movable in the 3D cockpit.
2. Moving one lights or puts out the right lights, by simple and tested rules.
3. Each one explained in Spanish and English: what it does, its positions, when its light comes on, how it stands for takeoff.
4. A complete, readable flat view to study, and a sheet to print.

**Non-goals, first version:** failures and their checklists; switches that change how the aircraft flies (see "In flight"); a full start with
engine figures; cargo fire and the pedestal; circuit breakers; airline-specific variants; use for real training or maintenance.
**Anti-goal:** a beautiful panel that teaches something false. A doubtful detail is marked as doubtful or left out, never invented.

## Approaches

| | For | Against |
|---|---|---|
| **A. One panel, two windows** (recommended): the same data and logic feed the 3D overhead of the simulator and a flat study page with a printable sheet | He gets what he asked for in the cockpit, and students get something readable. One source of truth: a correction reaches all three | More work than either alone |
| B. Only in the 3D cockpit | Exactly the literal request | About 200 small labels cannot be read on a phone, or printed; poor for memorising |
| C. Only a flat interactive page | Cheapest and most readable | The simulator's cockpit stays decorative, which is what he asked to change |

Approving the plan approves A.

## Findings: the panel

Source marks: **S** = read in a source opened on 2026-12-25; **M** = from memory of the 737-800/-8 panel, to be checked in Task 1.
Except where it says MAX, the sources describe the 737-800; the FAA difference table does not list those items as changed.

### Forward overhead

| Module | Controls (positions) | Lights and gauges | |
|---|---|---|---|
| Flight controls | FLT CONTROL A, B (STBY RUD / OFF / ON, guarded); SPOILER A, B (OFF / ON, guarded); YAW DAMPER (OFF / ON); ALTERNATE FLAPS master (OFF / ARM, guarded) and position (UP / OFF / DOWN, sprung) | LOW PRESSURE ×2, STANDBY HYD LOW QUANTITY, LOW PRESSURE, STBY RUD ON, YAW DAMPER, FEEL DIFF PRESS, SPEED TRIM FAIL, MACH TRIM FAIL, AUTO SLAT FAIL; **MAX: SPOILERS** | S |
| Navigation and displays | VHF NAV, IRS, FMC transfer; displays SOURCE, CONTROL PANEL | — | S names, M positions |
| Fuel | six pumps: CTR L, R; tank 1 AFT, FWD; tank 2 FWD, AFT (OFF / ON); CROSSFEED | LOW PRESSURE ×6, ENG VALVE CLOSED ×2, SPAR VALVE CLOSED ×2, FILTER BYPASS ×2 (**MAX: stay lit until shutdown if both lit**), crossfeed VALVE OPEN; fuel temperature | S |
| Meters, battery, galley | DC and AC selectors; BAT (OFF / ON, guarded); CAB/UTIL; IFE/PASS SEAT; MAINT button | BAT DISCHARGE, TR UNIT, ELEC; display | S |
| Generator drive, standby power | DISCONNECT 1, 2 (guarded, sprung); STANDBY PWR (BAT / OFF / AUTO, guarded) | DRIVE ×2, STANDBY PWR OFF | S |
| Generators | GRD PWR; GEN 1, 2; APU GEN ×2 (sprung to centre); BUS TRANSFER (AUTO guarded / OFF) | GRD POWER AVAILABLE, TRANSFER BUS OFF ×2, SOURCE OFF ×2, GEN OFF BUS ×2, APU GEN OFF BUS | S |
| APU | OFF / ON / START (sprung to ON) | LOW OIL PRESSURE, FAULT, OVERSPEED; **MAX: DOOR replaces MAINT, and the EGT gauge is gone** | S |
| Equipment cooling | SUPPLY, EXHAUST (NORM / ALTN) | OFF ×2; **MAX: EQUIP SMOKE** | S |
| Cabin | EMER EXIT LIGHTS (OFF / ARMED / ON, guarded); signs (OFF / AUTO / ON); ATTEND, GRD CALL; wipers; panel light knobs | NOT ARMED, CALL | S names, M positions |
| Window and probe heat | four window switches (OFF / ON); test (OVHT / PWR TEST); PROBE HEAT A, B | OVERHEAT ×4, ON ×4; eight probe lights | S, probe light names M |
| Anti-ice | WING; ENG 1, 2 (OFF / ON) | **MAX, amber: L, R VALVE; COWL VALVE ×2; ENG ANTI-ICE ×2** | S |
| Hydraulic pumps | ENG 1, ELEC 2, ELEC 1, ENG 2 (OFF / ON) | LOW PRESSURE ×4, OVERHEAT ×2 | S |
| Doors | — | one light per door | S that they exist, M names |
| Voice recorder | TEST, ERASE | — | S |
| Cabin altitude | ALT HORN CUTOUT | cabin altitude and differential pressure, cabin climb | S |
| Air temperature | selector of the gauge; TRIM AIR; three cabin temperature selectors (AUTO / MANUAL / OFF) | gauge; ZONE TEMP ×3 | S |
| Bleed and packs | RECIRC FAN ×2; PACK ×2 (OFF / AUTO / HIGH); ISOLATION VALVE (CLOSE / AUTO / OPEN); BLEED 1, 2, APU (OFF / ON); WING-BODY OVHT TEST; TRIP RESET | duct pressure; DUAL BLEED, PACK ×2, WING-BODY OVERHEAT ×2; **MAX: BLEED ×2 instead of BLEED TRIP OFF; no RAM DOOR FULL OPEN** | S |
| Pressurisation | mode (AUTO / ALTN / MAN); outflow valve (CLOSE / OPEN, sprung); FLT ALT (−1,000 to 42,000, steps of 500); LAND ALT (−1,000 to 14,000, steps of 50) | AUTO FAIL, OFF SCHED DESCENT, ALTN, MANUAL; valve position | S |
| Engine start and exterior lights | ENGINE START 1, 2 (GRD / OFF or AUTO / CONT / FLT); ignition (IGN L / BOTH / IGN R); landing, turnoff, taxi, LOGO, POSITION, ANTI COLLISION, WING, WHEEL WELL | — | S, see doubts 1 and 2 |

### Aft overhead

| Module | Controls | Lights and gauges | |
|---|---|---|---|
| Inertial reference | two mode selectors (OFF / ALIGN / NAV / ATT); display selector, keyboard | ALIGN, FAULT, ON DC, DC FAIL ×2; GPS, ILS, GLS | S |
| Leading edge devices | TEST | transit / extended / full extended, per device | S that it exists, M detail |
| Engines | EEC 1, 2 (ON / ALTN, guarded) | REVERSER, ENGINE CONTROL ×2; on the MAX, REVERSER COMMAND and REVERSER AIR/GRD, whose place is not confirmed | S |
| Oxygen | PASS OXYGEN (NORMAL / ON, guarded) | PASS OXY ON; crew pressure | S |
| Landing gear | — | three green lights | S |
| Flight recorder, warnings | recorder (NORMAL guarded / TEST); MACH AIRSPEED WARNING TEST ×2; STALL WARNING TEST ×2 | OFF | S |
| Others | ELT (ARM guarded / ON); dome light; service interphone; elevator jam landing assist | ELT; **MAX: MAINT replaces PSEU; ASSIST ON** | S, interphone M |

### Rules that decide the lights (examples; the tests fix them all)

- Isolation valve in AUTO: closed with both engine bleeds ON and both packs AUTO or HIGH; opens if any of them goes OFF.
- TR UNIT: on the ground any rectifier; in flight, number 1, or 2 and 3 together. ELEC only on the ground.
- AUTO FAIL with ALTN = one controller failed; alone = both.
- PACK in AUTO: normal flow with two packs, high flow with one.
- A pump switched off lights its own LOW PRESSURE (the centre tank ones are an exception to check in Task 1).
- MAX: both BLEED lights if both bleeds are off after takeoff; the same with the PACK lights. EQUIP SMOKE for smoke in equipment cooling.
- FLT CONTROL in STBY RUD starts the standby pump, and its LOW PRESSURE goes out once the standby rudder valve opens.

### What could not be confirmed

1. **Centre position of ENGINE START:** one source prints "OFF [AUTO]" for the MAX; both labels seem to exist by airline. Proposal: draw OFF and say so in its text.
2. **Landing lights of the MAX:** b737.org.uk says that it has fewer switches, because the lights are LED. We draw two (L, R); the exact arrangement
   is not confirmed and the card says so.
3. **Exact place and size of each module:** no source with dimensions was readable. The forward order was compared with photographs of the 737NG;
   the aft panel and everything particular to the MAX still need a photograph of a 737-8, or a type pilot, before the study sheet is promoted.
4. **Complete list by the regulator:** the FAA's minimum equipment list for the MAX is public, but only its first chapters (up to
   communications) could be read. It would be the best cross-check.
5. **Positions marked M** above, and the airline options (ELT type, GLS, signs).
6. Whether EQUIP SMOKE also lights MASTER CAUTION: the source is ambiguous.

**Second round, 2026-12-25.** AviationHunt has one page for each panel of the MAX ([list](https://www.aviationhunt.com/b737-max-cockpit-panels/)). Of the 65 items
marked M, 64 now have a source and are marked S in `panel.js`. The one left is AUX PITOT, because one source writes "AUX PROBE". Corrected: slats stay in EXT up to flaps 25, and
FULL EXT comes only at 30 and 40; the Krueger flaps have TRANSIT and FULL EXT, no EXT; the ELT switch has a sprung RESET; DSPL SEL has a sprung TEST;
the MAX has one landing light switch per side. Points 1, 3 and 4 above are still open: exact place and size of each module need a photograph of a 737-8 or a type pilot.
The sources of each module are in `help.js` and are linked from its card.

A copy of the manufacturer's manual turned up on a file-sharing site. It was **not** opened: it is not an authorised copy, and our drawings
and texts must be our own.

### Sources
FAA, [737 Flight Standardization Board report](https://www.faa.gov/sites/faa.gov/files/2022-08/737_FSB_Report.pdf) (difference table 737-800 → 737-8; the most reliable one) ·
FAA, [minimum equipment list, 737 MAX](https://www.boeing.com/content/dam/boeing/boeingdotcom/commercial/mmel/737_MAX_FAA_MMEL_R7a_20261112.pdf) (partly read) ·
AviationHunt: [NG and MAX](https://www.aviationhunt.com/boeing-737ng-vs-737max/), [panels](https://aviationhunt.com/?p=6918), [flight controls](https://aviationhunt.com/?p=7339), [hydraulics](https://aviationhunt.com/?p=7406), [pressurisation](https://aviationhunt.com/?p=6904), [electrical](https://aviationhunt.com/?p=7730), [inertial](https://aviationhunt.com/?p=7538), [MAX engine start](https://www.aviationhunt.com/?p=7863) ·
[MAX differences handout](https://www.slideshare.net/slideshow/737maxdifferences-from-nghandoutrev01/267043949) · study cards, unofficial: [MAX](https://www.brainscape.com/flashcards/737-max-differences-9542939/packs/12688329), [panels](https://www.brainscape.com/flashcards/8954956/packs/15467177), [forward overhead](https://www.brainscape.com/flashcards/boeing-737-800-forward-overhead-panel-8553739/packs/11522479), [air](https://www.brainscape.com/flashcards/air-systems-10253596/packs/18321238), [electrical](https://brainscape.com/flashcards/electrical-11438143/packs/20116505), [fuel](https://www.brainscape.com/flashcards/737-fuel-panel-7777151/packs/12426151) ·
[X-Plane 737 manual](https://x-plane.com/manuals/737_Pilot_Operating_Manual.pdf) · [b737.org.uk, ice and rain](http://www.b737.org.uk/iceandrain.htm).

## Design

### Shape of the panel (compared with photographs of the 737NG)

```
AFT       inertial reference      | leading edge devices, gear lights | engines (EEC, reverser lights)
          elevator jam assist     | ELT, dome, interphone, MAINT      | oxygen; recorder, warning tests
FORWARD   flight controls  | meters, battery | panel light knobs | window heat     | air temperature
          navigation,      | standby power   | equipment cooling | probe heat      | bleed and packs
          displays         | generators      | emergency lights  | anti-ice        | pressurisation
          fuel             | APU, L wiper    | signs, calls      | hydraulics      |
                           |                 | R wiper           | doors, recorder, cabin altitude
FRONT EDGE  landing, turnoff, taxi lights | APU switch | ENGINE START, ignition | logo, position, anti-collision, wing, wheel well
```

The order of the forward panel, the pale plates of the main systems and the colours of the guards come from four photographs of the 737NG on
Wikimedia Commons (`OVHD_B737NG.jpg`, `Overhead_Panel_(4870342476).jpg`, `Overhead_Panel_(4870339136).jpg`,
`B&W_Overhead_Panel_737NG_(4581155997).jpg`), looked at to compare, not copied. No photograph of a MAX overhead was seen: its changes come from
the FAA table and from [b737.org.uk, MAX flight deck](http://www.b737.org.uk/737maxdiffs.htm), which puts the elevator jam assist at the lower
left of the aft panel and counts three new reverser lights per engine.

### In the simulator: "Superior"
- A new view beside Cabin, Runway and Controls. The head turns up; dragging still looks around; pinch or wheel brings it closer.
- As built, the head moves in front of the panel instead of only turning, because from the seat the far modules are seen at too low an angle to
  read, and the flight waits all the time the view is open. A slow press on an ordinary switch also counts as a tap.
- **A tap moves a control, a drag looks.** Tapping the upper or lower half of a switch moves it that way; a knob turns left or right by
  halves. A guard opens with the first tap; the second moves the switch. Sprung switches return when released.
- On touch screens the first tap on a module brings it close; then its controls are large enough for a finger.
- Under the panel, one line with the name and what it does. "Explain" opens the full card.
- **In flight:** the panel starts set for takeoff. The lights answer, but the switches **do not change how the aircraft flies** and do not count
  for the grade; the page says so in the panel. In lessons the view is for looking. The flight pauses while a card is open.

### Sound
Asked for by the owner on 2026-12-25 ("recuerda los sonidos"); this list is our reading of it. All synthesised here, no recordings.

| Sound | When |
|---|---|
| Click of a switch, detent of a knob, guard opening and closing, push button | each move; a different one per kind of control |
| Intermittent cabin altitude horn | demonstration in the card of ALT HORN CUTOUT, which silences it; no failures are simulated |
| Overspeed clacker | while MACH AIRSPEED WARNING TEST is held |
| Stick shaker | while STALL WARNING TEST is held |
| Call chime | ATTEND |

They follow the sound switch the simulator already has, and the study page has its own. In flight they mix under the callouts. Each warning also
shows its name in text. The real tone of each warning is to be described from sources in Task 1; whatever stays unconfirmed is marked.

### Study page: `/labs/737-overhead/` and `/en/labs/737-overhead/`
- The whole panel flat, with zoom; the same controls, moved in the same way, also with the keyboard. No 3D is loaded here.
- Three modes: **Explore** (move and read), **Learn** (guided tour by system, then the flow to set the panel for takeoff from cold and dark) and
  **Quiz** ("where is…?", "what does this light mean?", with the names hidden).
- **Print:** forward, aft or both; A4, A3 or A4 pages to join as a poster; colour or black and white to save ink; with names, or numbered with
  a key on another page to test oneself. It uses the browser's print window, which also saves a PDF.
- A link from the simulator and to it, and a card on the home page.

### Shared pieces
One description of the panel (place, label, positions, light colours), one set of rules, one set of texts. The 3D cockpit, the flat page and
the printed sheet are drawn from them, so they cannot disagree.

### Weight
The simulator loads the overhead when the view is first opened: at most 30 kB gzip and one 2048 px texture (1024 on phones). As built
on 2026-12-25: 34 kB gzip in one language (9 kB are the explanations), and two 1024 px sheets more for lights and gauges, plus one for close-ups. Until then the
decorative panel stays. The study page does not import `three` and stays under 90 kB gzip.

### Legal
Own drawings and wording. Function labels printed on the real panel (FUEL, PACK, BLEED…) are used because they are what the student must
recognise. On the page and on every printed sheet: not for real training or operation, not affiliated with Boeing.

## Points for the owner
- **SPEED TRIM FAIL: decided by the owner on 2026-12-25 ("Menciónala").** On the MAX this light also covers MCAS: its card says so in one
  neutral, factual sentence. This is the only exception to the takeoff plan's rule of not mentioning MCAS, which still is not simulated.
- **Check by a pilot or instructor of the type** before the sheet is promoted as study material.
