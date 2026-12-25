// The trainers call it after they store progress; the points listen (chip.js). Nothing happens outside a page.
export const PROGRESS_EVENT = 'qubits:progress';
export const noteProgress = () => { globalThis.document?.dispatchEvent(new Event(PROGRESS_EVENT)); };
