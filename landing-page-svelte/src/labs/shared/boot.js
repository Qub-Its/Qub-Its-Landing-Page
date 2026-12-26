// Where a trainer draws itself. The published page brings a text to read there (scripts/lib/lab-pages.mjs), for search
// engines and for the wait; it goes when the trainer is ready to take its place.
export function appRoot() { const root = /** @type {HTMLElement} */ (document.getElementById('app')); root.replaceChildren(); return root; }
