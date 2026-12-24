// Named actions of the flight labs. Devices are bound to actions; the simulators only read actions. Pure JS.
/** @typedef {'axis'|'level'|'hold'|'press'} Kind  axis −1…1, level 0…1, hold = true while held, press = once per press */
const list = (/** @type {Kind} */ kind, /** @type {string} */ ids) => ids.split(' ').map((id) => /** @type {const} */ ([id, kind]));

/** @type {Readonly<Record<string, Kind>>} */
export const ACTIONS = Object.freeze(Object.fromEntries([
  ...list('axis', 'pitch roll yaw lookX lookY throttleRate replayScrub'),
  ...list('level', 'throttleAxis brakeL brakeR'),
  ...list('hold', 'throttleUp throttleDown reverse brake trimUp trimDown speedbrake'),
  ...list('press', 'throttleIdle toga flapsDown flapsUp gearToggle spoilersArm autobrakeCycle athrToggle apDisconnect viewCycle viewReset aidsToggle pause reset '
    + 'replayToggle mute mouseYoke replayPlay replayPrevEvent replayNextEvent replaySlower replayFaster replayExit camera1 camera2 camera3 camera4 camera5 camera6'),
]));

/**
 * Reads a binding: an action id, with + or − after it when a key or button moves an axis one way ('yaw-').
 * @param {unknown} text @returns {{ id: string, kind: Kind, sign: 1|-1 } | null} null when it names no action
 */
export function parseTarget(text) {
  if (typeof text !== 'string') return null;
  const signed = /[+-]$/.test(text), id = signed ? text.slice(0, -1) : text;
  if (!Object.hasOwn(ACTIONS, id) || (signed && ACTIONS[id] !== 'axis')) return null;
  return { id, kind: ACTIONS[id], sign: text.endsWith('-') ? -1 : 1 };
}
