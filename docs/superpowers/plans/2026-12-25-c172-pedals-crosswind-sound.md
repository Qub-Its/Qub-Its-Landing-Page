# C172 Simulator, second version: pedals, crosswind and sound

Date: 2026-12-25
Status: built on branch `claude/project-thread-yr8gzw`; published on 2026-12-25. Scope approved in
`2026-12-24-c172-simulator.md` ("MVP2" and "Decisions"): pedal lessons, crosswind, opt-in sound.

## What it adds

- **Sideslip in the model** (`lib/sim.js`). The ball is now also an angle between the nose and the path through the air
  (`BETA_MAX`, 13° with the ball at the end). A pedal swings the nose at once and bends the path slowly, so a crab, a
  forward slip and a wing-low landing all work. With the ball centred nothing changes: automatic rudder flies as before.
- **Wind on the ground**: the nose turns into the wind, the upwind wing lifts without aileron (manual pedals only), and a
  touchdown with drift slides and swings the nose towards the path. `touchdown.drift` = path − heading, degrees.
- **Wind picker** (`WINDS` in `lib/scenarios.js`): calm, 8 and 12 kt from either side. Steady wind, no gusts. Calm by default.
- **Level 5 "Pedals and crosswind"** and two graded manoeuvres. They turn the automatic rudder off by themselves
  (`pedals: true`) and give it back afterwards, without touching the visitor's setting.
- **Windsock** in the SVG windshield and in the 3D view (`src/labs/shared/three/windsock.js`).
- **Sound** (`audio/audio.js`, lazy, all synthesised): engine, air, stall horn, flap motor, wheels, touchdown. Off until
  the visitor turns it on (header button or `M`); remembered in `qubits.c172.settings.v1`.

## Left out

Gusts, wind shear with height, ground effect, engine failure, the circuit scored by legs, a remapping screen, tilt.

## Checks

`check-c172.mjs` (slip, crab, ground wind, sound mix), `check-c172-maneuvers.mjs` and `check-c172-content.mjs` (the
instructor flies every lesson and manoeuvre; pedal lessons cannot be passed without pedals), `check-c172-3d.mjs` (windsock).
