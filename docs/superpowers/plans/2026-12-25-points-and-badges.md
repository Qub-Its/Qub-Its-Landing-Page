# Points and badges without sign-up

Date: 2026-12-25
Status: approved by Edwin on 2026-12-25 (all three stages) and built on branch `claude/project-thread-2v2r8b`. Published on 2026-12-25.
Plan given to Edwin (Spanish): https://claude.ai/artifact/MGbBdd1RY4Nd6rjD8jcvLv

## Goal

One score, a pilot rank and badges shared by the seven trainers, kept in the visitor's browser. No account, no server.

## Storage

- `localStorage`, new key `qubits.pilot.v1`: `{ best: { '<trainer>.<item>': points }, badges: { id: date } }`, about 6 KB when complete.
- Not cookies (sent with every request) and not `sessionStorage` (lost with the tab).
- It is a ledger of the best points per item, merged with `max` from the progress keys that already exist
  (`qubits.{mcdu,pfd,e6b,g1000,c172,ldg,tko}.progress.v1`, `.lessons.v1`, `.maneuvers.v1`). So old progress counts, and
  repeating a level (which erases its progress in PFD, E6B and C172) takes no points away.
- Read on load, written when an exercise ends. Never inside the simulation loop. Always in try/catch, values validated.

## Points

| Item | Points |
| --- | --- |
| Short exercise or quiz (E6B, PFD, G1000, C172 level 0) | 10 |
| Flying lesson (C172 levels 1 to 4, A320, 737) | 30 |
| MCDU level | 40, +20 when solo |
| Overhead page: tour without help | 30 |
| Overhead page: best quiz round per part (all, forward, aft) | 9-10 right 100, 8 right 70, 6-7 right 40, 1-5 right 10 |
| Graded flight or manoeuvre | A 100, B 70, C 40, D 10 |

Maximum today: C172 1850, MCDU 1600, landing 1470, PFD 950, G1000 650, takeoff 740, 737 overhead 540, E6B 360; total 8160.
Changed while building: the start screen offers three landing situations, not ten, so each one counts at each of the four
runways (12 graded landings), and the three published departures count as graded flights. Airports also feed the passport. The four MCDU flights store 0 to 100: map to letters with the limits of `ldg/lib/scoring.js`.
Runs flown by the instructor do not count, and an MCDU level solved with "Show me" or "Skip" gives nothing.

Ranks from 0, 500, 1500, 3000, 4500 and 6000 points.

## Structure

- `src/labs/shared/pilot/`: `points.js` (pure: items, points, ranks, merge), `badges.js` (pure), `store.js`, `chip.js`
  (header chip and notice, vanilla JS because the MCDU trainer is not Svelte), `backup.js` (loaded only by the logbook).
- One call after each existing save, one mount in each `main.js`. The notice waits until the flight or exercise ends.
- Page `labs/logbook/` (new Vite entry, no three.js), with its `/en/` version, rewrites, redirects and sitemap entry.
- The logbook must not import the lesson modules of every trainer: a small generated or checked list of item ids.
- `scripts/check-pilot.mjs`: points against the real content of each trainer (fails when a lesson is added and not
  counted), old progress, damaged storage, no storage, ranks, badges, texts in both languages.

## Stages

1. Points, ranks, chip, logbook page, old progress.
2. Badges (about 16) and airport passport.
3. Backup code to move the score to another device, and an image to share.

## Limits

- Safari deletes script-written storage after seven days of browser use without a visit; cookies written by script too.
- The score can be edited by its owner, so there is no public leaderboard.
- The C172 and 737 trainers are changing in other branches: keep the edits there to a few lines and merge them last.
