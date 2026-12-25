# MCDU trainer: more training content

Date: 2026-12-25
Status: approved by Edwin on 2026-12-25 (all three stages). Branch `claude/project-thread-yj6cr4`. All three stages are built (levels 1 to 24). Nothing is published yet.

## Goal

The trainer taught how to fill in each page. The new content teaches how to use them as on a real flight: a whole
preparation, the arrival, changes in flight, and graded flights without help.

## Stages

1. **Preparing the flight and the arrival** (levels 8 to 12): full cockpit preparation from a dispatch sheet, airways and
   STAR, vertical constraints, last-minute runway change, descent preparation. Also: saved progress, "Show me", and
   repeating a level without hints and with other data.
2. **Changes in flight** (levels 13 to 18): holds, diversion, directs and offset, winds and step climb, secondary plan,
   go-around. The aircraft does not fly in real time: each level places it on the route with its time and fuel.
3. **Evaluation**: find the error, messages, four whole flights with a grade.

## Structure

- `engine.js` is the pure model (no DOM), `trainer.js` the page, `levels/` the exercises, `demo.js` their demonstrations.
- Every task carries a demonstration in keys. "Show me" and "Skip" play it, and `scripts/check-mcdu.mjs` solves every level
  with it, with the standard data and with 40 varied sets. A task without a working demonstration fails the check.
- Navigation data is fictional.

## Teaching simplifications

- Predictions use fixed gradients (climb 2.5 NM, descent 3 NM per 1000 ft) and a fixed 450 kt.
- Constraints in the first half of the route count as climb, the rest as descent.
- Wind: the nearest level entered for the phase; steps only go up and start at a waypoint; the hold length uses 220 kt corrected for altitude.
- In the messages level the message is placed by the exercise; the engine does not raise it by itself.
- A runway change erases V1, VR and V2; the real aircraft handles them differently depending on the standard.

## To be reviewed by an A320 pilot

There was no official Airbus manual to compare with. Sources: FlyByWire documentation and pilot notes (list in the plan
document given to Edwin). Review above all the texts and conditions of the messages, how the approach phase is activated,
and the format to intercept a radial.
