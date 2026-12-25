// The exercise levels and their contract.
//   { id, group: 'base'|'prep'|'air', data, vary?(r), name, intro, setup(d), sheet?(d), tasks: [{ t, h, w, demo, ok(d), pre?(d) }] }
// Texts are {es, en}; {key} in a text or a demo is replaced from the data of the run (`data`, or `vary(r)` when the level is
// repeated without hints). `sheet(d)` returns [label, value] rows shown beside the task. `demo` is the task solved key by
// key (see demo.js) from the state in which the task starts: "Show me" plays it and scripts/check-mcdu.mjs solves
// every level with it, so it can never go stale. `pre(d)` runs when the task starts and moves the aircraft
// along the route. `ask: { opts, a }` adds a question about the message on the scratchpad, and a task's own `sheet(d)` replaces
// the one of the level.
// Graded flights (`graded`) have `items: [{ n, ok(d) }]` instead of `ok`: the pilot presses Check and score.js marks it.
import base from './levels/base.js'
import prep from './levels/prep.js'
import air from './levels/air.js'
import judge from './levels/judge.js'
import {FLIGHTS} from './levels/flight-list.js'

export const LEVELS=[...base,...prep,...air,...judge,...FLIGHTS]
export const GROUPS={base:{es:'Las páginas',en:'The pages'},prep:{es:'Preparar el vuelo y la llegada',en:'Preparing the flight and the arrival'},air:{es:'Cambios en vuelo',en:'Changes in flight'},judge:{es:'Decidir tú',en:'Your call'},flight:{es:'Vuelos completos con nota',en:'Whole flights with a grade'}}

/** Task `i` with the data of the run. A task may be `{ of(d) }`, which picks one from a pool. */
export const taskOf=(L,i,d)=>{ const T=L.tasks[i]; return T?.of?T.of(d):T }
export const count=L=>L.n||L.tasks.length
/** The graded flights load only when one is opened. */
export async function loadLevel(L){ if(L.graded&&!L.tasks){ const m=await import('./levels/flights.js'); for(const f of FLIGHTS) Object.assign(f,m.default[f.id]) } return L }

/** Replaces {key} with the data of the run. */
export const fill=(t,d)=>String(t).replace(/\{(\w+)\}/g,(m,k)=>d&&k in d?d[k]:m)

/** Deterministic random helpers for `vary`. */
export function rng(seed){
  let a=seed>>>0; const n=()=>{ a=(a+0x6D2B79F5)>>>0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296 }
  const int=(lo,hi,step=1)=>lo+step*Math.floor(n()*(Math.floor((hi-lo)/step)+1))
  return {int,pick:l=>l[Math.floor(n()*l.length)],dec:(lo,hi)=>(int(Math.round(lo*10),Math.round(hi*10))/10).toFixed(1)}
}
