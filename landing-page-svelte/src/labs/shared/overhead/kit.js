// What an aircraft gives to the shared parts of its overhead panel. Only the type: each aircraft has its own kit.js.

/** @typedef {'off'|'dim'|'bright'} Light */
/**
 * @typedef {{
 *   id: string, P: import('./panel.js').Panel, V: ReturnType<typeof import('./view.js').createView>,
 *   O: { createOverhead: (preset?: any) => any, lights: (s: any) => Record<string, Light>, gauges: (s: any) => any, advance: (s: any, dt: number) => void, guard: (s: any, id: string, open: boolean) => boolean, move: (s: any, id: string, to: string|number) => boolean, release: (s: any, id: string) => boolean, sprung: (s: any, id: string) => boolean, towards: (s: any, id: string, dir: number) => string|number|null, PRESETS: Record<string, Record<string, string|number>> },
 *   face: (i: import('./panel.js').Item, gauges: any) => import('./engraving.js').Shape[], TEXT: Record<'es'|'en', any>, ready: string,
 *   noise: (item: import('./panel.js').Item, to: string|number, playing: string|null, s: any) => import('./sound.js').Sound|'quiet'|null, keeps: (id: string) => boolean,
 *   parts: (lang: 'es'|'en') => Promise<Record<string, [string, string]>>, help: (lang: 'es'|'en') => Promise<any> }} Kit
 *   P, O, V = panel.js, systems.js and view.js of the aircraft; face = drawing of a gauge; ready = the setting for flight; noise = what a move also sounds like, or 'quiet' to silence (s = the panel after the move);
 *   keeps = letting go of this one does not silence anything; parts = names and short texts; help = long help, related items and sources
 */
export {};
