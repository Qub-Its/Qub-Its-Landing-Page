// Calls of the pilot monitoring, as short clips of a synthetic voice (SVOX Pico, Apache-2.0). They load with the sound.
export const clips = /** @type {Record<string, string>} */ (import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' }));
