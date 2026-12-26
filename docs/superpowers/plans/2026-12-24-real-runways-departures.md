# Real runways and published departures — design and plan

Date: 2026-12-24
Status: **approved by the owner on 2026-12-24, starting with the runways. Stage 1 (KSFO 28R, KJFK 31L, KSAN 27 for the A320 landing) is built on
`claude/project-thread-4ua53x` and published on 2026-12-25 with the tower radio, at the owner's request. Stage 2 (the three FAA departures) is built on
`claude/project-thread-hl5zsz`, in the finished 737 MAX page, and published on 2026-12-25. Stages 3 and 4 are not started.**

Differences from the proposal below: relief is already in stage 1, from USGS elevation data; the data lives in `shared/world/airports.data.js` and
`shared/world/terrain/*.png`; the surroundings are drawn by `shared/three/site.js`. How it works is in `AGENTS.md`, "Real airports".
Stage 2: the values marked (V) were confirmed with the CIFP file and the charts of cycle 2613; JETTI is a fly-over fix, so its turn starts after it and needs no cap.
The data is in `shared/world/departures.data.js`, not in one module per airport; `guide` is the output of `route.update()`. How it works: `AGENTS.md`, "Published Departures".
Known limits: the radio altitude ignores the hills, buildings are approximate, and KSAN shows an RNAV path because its localizer has no glide slope.
Owner's request: let the visitor choose well-known runways, and fly the manoeuvre that public charts publish for
leaving a runway. Reader's version (Spanish): https://claude.ai/artifact/EYfC1dv7drpgVAnE8fCauF
Sibling plan: `docs/superpowers/plans/2026-12-24-takeoff-simulators.md` (737 MAX and Cessna take-off, another branch).

## Goals and non-goals

- Choose airport and runway for the A320 landing; choose airport, runway and departure for the take-off simulators.
- Fly a departure with a route map, the next instruction and a grade.
- Non-goals: every airport in the world; automatic updates each cycle; en-route flight; radio; navigation use;
  photographic scenery; copies of chart images.

## Approaches

| | Trade-off |
|---|---|
| **A. Small curated catalogue, our own map (proposed)** | Every number is checked against its source; light on phones; few airports at first |
| B. Load any airport from global data | Many airports, but no free worldwide source of departures was found, and the open runway data has stale entries (below) |
| C. Real runways only, no departures | Cheapest, but leaves out half of the request. It is stage 1 of A |

## Sources and rights (checked 2026-12-24; our reading, not legal advice)

| Source | Use | Terms found |
|---|---|---|
| FAA CIFP (ARINC 424 text) and d-TPP charts, 28-day cycles | Runways, fixes, legs | FAA FAQ: digital products are public domain, no release or credit needed |
| FAA form 8260-15B per procedure | Cross-check of fixes and legs | same |
| OurAirports CSV | Starting point for runways elsewhere | Public domain, no guarantee of accuracy |
| AIP Costa Rica (COCESNA / DGAC) | MROC, MRPV runway data and departure text | **No reuse terms found, neither permission nor prohibition.** Owner's decision (2026-12-25): use the airport data with a disclaimer. Restate facts only; never copy the charts. Contact in the AIP: aiscr@dgac.go.cr |
| USGS 3DEP | Terrain, United States | Public domain, credit requested |
| Copernicus DEM GLO-30 | Terrain, Costa Rica | Free licence, notice required (licence art. 6) |
| Navigraph / Jeppesen | **Not used** | Simulation software only; chart-like renderings forbidden |
| EOxCloudless imagery | **Not used** | Commercial use needs a paid licence |

Traps found while researching:

- OurAirports lists Tobías Bolaños (MRPV) as 10/28; the AIP says 09/27, 1566 × 23 m. It lists a San José 25
  threshold elevation that is that of the displaced threshold. Every runway is checked against the official source.
- The 8260 forms mix true and magnetic courses (SFO 01L "027.80" is true, JFK 31L "313.76" is magnetic).
  **Courses are never copied: they are computed from coordinates** and compared with the chart.
- PDF text extraction drops and mixes numbers. Values below marked (V) still need a person or script to compare them
  with the CIFP file. `aeronav.faa.gov` (the CIFP download) was blocked from the environment this was written in.

## First catalogue

