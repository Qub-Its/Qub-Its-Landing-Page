# Aviation weather course: design and build plan

Date: 2026-12-25
Status: **approved and built on 2026-12-25, on a branch; not published.** Edwin chose the scope (private and commercial level, eight modules) and then to build all of it in a row, without stopping at a sample. The same day Edwin asked for illustrations as polished as possible, looked at by a reviewer agent. Two changes from the plan below: the pictures are canvas scenes, not SVG, and there was no sample stop.

Pending: a pilot or instructor should read modules 4, 6 and 7, and it has not been tried on a real phone.

## Intent

A weather course that follows what Costa Rican and US schools teach, and adds what a page can do better than a book: see the weather that a report describes, and practise the decision to go or not.

- Goals: cover the weather knowledge of the private and commercial licences in RAC-LPTA; read METAR, TAF, charts and SIGMET; decide with a grade.
- Non-goals: airline level (jet streams, high altitude), live weather, weather inside the simulators, preparing a named exam.
- Anti-goals: text or drawings taken from Jeppesen; a page that can be mistaken for a real briefing.

## Approaches

| Way | For | Against |
|---|---|---|
| **Own page `/labs/weather-course/` (proposed)** | any aircraft, light, own points | a new page |
| Lesson 12 of the G1000 course | reuses a course | only what that display shows |
| Weather in the simulators | most spectacular | teaches flying it, not foreseeing it |

## Lessons

Each lesson: a short text beside an interactive scene, one or two tasks in the scene or a question, and why it matters. About five minutes.
Id = `<module>.<name>`. Licence column: P private, C commercial (RAC-LPTA 2.3.1.2 j; 2.4.1.2 m, n, o).

| Module | Lessons | Scene | Level |
|---|---|---|---|
| 1 Pressure and altimetry | the atmosphere; QNH and the altimeter; density altitude | altimeter with setting knob over a terrain profile | P |
| 2 Clouds and stability | humidity and dew point; stable or unstable air; cloud types and rain | parcel of air dragged upwards | P |
| 3 Wind and fronts | pressure and wind; breezes and mountains; air masses and fronts | cross-section with a front that moves | P |
| 4 Hazards | thunderstorms; wind shear and turbulence; icing; fog and low cloud | the same cross-section, with an aeroplane | P, C |
| 5 Reports and forecasts | METAR I (wind, visibility); METAR II (weather, cloud, pressure); TAF | report whose groups light up in a drawn airfield | P, C |
| 6 Go or no-go | minimums, legal and personal; alternate and fuel; plan B in flight | briefing folder | P |
| 7 Weather in Costa Rica | the two seasons; San José and Pavas; Liberia, Limón and the mountains | map with a clock and a month | C |
| 8 Charts and warnings | surface charts; radar and satellite; SIGMET and AIRMET | route drawn on a map with layers | C |

25 lessons.

### Practice (endless, seeded, no points)

METAR to words; scene to METAR group; TAF at a given hour; altimeter setting; wind components on a runway.

### Graded flights (8)

Four with module 6, two with module 7, two with module 8. The visitor reads a folder (METAR, TAF, map, aircraft, fuel), answers: go, wait or cancel; which fact decides; alternate or best hour. Grade A to D as in the other trainers, with a debrief of every clue missed. A cautious wrong answer costs less than an unsafe one. The rules that judge each case are code over the data of the case, not a typed answer.

## Facts and sources

- Theory: FAA-H-8083-28B (2 April 2026), listed "No Rights Reserved" by the Open Textbook Library. Reword; draw our own figures; cite chapter.
- Local climate: IMN airport climatologies, METAR 2005 to 2023 (MRLB 2005 to 2024). Cite; use figures, not their charts. No reuse statement was found.
  - MROC: ceilings under 1500 ft peak in October and at 16:00 to 18:00, almost none 08:00 to 11:00; almost no thunderstorms January to March; gusts mostly December to April; fog mainly May to November.
  - MRPV: thunderstorms mostly 13:00 to 16:00; mist absent 09:00 to 13:00; gusts of 30 to 39 kt only November to April.
  - MRLB: windiest January to March; low ceilings mostly early in the morning, May to November.
  - MRLM: low ceilings most frequent in July and at about 07:00; thunderstorms April to November.
- Rules: RAC 02.155 (VFR: 8 km from 10,000 ft up, 5 km below; ceiling 1000 ft and 4800 m on the ground in controlled surface areas), 02.151 (30 min of fuel by day, 45 at night), RAC-03.445 and 03.450 (TAF 6 to 30 h), 03.495 (SIGMET up to 4 h, 6 h for ash and cyclones).
- To read in the original before writing the lesson: the cloud-distance column of RAC 02 table 4 (garbled in the extract), CAVOK, gust and TEMPO/BECMG criteria (ICAO Annex 3), RAC-LPTA in force.
- Read through text extracts, not the original layout: check every figure again when it goes into a lesson.
- Every report and folder is invented and labelled "Informe de ejercicio" / "Training report".

## Structure

- `labs/weather-course/index.html` → `src/labs/wx/`, Svelte 5. No `three`, no new dependencies. Page frame as in `src/labs/ovh/`: text on the left, scene on the right; stacked on a phone.
- `lib/` (pure): `metar.js` and `taf.js` (parse, write, explain), `air.js` (ISA, dew point, parcel), `wind.js` (components), `case.js` (judge of a folder), `practice.js` (seeded, `rng` as in E6B), `progress.js`.
- `content/`: one file per module, loaded when it is opened; `glossary.js`; `sources.js`; `climate.js`.
- `components/scenes/`: `Airfield` (METAR and TAF), `Altimeter`, `Section` (parcel, fronts, hazards), `CostaRica`, `RouteMap`. SVG, moved only while visible; still with reduced motion.
- Points: id `wx`; `lesson` 30 each, `grade` 100 each: 25 × 30 + 8 × 100 = 1550. "Show me" does not count. Key `qubits.wx.progress.v1`. Follow "Points, ranks and badges" and "Aviation Lab Index" in `AGENTS.md`: phase `plan`, group `desk`.
- English head from `seo.wx`; both languages in every text.

## Build order

1. **Sample:** page frame, module 5 with the airfield scene, METAR/TAF model and its practice. **Stop: Edwin tries it and gives his go-ahead.**
2. Modules 1 to 4 with their scenes.
3. Module 6: judge and four graded flights.
4. Modules 7 and 8, four more graded flights.
5. Points, index, English head, glossary, sources; whole check on computer and phone sizes.

A pilot or instructor should review modules 4, 6 and 7 before publishing. Publish only when Edwin asks.

## Checks

`check-wx.mjs`: METAR and TAF survive parse and write; explained groups match the scene; air and wind against known values; every graded flight has one best answer and its clues exist in the folder. `check-wx-content.mjs`: both languages, every task solved by its demonstration, every RAC-LPTA item covered by a lesson, every figure with a source, every report labelled as training. Then the build, every other check, and a look at 1280×800, 844×390 and 390×844.

## Review focus

1. A wrong rule of flight is worse than a missing one: legal minimums must show their source and "check the rule in force".
2. Local time and UTC: Costa Rica is UTC−6; reports are in UTC, climate in local time.
3. METAR wind is true, runway and tower wind are magnetic.
4. A ceiling is the lowest broken or overcast layer; FEW and SCT are not a ceiling.
