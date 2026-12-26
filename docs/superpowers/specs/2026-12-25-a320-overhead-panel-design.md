# A320 overhead panel: research and design

Date: 2026-12-25
Status: **approved 2026-12-25 ("ok hazlo"), being built.** Plan: `docs/superpowers/plans/2026-12-25-a320-overhead-panel.md`.
Model to follow: the 737 MAX panel (`2026-12-25-737-overhead-panel-design.md`). Paths are relative to `landing-page-svelte/`.

## Request

The owner: "en paralelo trabaja en el mismo panel de un airbus mas usado hoy dia por las aerolineas, hagamos exactamente lo mismo".
"The same" = what the 737 has: operable in the 3D cockpit with sounds and full help, a study page (explore, guided tours, quiz) and sheets to print.

**Aircraft: the A320.** The A320 family is the most delivered jet family ([Airbus, October 2025](https://www.airbus.com/sites/g/files/jlcbta136/files/2025-11/Airbus-A320-Family-Facts-and-Figures-November-2025.pdf):
12,321 delivered, 4,221 of them neo). The panel goes in the existing A320 simulator (`/labs/landing-trainer/`), whose engines are of the ceo size.
Base: A320 with CFM56 engines. Where the neo differs, the card says so. No fleet count in service by version was found, only deliveries.

## What exists today

`src/labs/shared/three/flight-deck.js` draws 8 × 9 nameless keys that do nothing. The simulator has no overhead view.
The 737 panel already solved the view, gestures, sounds, card, 3D parts, study page, quiz and print, but its shared files import the 737's data directly.

## What is different from the 737

1. **Lights live in the buttons.** Most controls are push-button switches with two legends (FAULT above, OFF / ON / MAN below). They need a new kind, `korry`: one control, up to two lights.
2. **Dark cockpit.** Ready for flight, almost everything is out. White = not in its normal position; blue or green = in temporary use; amber = attention; red = warning.
3. **One large plate** of three columns. The circuit breakers behind it are drawn as a block with one explanation, not one by one.
4. Red guarded FIRE buttons, which pop out when pushed.

## Inventory

**S** = read in a source opened on 2026-12-25. **M** = from memory, to be checked in Task 1. The three-column order is M.

| Module | Controls (positions) | Lights | |
|---|---|---|---|
| ADIRS | IR 1, 3, 2 selectors (OFF / NAV / ATT); IR and ADR buttons ×3 each; data and system selectors, keyboard, display | FAULT, OFF (ALIGN on IR); ON BAT | S; data selectors M |
| Flight controls, left and right | ELAC 1, SEC 1, FAC 1; ELAC 2, SEC 2, SEC 3, FAC 2 (ON / OFF) | FAULT, OFF | S names; sides M |
| Evacuation | COMMAND (guarded), HORN SHUT OFF, CAPT & PURS / CAPT | EVAC, ON | S |
| Emergency electrical | EMER GEN TEST, MAN ON (guarded); GEN 1 LINE | FAULT (red), SMOKE, OFF | S |
| GPWS | TERR, SYS, G/S MODE, FLAP MODE, LDG FLAP 3 | FAULT, OFF, ON | S |
| Recorder | GND CTL, CVR ERASE, CVR TEST | ON | S |
| Oxygen | MASK MAN ON (guarded), CREW SUPPLY | SYS ON, OFF | S |
| Calls | MECH, FWD, AFT, ALL (some aircraft), EMER (guarded) | ON, CALL | S |
| Wipers, rain repellent | two selectors (OFF / SLOW / FAST), two buttons | none | S names; positions M |
| Fire | ENG 1, APU, ENG 2 (guarded); AGENT 1, 2 per engine, one for the APU; three TEST | red light; SQUIB, DISCH | S |
| Hydraulics | ENG 1, ENG 2, BLUE ELEC, YELLOW ELEC pumps; PTU; RAT MAN ON (guarded) | FAULT, OFF, ON | S |
| Fuel | L TK 1, 2; CTR TK 1, 2; R TK 1, 2; MODE SEL; X FEED | FAULT, OFF, MAN, ON, OPEN | S |
| Electrical | BAT 1, 2; GEN 1, 2; APU GEN; EXT PWR; BUS TIE; AC ESS FEED; GALY & CAB; COMMERCIAL; IDG 1, 2 (guarded) | FAULT, OFF, ALTN, AVAIL, ON; two voltmeters | S |
| Air conditioning | PACK 1, 2; ENG 1, 2 BLEED; APU BLEED; HOT AIR; RAM AIR (guarded); PACK FLOW (LO / NORM / HI); X BLEED (SHUT / AUTO / OPEN); three temperature knobs | FAULT, OFF, ON | S |
| Anti-ice | WING, ENG 1, ENG 2, PROBE/WINDOW HEAT | FAULT, ON | S |
| Cabin pressure | LDG ELEV (AUTO, −2,000 to 14,000 ft); MODE SEL; MAN V/S (UP / DN, sprung); DITCHING (guarded) | FAULT, MAN, ON | S |
| Exterior lights | STROBE (ON / AUTO / OFF); BEACON; WING; NAV & LOGO (2 / 1 / OFF); RWY TURN OFF; LAND L, R (ON / OFF / RETRACT); NOSE (T.O. / TAXI / OFF) | none | S |
| APU | MASTER SW, START | FAULT, ON, AVAIL | S |
| Interior lights | OVHD INTEG, ICE IND & STBY COMPASS, DOME (BRT / DIM / OFF), ANN LT (TEST / BRT / DIM) | none | S |
| Signs | SEAT BELTS (ON / OFF), NO SMOKING (ON / AUTO / OFF), EMER EXIT LT (ON / ARM / OFF) | OFF | S |
| Cargo heat (optional equipment) | HOT AIR, AFT ISOL VALVE, temperature | FAULT, OFF | S |
| Cargo smoke | AGENT FWD, AFT (guarded), TEST | SMOKE, DISCH | S |
| Ventilation | BLOWER, EXTRACT (AUTO / OVRD), CAB FANS | FAULT, OVRD, OFF | S |
| Engine manual start | ENG 1, 2 (guarded) | ON | S |
| Third audio panel | drawn; one explanation | none | S that it exists |
| Aft: maintenance | OXYGEN TMR RESET, SVCE INT OVRD, AVIONICS COMPT LT, BLUE PUMP OVRD, HYD LEAK VALVES ×3, APU TEST and RESET, FADEC GND PWR ×2 | FAULT, ON, OFF, OK | S |
| Aft: others | ELT, cockpit door panel, reading lights, data loading | per item | S that they exist; detail M |

### Rules that decide the lights (the tests fix them all)

- Electrical power: the batteries alone light only what they feed; EXT PWR shows AVAIL when connected and ON when in use; an engine generator takes over from the APU, and the APU from external power.
- APU: MASTER ON, then START (ON, blue) until AVAIL (green). MASTER OFF puts both out.
- Engine pumps and generators show FAULT with their engine stopped, as far as the source supports it; low pressure of an engine pump is inhibited on the ground with the engine stopped.
- X BLEED AUTO: open while the APU bleed valve is open. PACK FLOW has no effect with one pack or with APU bleed.
- X FEED: ON when pushed, OPEN when the valve arrives. MODE SEL MAN makes the centre-tank buttons direct.
- ELAC, SEC and FAC show FAULT for 8 s after power arrives.
- Pushing FIRE arms the SQUIB lights and shuts that engine's fuel, bleed, hydraulic and generator **on the panel only**. AGENT empties its bottle: DISCH.
- ANN LT TEST lights every legend.

### Neo differences shown on the card

Centre tank: the A320neo page and AviationHunt describe transfer valves with jet pumps (CTR TK XFR), where the base panel has pumps.
N1 MODE belongs to IAE engines only: explained in the engine start card, not drawn. The FAA's report gives no list of overhead differences between ceo and neo.

### Not confirmed

1. Exact place and size of each module: to be compared with photographs in Task 1, looked at and not copied.
2. Items marked M, and airline options (cargo heat, ALL call, COMMERCIAL, ELT type).
3. Engine-stopped FAULT lights of generators and pumps, one by one.
4. A pilot or instructor of the type should review the panel before it is promoted as study material.

### Sources

FlyByWire A32NX documentation, [flight deck](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/) and its overhead pages (a simulator's own documentation of the A320neo, not the manufacturer's) ·
AviationHunt, [A320 cockpit panels](https://www.aviationhunt.com/a320-cockpit-panels/), one page per panel (only the fuel one opened so far) ·
[A320 lights and switches](https://www.theairlinepilots.com/forumarchive/a320/a320-lights-switches.pdf), pilots' notes ·
FAA, [A320 FSB report, draft 7](https://www.faa.gov/aircraft/draft_docs/fsb/FSBR_A320_Rev_7_Draft.pdf).
Copies of Airbus manuals on file-sharing sites: not to be opened. Facts only; all texts and drawings are our own.

## Design

Same as the 737 unless said here.

- **In the simulator:** a "Superior" view and an entry on the start screen. The flight waits; nothing moved there changes the flight, the lessons or the grade, and the page says so.
- **Sounds, all synthesised here:** button, selector, switch and guard; repetitive chime while a FIRE TEST is held; evacuation horn until HORN SHUT OFF; high-low call chime; seat belt chime.
- **Study page:** `/labs/a320-overhead/` and `/en/labs/a320-overhead/`: Explore, Learn (tours by system, then cold and dark to ready for flight), Quiz, Print (A4, A3, poster of A4 pages). Not merged until the owner asks to publish.
- **One engine for both aircraft.** The 737's shared code becomes `src/labs/shared/overhead/`, which receives a panel; each aircraft keeps only its data, rules and texts. The 737 must look and work exactly as before.
- **Weight:** loaded when first opened. In the simulator at most 40 kB gzip in one language; the study page under 95 kB gzip and without `three`.
- **Not included:** failures and their procedures, individual circuit breakers, engine start figures, other Airbus models.
- **Legal:** own drawings and wording; not for real training or operation, not affiliated with Airbus, on the page and on every sheet.

## What the build confirmed and decided

- The order of the modules comes from photographs on Wikimedia Commons, only looked at: "Overhead panel of A320 aircraft at parking stand.jpg", "Overhead panel of an Airbus A320 during cruise.jpg", "1549Overhead.jpg" and "Airbus A319 Overhead Panel (14759350062).jpg".
- Rules and texts: FlyByWire A32NX documentation, AviationHunt and airbusdriver.net notes; each card links its own.
- EXT PWR ON is blue (airbusdriver.net, a pilots' card deck of the A320 overhead, and the lit button in FlyByWire's own picture); the texts of FlyByWire and AviationHunt say white.
- PACK FAULT without air is not lit: not confirmed.
- Second round of sources, asked for by the owner (2026-12-25): [SIMon A320](https://sim-on-a320.com/gallery/a320-cockpit-dimensions/) (photographs of a real cockpit with a tape measure, and a real ADIRS panel), [Skalarki](https://skalarki-electronics.com/products/homeline-aft-overhead) and [Flight Simulator Center](https://www.fsc.it/en/97-A320-overhead-panel-aft-airbus-style.html) (makers of replicas), plus two card decks on Brainscape. They confirmed the six items that were marked M (none is left) and corrected four things: the aft plate has another layout and is more than twice as long; READING LT is a knob, OFF to BRT; FADEC GND PWR has guards; the APU test button also has an ON legend.
- Measured with the tape: about 610 mm wide, aft plate about 519 mm long, side of the forward one about 544 mm. Ours is 5 % larger, and the forward plate longer still, so that the names fit: it is not a drawing to scale. In the real one the front corners are cut at an angle.
- Read in one source only: the temperatures of the cargo knob (5, 15 and 26 °C) and the places of ELT and COCKPIT DOOR. The order of the leak valves (B, G, Y in the measured aircraft) and of ENG and APU changes between aircraft. That aircraft has no cargo heating: it is an airline option.
- After a visual review (2026-12-25): the lines of ELEC and AIR COND follow the pictures of FlyByWire (its pages of each panel). Guards over buttons with lights are frames that let the light be seen, as the FIRE, IDG and black ones are there; the one of the cargo agents is solid in that picture and a frame here, so that DISCH can be seen. The voltmeters read with the batteries off; the radio and data loading windows go dark without power. "As in flight" is now "Ready for takeoff", which is what it was: landing lights on, on the ground.
- Whether the engines run belongs to each setting of the panel, also in the simulator.
