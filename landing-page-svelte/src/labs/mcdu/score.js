// Grade of a flight, 0 to 100. Pure: checked by scripts/check-mcdu.mjs.
export const PASS=80, PER_ERROR=2, MAX_ERRORS=20, PER_HINT=3
/** results: [{right, total}] by phase, counted on the first Check (0 right when the solution was shown). */
export function grade({results,errors=0,hints=0}){
  const total=results.reduce((s,r)=>s+r.total,0), right=results.reduce((s,r)=>s+r.right,0)
  const data=total?100*right/total:0, lost={errors:Math.min(MAX_ERRORS,errors*PER_ERROR),hints:hints*PER_HINT}
  return {right,total,lost,score:Math.max(0,Math.round(data-lost.errors-lost.hints))}
}
