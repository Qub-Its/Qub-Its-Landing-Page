// Builders of lesson steps. Every text is a pair: [Spanish, English].
/** @typedef {[string, string]} Pair */
/** @typedef {{ es: string, en: string }} Text */
/** @typedef {{ type: 'say'|'task'|'quiz', say: Text, scene: any, show: string[], goal?: (s: any) => boolean, hint?: Text, demo?: any, why?: Text, options?: Text[] }} Step `options`: the first one is right, the page mixes them */
/** @typedef {{ id: string, title: Text, steps: Step[] }} Lesson */
const T = (/** @type {Pair} */ [es, en]) => ({ es, en });
/** @param {string} id @param {Pair} title @param {Step[]} steps @returns {Lesson} */
export const lesson = (id, title, steps) => ({ id, title: T(title), steps });
/** Explains, and lets the visitor move what `show` names. @param {Pair} say @param {any} scene @param {string[]} [show] @returns {Step} */
export const say = (say, scene, show = []) => ({ type: 'say', say: T(say), scene, show });
/** Asks to move something until `goal` is met. @param {Pair} say @param {any} scene @param {string[]} show @param {(s: any) => boolean} goal @param {Pair} hint @param {any} demo @param {Pair} why @returns {Step} */
export const task = (say, scene, show, goal, hint, demo, why) => ({ type: 'task', say: T(say), scene, show, goal, hint: T(hint), demo, why: T(why) });
/** @param {Pair} say @param {any} scene @param {Pair[]} options the right one first @param {Pair} why @param {string[]} [show] @returns {Step} */
export const quiz = (say, scene, options, why, show = []) => ({ type: 'quiz', say: T(say), scene, show, options: options.map(T), why: T(why) });
