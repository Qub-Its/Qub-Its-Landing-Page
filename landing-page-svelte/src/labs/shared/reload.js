// A piece of the page that did not arrive. Two causes are cured by opening the page again and by nothing else: the site
// was updated while the page was open (the old files are gone), and the security check of the host answers with its own
// page, which only a full visit can pass.
const KEY = 'qubits.reload.v1', WAIT = 60000;
/** Opens the page again, once a minute at most. @param {string} [address] where to come back to @param {{ store?: Pick<Storage, 'getItem'|'setItem'>, now?: number, go?: (address: string) => void }} [o] @returns {boolean} false if it was just tried: then tell the visitor */
export function reloadOnce(address, { store, now = Date.now(), go = (to) => { location.replace(to); } } = {}) {
  try { const s = store ?? sessionStorage; if (now - Number(s.getItem(KEY) ?? 0) < WAIT) return false; s.setItem(KEY, String(now)); } catch { return false; }
  go(address ?? location.href); return true;
}
/** Runs the loaders one after another when the browser has nothing better to do, so that later clicks need no network. Stops at the first failure. @param {(() => Promise<unknown>)[]} loaders */
export async function warmUp(loaders) {
  if (/** @type {any} */ (navigator).connection?.saveData) return;
  const calm = () => new Promise((ok) => { if ('requestIdleCallback' in window) requestIdleCallback(ok, { timeout: 3000 }); else setTimeout(ok, 300); });
  try { for (const load of loaders) { await calm(); await load(); } } catch { /* the click will try again */ }
}