| Airport | Runway | Departure | Rule | Aircraft | Source |
|---|---|---|---|---|---|
| San Francisco KSFO | 28R | TRUKN TWO | heading 284° to 520 ft, at or below 210 kt; right turn direct TRUKN; top FL190 | jet | [chart 2612](https://aeronav.faa.gov/d-tpp/2612/00375TRUKN.PDF), [form](https://www.faa.gov/aero_docs/acifp/NDBR/2015030324839902002-SFO-NDBR/SID_CA_SFO_TRUKN%20(RNAV)_TWO.pdf) |
| New York KJFK | 31L | SKORR SIX, YNKEE transition | heading 314° to 520 ft; left turn direct SKORR, at or above 2500 ft and at or below 210 kt; CESID at or above 2500 ft (V), at or below 250 kt (V); YNKEE; top 5000 ft | jet | [chart 2613](https://www.faa.gov/aero_docs/dtpp/2613/00610SKORR.PDF), [form](https://www.faa.gov/aero_docs/acifp/NDBR/2BF4B0C244AA4B6B8275D27D6F838E37-JFK-NDBR/NY_KJFK_SID_SKORR_SIX_RNAV.pdf) |
| San Diego KSAN | 27 | ZZOOO FOUR, CENZA transition | direct JETTI; left turn direct ZZOOO, 6000 ft to FL230, at or below 230 kt; CENZA | jet | [chart 2612](https://aeronav.faa.gov/d-tpp/2612/00373ZZOOO.PDF), [form](https://www.faa.gov/aero_docs/acifp/NDBR/393CC99B444D4FB39FE6A683E1F63774-SAN-NDBR/CA_KSAN_SID_ZZOOO_FOUR_RNAV.pdf) |
| San José MROC | 07 | Published noise-abatement departure | runway heading at best climb to 4 DME and 5500 ft, then right turn towards VOR TIO, not beyond radial 113 | jet | [AIP copy, amendment 62/26](https://aerocartas.com/costa-rica/aeropuertos/mroc/aip/), [AIP 2022](https://sub.dgac.go.cr/wp-content/uploads/2022/05/PARTE-3-AD-AIRAC-28-19MAY22.pdf) |
| Tobías Bolaños MRPV (rights pending) | 09 | Visual departure north | left turn passing 4000 ft or abeam Hospital México, towards SANAT, maintain 4500 ft | Cessna | [AIP 2021](https://sub.dgac.go.cr/wp-content/uploads/2022/03/AIP-MRPV-06DEC21.pdf); compare with the current AIP |

Coordinates read from the FAA forms (degrees, minutes, seconds):
TRUKN 37 43 03.21 N 122 12 52.52 W · SKORR 40 35 47.01 N 73 53 21.84 W · CESID 40 32 24.84 N 73 51 25.04 W ·
YNKEE 40 29 00.90 N 73 50 57.18 W · JETTI 32 45 49.50 N 117 18 52.38 W · ZZOOO 32 37 53.24 N 117 14 44.98 W ·
CENZA 32 35 12.14 N 117 06 07.85 W. Computed leg lengths match the forms within 0.02 NM.

A throwaway point-mass flight of the three jet departures (25° of bank, simple guidance) met the altitude limits and
took 3 to 5 minutes, 23 to 37 km flown and never more than about 17 km from the runway. It is an estimate, not the real
flight model. Over that range a flat projection errs by less than 3 m, so no curved earth is needed.

Later candidates: Aspen KASE 33 LINDZ ONE (needs real mountains), Washington KDCA 01 NATIONAL EIGHT.

## What the code does today

- `src/labs/shared/world/runway.js` already describes a runway as data and draws its markings and lights from it.
- The A320 fixes its runway: `ldg/lib/sim.js` (`RUNWAY = SQ07.runway`), `laws.js`, and the imports of `RUNWAY` in
  `pilot.js`, `scenarios.js`, `replay.svelte.js`, `session.svelte.js`, `tape.js`, `App.svelte`, `ProfileView.svelte`.
  The take-off plan extracts `createJet({ aircraft, runway })`.
- The C172 fixes SQ01 in `c172/lib/world.js`, and `outside.js` and the instructor assume a runway along +x.
- The ground is flat, at runway height, and `shared/three/scenery.js` puts hills in a ring 15 and 21 km around the
  runway. **A departure would fly through that ring**, so departures need scenery per airport.
- `s.radioAlt`, ground contact and PAPI assume zero slope. MROC climbs about 1 % (896 m to 923 m over 3011 m).

## Contracts

`shared/world/runway.js`, `Runway` gains optional fields; without them everything behaves as today:

```js
/** lat, lon: landing threshold. hdg: TRUE, with decimals. magVar: + east (magnetic = hdg − magVar).
 *  displacedM: from the physical start of the runway to the threshold (take-off starts at along = −displacedM).
 *  lengthM: from the landing threshold to the far end. endElevFt: for display until slope is modelled.
 *  papiDeg: only where it differs from gpDeg. */
```

Displays show magnetic headings. The fictional runways keep variation 0.

`shared/world/airports/<icao>.js`, one lazy module per airport, plus a small eager `index.js` for the menu:

```js
export default {
  id: 'KSAN', name: { es, en }, city: { es, en }, source: { name, url, cycle, checked: 'YYYY-MM-DD' },
  runways: [/* Runway */],
  fixes: { JETTI: [lat, lon] },
  departures: [{ id: 'ZZOOO4', name: 'ZZOOO FOUR', runway: '27', aircraft: ['jet'], topFt: 23000,
    legs: [
      { type: 'heading', hdg, untilFt, maxKt },                      // initial climb; until height or distance
      { type: 'direct', fix: 'JETTI' },
      { type: 'direct', fix: 'ZZOOO', turn: 'L', minFt: 6000, maxFt: 23000, maxKt: 230 },
      { type: 'track', fix: 'CENZA' } ] }],
  scenery: { water: [/* simplified polygons, metres */], relief: 'ksan-relief.bin' | null },
};
```

`shared/flight/route.js` (pure):

```js
createRoute(airport, runwayId, departureId) // legs in metres, x east / y north from the threshold; true courses
route.update(s, out) // out: { leg, targetTrack, targetBank, targetFt, minFt, maxFt, maxKt, crossTrackNm, toGoNm, next }
```

Turns start early by `radius · tan(turn/2)` for 25° of bank; for turns above 90° (JETTI) that distance is capped,
because uncapped it cut the corner by 3 NM in the trial. Input from the simulators: `x, y, alt, height, hdg, track, ias,
gs`. The simulators' flight director and instructor read `targetTrack / targetFt / maxKt`.

Boundary with the take-off plan: that plan owns aircraft, cockpits, ground roll, rotation and the straight climb, with
a fictional runway and an `endFt` parameter. Published departures turn at 400 to 520 ft, so a departure **replaces** the
straight climb from lift-off; it does not follow it.

## Screens

- Briefing: airport → runway → departure (or "straight climb"), with the map and the rule in one sentence.
- Departure map (SVG, no 3D needed): runway, route, fixes with altitude and speed limits, the aircraft and its trace.
  Drawn by us from data. Label: "Simplified, cycle NNNN, not for navigation" and a link to the official source.
- In flight: next instruction ("At 520 ft, turn right to TRUKN"), distance, limits. The map docks on wide screens and
  opens on demand on phones.
- Debrief: distance off the route (goal within 1 NM), altitude limits, speed limits, bank, first-turn height; grade A–D
  through `shared/maneuvers/run.js`.

## Stages

Each stage ends with the build, every `scripts/check-*.mjs`, a browser check at desktop and phone sizes, and a preview
for the owner. No merge to `main` without the owner's request.

1. **Real runways for the A320 landing.** Independent of the take-off simulator.
   - [ ] `scripts/import-airports.mjs` (run by hand, not in the build): reads a local CIFP file and writes the FAA airport
     modules. Needs access to `aeronav.faa.gov`.
   - [ ] Optional `Runway` fields, `airports/index.js`, KSFO, KJFK, KSAN; fictional SQ07 stays the default.
   - [ ] The runway becomes a parameter in the A320 (reuse `createJet` if it is already merged). With SQ07 all existing
     checks must give the same results.
   - [ ] Runway menu in the briefing; best grades stored per runway; water and per-airport scenery without relief.
   - [ ] `scripts/check-airports.mjs`: length and course computed from coordinates against published values (30 m, 1°),
     displaced thresholds, fields present in ES and EN, source and cycle present, the reference pilot lands on each.
2. **Departures.** Needs the take-off simulator.
   - [x] `route.js` with tests first: leg changes, turn direction, early turns, limits, true and magnetic courses.
   - [x] The three FAA departures; map; next instruction; debrief; texts in ES and EN.
   - [x] `scripts/check-departures.mjs`: the instructor flies every departure within its limits and within 1 NM.
3. **Costa Rica and relief.** MROC and MRPV after the owner decides on rights.
   Status 2026-12-25: MROC 07 (A320 landing) and MRPV 10 (C172 free flight) built with full relief and a notice. Pavas is runway 10/28 in amendment 62/26, no longer 09/27. Not done: runway slope (the text says the real one climbs), the MROC departure (the station of the "4 DME" is not verified) and the MRPV visual departure.
   - [ ] Relief for the Central Valley and the US airports as a small height grid per airport, loaded only with it.
   - [ ] Runway slope in ground contact, height and PAPI (needed by MROC).
   - [ ] C172 with any runway direction, and the MRPV visual departure.
4. **More airports**, Aspen first, chosen by the owner.

Budget: no new library; an airport module at most 10 kB compressed, its relief at most 150 kB, neither loaded until
chosen. The map draws without `three`.

## Risks

- **Data ages** every 28 days. Show the cycle; refresh by hand with the import script; never claim it is current.
- **Used for real flying.** "Not for navigation" on the map and in the briefing.
- **3D cost on phones** grows with relief. Stage 3 is measured before publishing; relief can be turned off.
- **Names.** Airports and procedures are named as a reference; no logos and no affiliation implied.

## To confirm

- Reuse of the Costa Rican AIP.
- Position of VOR TIO and which station gives the 4 DME.
- All values marked (V).
- Glide path angle, PAPI and ILS of each landing runway, from the CIFP file.
- Current AIP text for MRPV.
