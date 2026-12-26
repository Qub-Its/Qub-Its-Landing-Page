# Navigation chart course (VFR), /labs/chart-trainer/

Date: 2026-12-25
Status: Edwin liked stage 1 ("me gusta"); stages 1 and 2 are on main since 2026-12-26 (PR 18). He approved stage 3 that day ("si hazlo"): BUILT on its branch, not merged; publishing it has not been asked.

## Goal

A basic course on reading and using visual charts, played on a real chart raised in 3D: learn to read it, draw a route,
fly it by looking out of the window. Eight lessons, four graded flights, points in the pilot logbook, es/en.
Not in this version: instrument charts, Costa Rica (its 1:500,000 chart has no reuse terms; ask the DGAC), other areas.

## Data (all FAA, public domain; checked with a throwaway spike)

- Chart: `https://aeronav.faa.gov/visual/12-24-2026/tac-files/San_Diego_TAC.zip` (28 MB; 56-day editions). GeoTIFF with
  a palette, 300 dpi, about 21 m per pixel, Lambert conformal conic NAD83, parallels 33° and 45°, origin 33° N 117°10' W.
  Resampled to the frame of `shared/world/airports.js` `offset()`, centred on KSAN, 41 km to each side (`FAR_M`), it lies
  exactly on `terrain/ksan.png`. WebP: 4096 px 1.4 MB (q60), 2048 px 600 KB, 1024 px 200 KB. The south edge falls outside the chart.
- Airspace: CIFP lines `/^SUSAUC/` (class at column 17, boundary at 31, limits at 82-92; R and L arcs, C circles):
  33 volumes for KSAN, KMYF, KSEE, KRNM, KNRS, KNZY, KSDM and KCRQ, 10 KB as JSON. KNKX has no line of its own there.
- Terrain has sea and height only. Lakes and motorways, the best checkpoints, have to be traced from the chart (stage 3).
- Show the chart unaltered, highlights on top; keep the credit, the edition and "not for navigation".

## Approaches

1. Chosen: own page with the chart as the board, and flights with heading and altitude held by the pilot's choices
   (kinematic aeroplane, time ×1 to ×8). Navigation is what is practised, also on a phone.
2. Missions inside the C172 simulator: hand flying hides the navigation, and 8 minutes per leg is long. Possible later.
3. Flat chart with questions: cheapest, but not what was asked.

## Structure

- `labs/chart-trainer/` → `src/labs/chart/` (Svelte 5). `lib/` pure: `geo.js`, `airspace.js` (which volumes contain a
  point), `plotter.js`, `navlog.js`, `flight.js`, `score.js`; `content/` lessons with `check` and `demo`, glossary, symbols;
  `view3d/` the only importer of `three`, lazy; flat pan-and-zoom chart as the fallback and for close reading.
- `scripts/import-chart.mjs`: chart pieces and airspace. Load 1024 px first, sharp pieces only where the view is close.
- Reuse: `shared/three/c172.js`, `shared/world/terrain.js`, `shared/three/{outdoor,site}.js`, `e6b/lib/wind.js`, `shared/pilot/`.
- Grade: PA.VI.A of the FAA ACS (3 NM of the route, 5 min of the ETA, ±200 ft, ±15°), one letter less for each fault.
- Points: 8 lessons × 30 + 4 flights × 100 = 640; three badges. Steps for a new trainer: AGENTS.md, "Points" and "Aviation Lab Index".

## Stages

1. Page, 3D chart, lessons 1-4 (chart and scale, terrain and obstacles, airports, airspace), points. Edwin tries it.
2. Lessons 5-8 (course and distance, wind and navlog, pilotage and dead reckoning, lost and diversion).
3. Four flights, as built: `first` (KRNM to KSEE, wind as forecast), `gust` (KSEE to KRNM by Lake Jennings below class B, stronger wind than forecast), `where` (the aeroplane is not drawn; two position fixes), `plans` (KSDM to KRNM, diversion to KSEE). Limits: 1.5 NM, 200 ft, 2 min, 2 NM for a fix. Three badges: `chartwork`, `fix`, `navigator`.

Checks: `check-chart.mjs` (projection against known airports, airspace, navlog, score), `check-chart-content.mjs`
(lessons solved by their demo, texts in both languages), then the build and every other `check-*.mjs`.

Open: compare the lessons with the current PHAK chapter 16 (the download failed; a 2007 copy was read); review by an instructor.
